"""Línea de comandos.

    python -m radar recolectar youtube "reforma judicial" --dias 7 --limite 2000
    python -m radar recolectar bluesky "Sheinbaum" --dias 2
    python -m radar recolectar facebook 123456789          # ID de página
    python -m radar recolectar archivo export_tiktok.csv --plataforma-archivo tiktok
    python -m radar resumen
"""
from __future__ import annotations

import argparse
import sys
from datetime import datetime, timedelta, timezone

from .almacen import Almacen
from .colectores.base import ErrorColector
from .modelo import Anonimizador


def _colector(nombre: str, anon: Anonimizador, args):
    if nombre == "youtube":
        from .colectores.youtube import ColectorYouTube
        return ColectorYouTube(anon)
    if nombre == "bluesky":
        from .colectores.bluesky import ColectorBluesky
        return ColectorBluesky(anon)
    if nombre == "threads":
        from .colectores.meta import ColectorThreads
        return ColectorThreads(anon)
    if nombre == "facebook":
        from .colectores.meta import ColectorPaginaFacebook
        return ColectorPaginaFacebook(anon)
    if nombre == "archivo":
        from .colectores.archivo import ImportadorArchivo
        return ImportadorArchivo(anon, plataforma=args.plataforma_archivo)
    raise SystemExit(f"plataforma desconocida: {nombre}")


def cmd_recolectar(args) -> int:
    anon = Anonimizador.desde_entorno()
    almacen = Almacen(args.db)
    desde = datetime.now(timezone.utc) - timedelta(days=args.dias)
    try:
        colector = _colector(args.plataforma, anon, args)
    except ErrorColector as e:
        print(f"[{args.plataforma}] no configurado: {e}", file=sys.stderr)
        return 2
    plataforma = colector.plataforma
    corrida = almacen.iniciar_corrida(plataforma, args.consulta)
    recibidas = nuevas = 0
    error = None

    def contar(gen):
        nonlocal recibidas
        for pub in gen:
            recibidas += 1
            yield pub

    try:
        _, nuevas = almacen.guardar(contar(colector.recolectar(args.consulta, desde, args.limite)), corrida)
    except ErrorColector as e:
        error = str(e)
        print(f"[{plataforma}] detenido: {e}", file=sys.stderr)
    finally:
        # Lo recolectado antes de un error ya quedó guardado (commits por lote)
        almacen.cerrar_corrida(corrida, recibidas, nuevas, error)
    extra = f" · cuota YouTube usada: {colector.unidades_usadas}" if hasattr(colector, "unidades_usadas") else ""
    print(f"[{plataforma}] corrida #{corrida}: {recibidas} recibidas, {nuevas} nuevas{extra}")
    return 1 if error else 0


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
    s = sub.add_parser("resumen")
    s.set_defaults(func=cmd_resumen)
    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
