"""Línea de comandos.

    python -m radar recolectar youtube "reforma judicial" --dias 7 --limite 2000
    python -m radar recolectar bluesky "Sheinbaum" --dias 2
    python -m radar recolectar facebook 123456789          # ID de página
    python -m radar recolectar archivo export_tiktok.csv --plataforma-archivo tiktok
    python -m radar todo --config temas.yaml              # todas las fuentes
    python -m radar resumen
"""
from __future__ import annotations

import argparse
import sys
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
    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
