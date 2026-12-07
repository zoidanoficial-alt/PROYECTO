"""Línea de comandos.

    python -m radar recolectar youtube "reforma judicial" --dias 7 --limite 2000
    python -m radar recolectar bluesky "Sheinbaum" --dias 2
    python -m radar recolectar facebook 123456789          # ID de página
    python -m radar recolectar archivo export_tiktok.csv --plataforma-archivo tiktok
    python -m radar todo --config temas.yaml              # todas las fuentes
    python -m radar resumen
    python -m radar analizar --actores actores.yaml       # etapa 2
    python -m radar etiquetar sheinbaum --n 40            # enseñarle al modelo
    python -m radar entrenar
    python -m radar reporte --salida reporte.md
    python -m radar dashboard --salida dashboard.html [--consulta "reforma judicial"]
    python -m radar alertas                               # aceleraciones (para cron)
    python -m radar app                                   # escribe un tema y se investiga en vivo
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from datetime import datetime, timedelta, timezone

from .almacen import Almacen
from .colectores.base import ErrorColector
from .modelo import Anonimizador
from .orquestador import Config, ejecutar, fabricar, recolectar_todo


def cmd_recolectar(args) -> int:
    anon = Anonimizador.desde_entorno()
    almacen = Almacen(args.db)
    desde = datetime.now(timezone.utc) - timedelta(days=args.dias)
    try:
        colector = fabricar(args.plataforma, anon, plataforma_archivo=args.plataforma_archivo)
    except ErrorColector as e:
        print(f"[{args.plataforma}] no configurado: {e}", file=sys.stderr)
        return 2
    res = ejecutar(colector, args.consulta, desde, args.limite, almacen)
    if res.error:
        print(f"[{res.plataforma}] detenido: {res.error}", file=sys.stderr)
    extra = f" · cuota YouTube usada: {colector.unidades_usadas}" if hasattr(colector, "unidades_usadas") else ""
    print(f"[{res.plataforma}] {res.recibidas} recibidas, {res.nuevas} nuevas{extra}")
    return 1 if res.error else 0


def cmd_todo(args) -> int:
    config = Config.cargar(args.config)
    resultados = recolectar_todo(config, Almacen(args.db), Anonimizador.desde_entorno())
    if not resultados:
        print("Ninguna fuente quedó configurada. Revisa las variables de entorno (radar/README.md).")
        return 2
    total = sum(r.nuevas for r in resultados)
    fallidas = sum(1 for r in resultados if r.error)
    print(f"\nTotal: {total} publicaciones nuevas en {len(resultados)} consultas ({fallidas} con error).")
    return 1 if fallidas == len(resultados) else 0


def cmd_resumen(args) -> int:
    almacen = Almacen(args.db)
    filas = almacen.resumen()
    if not filas:
        print("Base vacía.")
        return 0
    print(f"{'plataforma':<10} {'tipo':<12} {'n':>8} {'autores':>8}  rango")
    for f in filas:
        print(f"{f['plataforma']:<10} {f['tipo']:<12} {f['n']:>8} {f['autores']:>8}  {f['desde'][:10]} → {f['hasta'][:10]}")
    print("\nÚltimas corridas:")
    for c in almacen.corridas(5):
        estado = f"ERROR: {c['error']}" if c["error"] else "ok"
        print(f"  #{c['id']} {c['plataforma']} '{c['consulta']}' {c['inicio']} "
              f"recibidas={c['recibidas']} nuevas={c['nuevas']} {estado}")
    return 0


def _ruta_modelo(db: str) -> str:
    return str(Path(db).with_suffix("")) + ".postura.pkl"


def _catalogo(ruta: str):
    from .analisis.actores import CatalogoActores
    if not Path(ruta).exists():
        raise SystemExit(f"No existe {ruta}. Copia radar/actores.example.yaml como {ruta} y ajústalo.")
    return CatalogoActores.cargar(ruta)


def cmd_analizar(args) -> int:
    from .analisis.pipeline import analizar
    from .analisis.postura import ClasificadorEntrenado, ClasificadorLexico
    catalogo = _catalogo(args.actores)
    clasificador = ClasificadorEntrenado.cargar(_ruta_modelo(args.db)) or ClasificadorLexico(catalogo)
    analizar(Almacen(args.db).con, catalogo, clasificador, narrativas=not args.sin_narrativas)
    return 0


def cmd_etiquetar(args) -> int:
    from .analisis.etiquetado import candidatos, sesion
    from .analisis.postura import ClasificadorEntrenado
    catalogo = _catalogo(args.actores)
    if args.actor not in catalogo.actores:
        raise SystemExit(f"Actor desconocido: {args.actor}. Opciones: {', '.join(catalogo.actores)}")
    con = Almacen(args.db).con
    filas = candidatos(con, args.actor, args.n, ClasificadorEntrenado.cargar(_ruta_modelo(args.db)))
    if not filas:
        print("No hay publicaciones pendientes para ese actor. ¿Ya corriste `python -m radar analizar`?")
        return 1
    sesion(con, args.actor, catalogo[args.actor].nombre, filas)
    return 0


def cmd_entrenar(args) -> int:
    from .analisis.etiquetado import ejemplos_entrenamiento
    from .analisis.postura import ClasificadorEntrenado
    ejemplos = ejemplos_entrenamiento(Almacen(args.db).con)
    if len(ejemplos) < 20:
        print(f"Solo hay {len(ejemplos)} etiquetas. Etiqueta al menos 20 (ideal: 100+ por actor).")
        return 1
    modelo, m = ClasificadorEntrenado.entrenar(ejemplos)
    print(f"Ejemplos: {m['n']} · por clase: {m['por_clase']}")
    if "exactitud" in m:
        print(f"Validación cruzada: exactitud {m['exactitud']:.0%} · F1 macro {m['f1_macro']:.2f}\n{m['detalle']}")
    else:
        print(m["aviso"])
    modelo.guardar(_ruta_modelo(args.db))
    print(f"Modelo guardado en {_ruta_modelo(args.db)}. `analizar` lo usará en lugar del léxico.")
    return 0


def cmd_reporte(args) -> int:
    from .analisis.reporte import generar
    texto = generar(Almacen(args.db).con, _catalogo(args.actores))
    if args.salida:
        Path(args.salida).write_text(texto, encoding="utf-8")
        print(f"Reporte escrito en {args.salida}")
    else:
        print(texto)
    return 0


def cmd_dashboard(args) -> int:
    from .analisis.dashboard import generar
    html = generar(Almacen(args.db).con, _catalogo(args.actores), args.consulta or "")
    Path(args.salida).write_text(html, encoding="utf-8")
    print(f"Dashboard escrito en {args.salida} ({len(html) // 1024} KB). Ábrelo en el navegador.")
    return 0


def cmd_alertas(args) -> int:
    import json
    from .analisis.psicologia import ETIQUETAS
    from .analisis.tendencias import detectar, intervalo_sugerido
    con = Almacen(args.db).con
    series: dict[str, list] = {}
    sql = """SELECT p.fecha, a.actores, s.emociones, s.tecnicas FROM publicaciones p
             JOIN analisis a USING (plataforma, id_externo) LEFT JOIN psicologia s USING (plataforma, id_externo)
             WHERE a.pais = 'MX'"""
    total = []
    for fecha, act, emo, tec in con.execute(sql):
        f = datetime.fromisoformat(fecha)
        total.append(f)
        for a in json.loads(act or "[]"):
            series.setdefault(f"menciones:{a}", []).append(f)
        for k in json.loads(emo or "[]") + json.loads(tec or "[]"):
            series.setdefault(ETIQUETAS.get(k, k), []).append(f)
    intervalo = args.intervalo or intervalo_sugerido(total)
    # Las series se miden por su PESO en la conversación; el volumen total, aparte y en bruto.
    alertas = detectar(series, intervalo, total=total, factor=args.factor, h=args.umbral)
    alertas += [a for a in detectar({"VOLUMEN TOTAL": total}, intervalo, factor=args.factor, h=args.umbral)]
    alertas.sort(key=lambda a: (a.momento, a.puntaje), reverse=True)
    if not alertas:
        print(f"Sin aceleraciones (por {intervalo}).")
        return 0
    for a in alertas[: args.n]:
        print(f"{a.momento:%Y-%m-%d %H:%M} UTC  {a.serie:<40} {a.observado:>5} vs {a.esperado:>6.1f} esperadas "
              f"({'tema nuevo' if a.esperado <= 0.5 else f'{a.cambio:+.0%}'})  puntaje {a.puntaje}")
    return 0


def cmd_app(args) -> int:
    from .app import Servicio, servir
    actores = args.actores if Path(args.actores).exists() else str(Path(__file__).with_name("actores.example.yaml"))
    modelo = _ruta_modelo(args.db)
    servicio = Servicio(args.carpeta, actores, modelo_postura=modelo if Path(modelo).exists() else None)
    import os
    puerto = args.puerto or int(os.environ.get("PORT", 8765))
    servir(servicio, puerto, abrir=not args.no_abrir, servidor=args.servidor, clave=os.environ.get("RADAR_CLAVE"))
    return 0


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="radar", description="Recolección de conversación pública")
    p.add_argument("--db", default="radar.db")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("recolectar")
    r.add_argument("plataforma", choices=["youtube", "bluesky", "threads", "facebook", "archivo"])
    r.add_argument("consulta", help="tema; ID de página (facebook); ruta (archivo)")
    r.add_argument("--dias", type=float, default=7)
    r.add_argument("--limite", type=int, default=1000)
    r.add_argument("--plataforma-archivo", default="tiktok")
    r.set_defaults(func=cmd_recolectar)
    t = sub.add_parser("todo", help="todas las fuentes y temas de un archivo YAML")
    t.add_argument("--config", default="temas.yaml")
    t.set_defaults(func=cmd_todo)
    s = sub.add_parser("resumen")
    s.set_defaults(func=cmd_resumen)
    an = sub.add_parser("analizar", help="país, actores, coordinación, postura y narrativas")
    an.add_argument("--actores", default="actores.yaml")
    an.add_argument("--sin-narrativas", action="store_true")
    an.set_defaults(func=cmd_analizar)
    et = sub.add_parser("etiquetar", help="etiqueta posturas a mano para entrenar el modelo")
    et.add_argument("actor")
    et.add_argument("--n", type=int, default=30)
    et.add_argument("--actores", default="actores.yaml")
    et.set_defaults(func=cmd_etiquetar)
    en = sub.add_parser("entrenar", help="entrena el modelo de postura con tus etiquetas")
    en.set_defaults(func=cmd_entrenar)
    db = sub.add_parser("dashboard", help="dashboard HTML interactivo (un solo archivo)")
    db.add_argument("--salida", default="dashboard.html")
    db.add_argument("--consulta", help="palabras clave precargadas en el buscador")
    db.add_argument("--actores", default="actores.yaml")
    db.set_defaults(func=cmd_dashboard)
    al = sub.add_parser("alertas", help="aceleraciones por actor, emoción y técnica (CUSUM)")
    al.add_argument("--intervalo", choices=["hora", "dia"])
    al.add_argument("--factor", type=float, default=1.5, help="aumento a detectar (1.5 = +50 %%)")
    al.add_argument("--umbral", type=float, default=3.0, help="más bajo = avisa antes, más falsas alarmas")
    al.add_argument("-n", type=int, default=20)
    al.set_defaults(func=cmd_alertas)
    ap = sub.add_parser("app", help="aplicación web local: escribe un tema y se investiga en vivo")
    ap.add_argument("--puerto", type=int, help="por defecto $PORT o 8765")
    ap.add_argument("--servidor", action="store_true",
                    help="para publicarla en internet: 0.0.0.0, contraseña obligatoria (RADAR_CLAVE)")
    ap.add_argument("--carpeta", default="radar_busquedas")
    ap.add_argument("--actores", default="actores.yaml")
    ap.add_argument("--no-abrir", action="store_true")
    ap.set_defaults(func=cmd_app)
    rp = sub.add_parser("reporte")
    rp.add_argument("--actores", default="actores.yaml")
    rp.add_argument("--salida")
    rp.set_defaults(func=cmd_reporte)
    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
