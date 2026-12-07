from datetime import datetime, timedelta, timezone

import pytest

from radar.almacen import Almacen
from radar.analisis.actores import Actor, CatalogoActores
from radar.analisis.coordinacion import Item, MinHash, casi_duplicados, jaccard, plantillas, rafagas, shingles
from radar.analisis.etiquetado import candidatos, ejemplos_entrenamiento, sesion
from radar.analisis.mexico import clasificar
from radar.analisis.narrativas import agrupar
from radar.analisis.pipeline import analizar
from radar.analisis.postura import ClasificadorEntrenado, ClasificadorLexico
from radar.analisis.reporte import generar
from radar.modelo import Publicacion

T0 = datetime(2026, 12, 6, 12, tzinfo=timezone.utc)

CATALOGO = CatalogoActores([
    Actor("sheinbaum", "Claudia Sheinbaum", ["sheinbaum", "claudia", "presidenta"]),
    Actor("tellez", "Lilly Téllez", ["tellez", "lilly tellez"]),
    Actor("oposicion", "PRIAN", ["prian", "prianistas"], siglas=["PRI", "PAN"]),
])


# ---------------------------------------------------------------- actores
def test_siglas_respetan_mayusculas_y_alias_ignoran_acentos():
    assert CATALOGO.mencionados("El PAN votó en contra") == ["oposicion"]
    assert CATALOGO.mencionados("compré pan dulce") == []
    assert CATALOGO.mencionados("La Téllez y la PRESIDENTA") == ["sheinbaum", "tellez"]
    assert CATALOGO.mencionados("claudiamente") == []  # límite de palabra


# ---------------------------------------------------------------- país
@pytest.mark.parametrize("texto,pais", [
    ("Yo con Claudia desde Nuevo León", "MX"),
    ("Sheinbaum opina de las elecciones en España, Sánchez y el PSOE", "MX"),
    ("Feijóo y el PP: habéis visto lo de la reforma judicial", "ES"),
    ("Reforma judicial en Venezuela: un nuevo proceso", "VE"),
    ("Thank you for your kind wishes for Mali and the people", "EN"),
    ("Llamar patético a lo injusto www.milenio.com/opinion/x", "MX"),
    ("Callate clavillazo", "?"),
])
def test_clasificar_pais(texto, pais):
    assert clasificar(texto).pais == pais


def test_otro_idioma_parecido_al_espanol_no_cuenta_como_mexico():
    # Limitación conocida: el rumano comparte palabras funcionales con el español
    # ("se", "o", "este", "de"). No se identifica el idioma, pero tampoco pasa como MX.
    assert clasificar("Se vede cu o chiul liber, ca chicu ista este intretinut de sursele lui pahan").pais != "MX"


def test_comentario_sin_senales_hereda_pais_del_padre():
    padre = clasificar("Sheinbaum en la mañanera")
    r = clasificar("Callate clavillazo", contexto=padre)
    assert r.pais == "MX" and r.heredado


# ---------------------------------------------------------------- coordinación
def _item(i, texto, autor, minutos=0, plataforma="bluesky"):
    return Item(("p", str(i)), texto, autor, T0 + timedelta(minutes=minutos), plataforma)


def test_minhash_aproxima_jaccard():
    a, b = shingles("la reforma judicial es un ataque a la democracia"), shingles("la reforma judicial es un ataque a la democracia!!")
    mh = MinHash(128)
    estimado = (mh.firma(a) == mh.firma(b)).mean()
    assert abs(estimado - jaccard(a, b)) < 0.15


def test_casi_duplicados_entre_cuentas():
    base = "EN 2027 SE DESTINARAN MAS DE 63 MIL MDP EN LA PENSION PARA PERSONAS CON DISCAPACIDAD"
    items = [_item(i, base + suf, f"a{i}", i) for i, suf in enumerate(["", " !!", " 🇲🇽", "."])]
    items += [_item(9, "un texto completamente distinto sobre el clima de hoy en la ciudad", "b")]
    (g,) = casi_duplicados(items)
    assert g.tipo == "coordinacion" and g.autores == 4 and len(g.claves) == 4


def test_textos_cortos_no_cuentan_como_coordinacion():
    items = [_item(i, "Viva Claudia", f"a{i}") for i in range(5)]
    assert casi_duplicados(items) == []


def test_plantilla_de_cuenta_automatizada():
    items = [_item(i, f"#MexicoNews #mexico ya te enteraste de esta noticia tema {i} distinto", "bot", i * 60)
             for i in range(6)]
    (g,) = plantillas(items)
    assert g.tipo == "plantilla" and len(g.claves) == 6


def test_rafaga_requiere_umbral_alto():
    normal = [_item(i, f"comentario {i}", "fan", i) for i in range(6)]
    assert rafagas(normal) == []
    bot = [_item(i, f"comentario {i}", "bot", i * 0.5) for i in range(12)]
    assert len(rafagas(bot)[0].claves) == 12


# ---------------------------------------------------------------- postura (léxico)
LEX = ClasificadorLexico(CATALOGO)


def _post(texto, contexto=()):
    return {p.actor: p.postura for p in LEX.clasificar(texto, CATALOGO.mencionados(texto), list(contexto))
            if p.confianza > 0}


def test_postura_basica_y_expresiones_de_varias_palabras():
    assert _post("Yo con Claudia desde Zacatecas") == {"sheinbaum": "a_favor"}
    assert _post("vieja loca ya no la queremos", ["sheinbaum"]) == {"sheinbaum": "en_contra"}


def test_senal_se_atribuye_al_actor_cercano():
    r = _post("Viva Claudia, y la Téllez es una corrupta")
    assert r == {"sheinbaum": "a_favor", "tellez": "en_contra"}


def test_senal_ambigua_con_varios_actores_de_contexto_se_descarta():
    # Comentario bajo un video donde aparecen Sheinbaum, Téllez y el PAN
    assert _post("que se vaya a la carcel por corrupta", ["sheinbaum", "tellez", "oposicion"]) == {}


def test_agradecimiento_generico_no_es_postura():
    assert _post("Gracias por la información, saludos", ["sheinbaum"]) == {}


def test_ataque_negado_no_cuenta():
    assert _post("no es corrupta la presidenta") == {}


# ---------------------------------------------------------------- postura (modelo)
def _ejemplos():
    favor = ["viva la presidenta", "gran trabajo de claudia", "estamos con ella siempre", "orgullo de presidenta",
             "excelente gobierno", "la mejor presidenta", "apoyo total", "bien hecho presidenta"]
    contra = ["fuera la presidenta", "corrupta y mentirosa", "pésimo gobierno", "narcogobierno",
              "renuncia ya", "que vergüenza de gobierno", "es una dictadora", "mentiras y mas mentiras"]
    neutral = ["hoy hubo conferencia", "mañana se publica el decreto", "habló en palacio nacional",
               "se reunió con gobernadores", "anunció un programa", "el evento fue en la tarde",
               "presentó cifras", "hubo una rueda de prensa"]
    return ([(t, "sheinbaum", "a_favor") for t in favor] + [(t, "sheinbaum", "en_contra") for t in contra]
            + [(t, "sheinbaum", "neutral") for t in neutral])


def test_modelo_entrenado_valida_y_clasifica(tmp_path):
    modelo, m = ClasificadorEntrenado.entrenar(_ejemplos())
    assert m["n"] == 24 and "exactitud" in m
    ruta = tmp_path / "m.pkl"
    modelo.guardar(ruta)
    cargado = ClasificadorEntrenado.cargar(ruta)
    (p,) = cargado.clasificar("viva la mejor presidenta", ["sheinbaum"], [])
    assert p.postura == "a_favor" and p.metodo == "modelo"
    assert 0 <= cargado.incertidumbre("texto cualquiera", "sheinbaum") <= 1


def test_modelo_con_pocos_ejemplos_avisa():
    _, m = ClasificadorEntrenado.entrenar(_ejemplos()[:9])
    assert "aviso" in m


# ---------------------------------------------------------------- narrativas
def test_agrupar_separa_temas_y_etiqueta():
    temas = {
        "agua": "la escasez de agua en monterrey preocupa a vecinos sin agua potable",
        "salario": "aumento del salario minimo anunciado para trabajadores y patrones",
        "reforma": "la reforma judicial y la eleccion de jueces y ministros de la corte",
        "seguridad": "operativo de seguridad contra el crimen y violencia en sinaloa",
    }
    textos = [f"{t} variante {i} comentario" for t in temas.values() for i in range(12)]
    narr = agrupar(textos, k_min=4, k_max=4)
    assert len(narr) == 4 and all(n.tamano == 12 for n in narr)
    assert any("agua" in n.terminos for n in narr)
    assert agrupar(textos[:10]) == []  # muy pocos textos


# ---------------------------------------------------------------- pipeline completo
def _pub(id_, texto, tipo="comentario", padre=None, autor="a", plataforma="youtube", minutos=0):
    return Publicacion(plataforma=plataforma, id_externo=id_, texto=texto, tipo=tipo, padre_id=padre,
                       autor_hash=autor, fecha=T0 + timedelta(minutes=minutos))


@pytest.fixture
def base(tmp_path):
    a = Almacen(str(tmp_path / "r.db"))
    pubs = [
        _pub("v1", "Sheinbaum presenta plan en la mañanera\ndescripción con Téllez y PAN", tipo="publicacion"),
        _pub("c1", "Viva nuestra presidenta", padre="v1", autor="u1"),
        _pub("c2", "Mentirosa, fuera", padre="v1", autor="u2"),
        _pub("c3", "Thank you for the video and the info my friend", padre="v1", autor="u3"),
        _pub("b1", "Sheinbaum golpea a la narcopolítica www.milenio.com/x", tipo="publicacion", plataforma="bluesky"),
    ]
    a.guardar(pubs)
    return a


def test_pipeline_contexto_pais_postura_y_noticias(base):
    res = analizar(base.con, CATALOGO, ClasificadorLexico(CATALOGO), aviso=lambda m: None)
    assert res["publicaciones"] == 5
    fila = lambda i: tuple(base.con.execute("SELECT pais, contexto FROM analisis WHERE id_externo=?", (i,)).fetchone())
    # el contexto sale del TÍTULO del video (primera línea), no de la descripción
    assert fila("c2") == ("MX", '["sheinbaum"]')  # sin mención: hereda del video
    assert fila("c1") == ("MX", "[]")  # "presidenta" ya es mención explícita
    assert fila("c3")[0] == "EN"
    posturas = dict(base.con.execute("SELECT id_externo, postura FROM posturas WHERE actor='sheinbaum'").fetchall())
    assert posturas["c1"] == "a_favor" and posturas["c2"] == "en_contra"
    assert "b1" not in posturas  # titular con enlace: noticia, sin postura
    assert "c3" not in posturas  # no es conversación mexicana


def test_etiquetado_y_entrenamiento(base):
    analizar(base.con, CATALOGO, ClasificadorLexico(CATALOGO), narrativas=False, aviso=lambda m: None)
    filas = candidatos(base.con, "sheinbaum", 10)
    assert {f[1] for f in filas} == {"c1", "c2"}
    respuestas = iter(["x", "f", "c"])  # "x" es inválida y se vuelve a preguntar
    salida = []
    hechas = sesion(base.con, "sheinbaum", "Claudia Sheinbaum", filas, leer=lambda _: next(respuestas),
                    escribir=salida.append)
    assert hechas == 2 and any("usa f, c, n" in s for s in salida)
    assert len(ejemplos_entrenamiento(base.con)) == 2
    assert candidatos(base.con, "sheinbaum", 10) == []  # ya etiquetadas


def test_reporte_incluye_secciones_y_advertencia(base):
    analizar(base.con, CATALOGO, ClasificadorLexico(CATALOGO), aviso=lambda m: None)
    texto = generar(base.con, CATALOGO)
    for seccion in ("## Cobertura", "## Postura por actor", "## Posible coordinación", "## Narrativas",
                    "NO es una muestra representativa"):
        assert seccion in texto
