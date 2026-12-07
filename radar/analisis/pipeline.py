"""Corre la etapa 2 sobre lo recolectado y guarda los resultados.

Tablas que escribe (en la misma base SQLite del radar):
  analisis     -> por publicación: país, actores explícitos/de contexto, grupo
                  de coordinación y narrativa
  posturas     -> por (publicación, actor): postura, confianza y método
  grupos       -> grupos de coordinación / repetición / ráfagas
  narrativas   -> narrativas detectadas en la última corrida
  etiquetas    -> TUS etiquetas manuales de postura (nunca se borran)
  psicologia   -> por publicación: emociones, técnicas retóricas e intensidad
  desinformacion -> por publicación: señales de rumor, disputa, verificación...
  limpieza     -> por publicación: motivo de descarte (spam, duplicado...) y su pensamiento
  pensamientos -> ideas concretas que repiten varias personas, con comentarios representativos
"""
from __future__ import annotations

import json
import re
import sqlite3
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone

from .actores import CatalogoActores
from .coordinacion import Item, casi_duplicados, plantillas, rafagas
from .mexico import ResultadoPais, clasificar
from .narrativas import agrupar
from buscador.texto import normalizar, tokenizar

from .desinformacion import evaluar as evaluar_desinformacion
from .limpieza import limpiar
from .pensamientos import extraer as extraer_pensamientos
from .psicologia import analizar_texto

ESQUEMA = """
CREATE TABLE IF NOT EXISTS analisis (
    plataforma TEXT, id_externo TEXT, pais TEXT, senales TEXT, actores TEXT, contexto TEXT,
    grupo INTEGER, narrativa INTEGER, analizado_en TEXT, PRIMARY KEY (plataforma, id_externo));
CREATE TABLE IF NOT EXISTS posturas (
    plataforma TEXT, id_externo TEXT, actor TEXT, postura TEXT, confianza REAL, metodo TEXT,
    PRIMARY KEY (plataforma, id_externo, actor));
CREATE TABLE IF NOT EXISTS grupos (
    id INTEGER PRIMARY KEY, tipo TEXT, n INTEGER, autores INTEGER, plataformas TEXT,
    desde TEXT, hasta TEXT, ejemplo TEXT);
CREATE TABLE IF NOT EXISTS narrativas (
    id INTEGER PRIMARY KEY, etiqueta TEXT, terminos TEXT, n INTEGER, plataformas TEXT,
    posturas TEXT, ejemplos TEXT);
CREATE TABLE IF NOT EXISTS etiquetas (
    plataforma TEXT, id_externo TEXT, actor TEXT, postura TEXT, etiquetado_en TEXT,
    PRIMARY KEY (plataforma, id_externo, actor));
CREATE TABLE IF NOT EXISTS psicologia (
    plataforma TEXT, id_externo TEXT, emociones TEXT, tecnicas TEXT, intensidad REAL,
    PRIMARY KEY (plataforma, id_externo));
CREATE TABLE IF NOT EXISTS limpieza (
    plataforma TEXT, id_externo TEXT, motivo TEXT, pensamiento INTEGER, opinion INTEGER,
    PRIMARY KEY (plataforma, id_externo));
CREATE TABLE IF NOT EXISTS pensamientos (
    id INTEGER PRIMARY KEY, terminos TEXT, autores INTEGER, n INTEGER, cohesion REAL, representantes TEXT,
    concreta INTEGER);
CREATE TABLE IF NOT EXISTS desinformacion (
    plataforma TEXT, id_externo TEXT, senales TEXT, desmentidos INTEGER, respuestas INTEGER,
    PRIMARY KEY (plataforma, id_externo));
"""
_RE_ENLACE = re.compile(r"https?://|www\.|\b[\w-]+\.(?:com|mx|es|net|org|news|info|ly|co|tv|me|link|to|gl)(?:\.mx)?/")
ORDEN_TIPO = {"publicacion": 0, "comentario": 1, "respuesta": 2}


def preparar(con: sqlite3.Connection) -> None:
    con.executescript(ESQUEMA)


@dataclass
class Fila:
    plataforma: str
    id_externo: str
    tipo: str
    texto: str
    fecha: datetime
    autor: str
    padre: str | None
    likes: int = 0
    fuente: str = ""

    @property
    def clave(self):
        return (self.plataforma, self.id_externo)

    @property
    def titular(self) -> str:
        # En videos la descripción suele traer decenas de nombres y hashtags:
        # para el contexto de los comentarios solo cuenta el título.
        return self.texto.split("\n", 1)[0] if self.plataforma == "youtube" and self.tipo == "publicacion" else self.texto


_RE_TITULAR = re.compile(r"^\W{0,3}(?:📰|🗣|📣|🔴|🚨|‼|⚡|🏥|💰|🇲🇽💰|#)|^.{0,40}\s\|\s")
_RE_PRIMERA = re.compile(r"\b(?:yo|creo|pienso|opino|me|mi|nos|nosotros|ustedes|neta|ojala|ojalá)\b", re.I)


def es_opinion(f: "Fila", posturas: list) -> bool:
    """Una publicación (no comentario) cuenta como opinión si no tiene forma de
    titular ni enlace, y trae alguna marca de opinión: postura, emoción,
    técnica retórica, primera persona, pregunta o exclamación."""
    if f.plataforma == "youtube" or _RE_ENLACE.search(f.texto) or _RE_TITULAR.search(f.texto):
        return False
    perfil = analizar_texto(f.texto)
    return bool(any(p.postura != "neutral" for p in posturas) or perfil.emociones or perfil.tecnicas
                or _RE_PRIMERA.search(f.texto) or re.search(r"[?!¿¡]", f.texto))


def cargar_filas(con: sqlite3.Connection) -> list[Fila]:
    filas = [Fila(r[0], r[1], r[2], r[3], datetime.fromisoformat(r[4]), r[5], r[6],
                  int(json.loads(r[7] or "{}").get("likes") or 0), r[8] or "") for r in con.execute(
        "SELECT plataforma, id_externo, tipo, texto, fecha, autor_hash, padre_id, metricas, fuente FROM publicaciones")]
    return sorted(filas, key=lambda f: (ORDEN_TIPO.get(f.tipo, 3), f.fecha))


def analizar(con: sqlite3.Connection, catalogo: CatalogoActores, clasificador_postura,
             narrativas: bool = True, aviso=print) -> dict:
    for t in ("limpieza", "pensamientos"):  # se reconstruyen completas; así toman columnas nuevas
        con.execute(f"DROP TABLE IF EXISTS {t}")
    preparar(con)
    filas = cargar_filas(con)
    por_clave = {f.clave: f for f in filas}
    pais: dict[tuple, ResultadoPais] = {}
    explicitos: dict[tuple, list[str]] = {}
    contexto: dict[tuple, list[str]] = {}

    # 1-2. País y actores, padres antes que hijos para heredar contexto
    for f in filas:
        padre = por_clave.get((f.plataforma, f.padre)) if f.padre else None
        ctx_pais = pais.get(padre.clave) if padre else None
        prior = 0.5 if (f.plataforma == "youtube" and f.tipo == "publicacion") else 0.0
        pais[f.clave] = clasificar(f.texto, ctx_pais, prior)
        explicitos[f.clave] = catalogo.mencionados(f.texto)
        if padre:
            del_padre = catalogo.mencionados(padre.titular) or contexto.get(padre.clave, [])
            contexto[f.clave] = [a for a in del_padre if a not in explicitos[f.clave]]
        else:
            contexto[f.clave] = []

    # 3. Coordinación
    # Los videos de YouTube son de canales (medios), no conversación: fuera.
    # En Bluesky y Threads las publicaciones SÍ son conversación: dentro.
    items = [Item(f.clave, f.texto, f.autor, f.fecha, f.plataforma) for f in filas
             if pais[f.clave].es_mexico and not (f.plataforma == "youtube" and f.tipo == "publicacion")]
    grupos = casi_duplicados(items) + plantillas(items) + rafagas(items)
    grupo_de = {}
    con.execute("DELETE FROM grupos")
    for gid, g in enumerate(grupos, start=1):
        con.execute("INSERT INTO grupos VALUES (?,?,?,?,?,?,?,?)",
                    (gid, g.tipo, len(g.claves), g.autores, json.dumps(g.plataformas),
                     g.desde.isoformat(), g.hasta.isoformat(), g.ejemplo))
        for c in g.claves:
            grupo_de.setdefault(c, gid)

    # 4. Postura: solo de la conversación. Un titular compartido con enlace es
    # noticia, no opinión (era la mayor fuente de errores en la auditoría), y
    # un video es contenido del canal, no de la audiencia.
    posturas = defaultdict(list)
    for f in filas:
        if f.tipo == "publicacion" and (f.plataforma == "youtube" or _RE_ENLACE.search(f.texto)):
            continue  # videos de canales y titulares compartidos: contenido de medios
        if pais[f.clave].es_mexico and (explicitos[f.clave] or contexto[f.clave]):
            posturas[f.clave] = clasificador_postura.clasificar(f.texto, explicitos[f.clave], contexto[f.clave])

    # 5. Narrativas: conversación mexicana, sin repetir copias de un mismo grupo
    narrativa_de, lista_narr = {}, []
    if narrativas:
        vistos_grupo, base = set(), []
        for f in filas:
            g = grupo_de.get(f.clave)
            if not pais[f.clave].es_mexico or (g and g in vistos_grupo) or len(f.texto.split()) < 4:
                continue
            if g:
                vistos_grupo.add(g)
            base.append(f)
        lista_narr = agrupar([f.texto for f in base])
        for n in lista_narr:
            for i in n.indices:
                narrativa_de[base[i].clave] = n.id
        con.execute("DELETE FROM narrativas")
        for n in lista_narr:
            miembros = [base[i] for i in n.indices]
            mezcla = Counter(f"{p.actor}:{p.postura}" for m in miembros for p in posturas.get(m.clave, [])
                             if p.postura != "neutral")
            con.execute("INSERT INTO narrativas VALUES (?,?,?,?,?,?,?)", (
                n.id, n.etiqueta, json.dumps(n.terminos, ensure_ascii=False), n.tamano,
                json.dumps(Counter(m.plataforma for m in miembros)),
                json.dumps(dict(mezcla.most_common(6)), ensure_ascii=False),
                json.dumps([base[i].texto[:280] for i in n.ejemplos], ensure_ascii=False)))

    # 6. Limpieza y top de pensamientos
    copias = {c: gid for gid, g in enumerate(grupos, start=1) if g.tipo != "rafaga" for c in g.claves}
    descartes = limpiar(sorted(filas, key=lambda f: f.fecha), copias)
    base_p = [f for f in filas if f.clave not in descartes and pais[f.clave].pais not in ("EN", "OTRO")
              and (f.tipo != "publicacion" or es_opinion(f, posturas.get(f.clave, [])))]
    # Fuera del agrupamiento: nombres de actores y de los canales (si no, "saludos Wicha" o
    # "Sheinbaum" serían el pensamiento principal)
    excluir = {t for a in catalogo.actores.values() for al in a.alias for t in tokenizar(normalizar(al))}
    excluir |= {t for f in filas if f.plataforma == "youtube" and f.tipo == "publicacion" for t in tokenizar(f.fuente)}
    excluir |= {s.lower() for a in catalogo.actores.values() for s in a.siglas}
    pens = extraer_pensamientos([f.texto for f in base_p], [f.autor for f in base_p], [f.likes for f in base_p], excluir)
    pensamiento_de = {base_p[i].clave: p.id for p in pens for i in p.indices}
    con.execute("DELETE FROM limpieza")
    con.execute("DELETE FROM pensamientos")
    opinan = {f.clave for f in base_p}
    con.executemany("INSERT INTO limpieza VALUES (?,?,?,?,?)", [
        (*f.clave, descartes.get(f.clave), pensamiento_de.get(f.clave), int(f.clave in opinan)) for f in filas])
    con.executemany("INSERT INTO pensamientos VALUES (?,?,?,?,?,?,?)", [
        (p.id, json.dumps(p.terminos, ensure_ascii=False), p.autores, len(p.indices), p.cohesion,
         json.dumps([list(base_p[i].clave) for i in p.representantes]), int(p.concreta)) for p in pens])

    # Guardar
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    con.execute("DELETE FROM analisis")
    con.execute("DELETE FROM posturas")
    con.execute("DELETE FROM psicologia")
    con.execute("DELETE FROM desinformacion")
    coordinadas = {c for g in grupos if g.tipo in ("coordinacion", "plantilla") for c in g.claves}
    desinf = evaluar_desinformacion(filas, coordinadas)
    con.executemany("INSERT INTO desinformacion VALUES (?,?,?,?,?)", [
        (*k, json.dumps(s), d, n) for k, (s, d, n) in desinf.items()])
    perfiles = {f.clave: analizar_texto(f.texto) for f in filas if pais[f.clave].es_mexico}
    con.executemany("INSERT INTO psicologia VALUES (?,?,?,?,?)", [
        (*k, json.dumps(p.emociones), json.dumps(p.tecnicas), p.intensidad) for k, p in perfiles.items()])
    con.executemany("INSERT INTO analisis VALUES (?,?,?,?,?,?,?,?,?)", [
        (*f.clave, pais[f.clave].pais, json.dumps(pais[f.clave].senales, ensure_ascii=False),
         json.dumps(explicitos[f.clave]), json.dumps(contexto[f.clave]),
         grupo_de.get(f.clave), narrativa_de.get(f.clave), ahora) for f in filas])
    con.executemany("INSERT INTO posturas VALUES (?,?,?,?,?,?)", [
        (*clave, p.actor, p.postura, p.confianza, p.metodo) for clave, ps in posturas.items() for p in ps])
    con.commit()
    resumen = {
        "publicaciones": len(filas),
        "mexico": sum(r.es_mexico for r in pais.values()),
        "paises": dict(Counter(r.pais for r in pais.values()).most_common()),
        "grupos": dict(Counter(g.tipo for g in grupos)),
        "con_postura": len(posturas),
        "narrativas": len(lista_narr),
        "metodo_postura": clasificador_postura.metodo,
        "con_emocion": sum(bool(p.emociones) for p in perfiles.values()),
        "con_tecnica": sum(bool(p.tecnicas) for p in perfiles.values()),
        "con_senal_desinformacion": sum(bool(s) for s, _, _ in desinf.values()),
        "descartadas": dict(Counter(descartes.values())),
        "pensamientos": len(pens),
    }
    aviso(f"Analizadas {resumen['publicaciones']}: {resumen['mexico']} de México · "
          f"{resumen['con_postura']} con postura ({resumen['metodo_postura']}) · "
          f"{len(grupos)} grupos sospechosos · {resumen['narrativas']} narrativas")
    return resumen
