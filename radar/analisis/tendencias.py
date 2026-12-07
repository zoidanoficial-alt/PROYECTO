"""Detección temprana de tendencias.

Para cada serie (menciones de un actor, de una narrativa, de una emoción...)
se cuentan publicaciones por intervalo (hora o día) y se buscan aceleraciones
con CUSUM de Poisson (Page, 1954; Lucas, 1985):

    λ0 = tasa esperada (promedio de los intervalos previos)
    λ1 = tasa que queremos detectar (λ0 × factor, p. ej. 1.5 = +50 %)
    S_t = max(0, S_{t-1} + x_t·ln(λ1/λ0) − (λ1 − λ0))
    alarma si S_t > h

CUSUM acumula excesos pequeños y consecutivos: tres intervalos seguidos con
+30 % disparan la alarma aunque ninguno por sí solo sea llamativo. Para una
tasa de falsas alarmas dada, es el método que detecta un cambio con el menor
retraso posible. `h` regula el equilibrio: más bajo = avisa antes y se
equivoca más.

Normalización por volumen: si ese día se recolectó el triple (porque la
consulta pegó más o porque corriste el colector más veces), TODAS las series
suben y no es noticia. Por eso, cuando se pasa el total de publicaciones por
intervalo, lo esperado es la PROPORCIÓN histórica de la serie × el total del
intervalo: la alarma salta cuando la serie gana peso dentro de la conversación.
"""
from __future__ import annotations

import math
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone


@dataclass
class Alerta:
    serie: str
    momento: datetime
    observado: int
    esperado: float
    puntaje: float

    @property
    def cambio(self) -> float:
        return self.observado / self.esperado - 1 if self.esperado else float("inf")


def truncar(fecha: datetime, intervalo: str) -> datetime:
    fecha = fecha.astimezone(timezone.utc)
    return fecha.replace(minute=0, second=0, microsecond=0) if intervalo == "hora" else \
        fecha.replace(hour=0, minute=0, second=0, microsecond=0)


def serie(fechas: list[datetime], intervalo: str, inicio: datetime, fin: datetime) -> list[tuple[datetime, int]]:
    paso = timedelta(hours=1) if intervalo == "hora" else timedelta(days=1)
    conteo = Counter(truncar(f, intervalo) for f in fechas)
    t, salida = truncar(inicio, intervalo), []
    while t <= fin:
        salida.append((t, conteo.get(t, 0)))
        t += paso
    return salida


def cusum_poisson(conteos: list[int], factor: float = 1.5, h: float = 3.0, minimo_base: int = 3,
                  piso: float = 0.5, totales: list[int] | None = None) -> list[tuple[int, float, float]]:
    """Devuelve [(índice, esperado, puntaje)] de cada alarma. `piso` evita que
    una base casi nula convierta una sola publicación en alarma. Con `totales`,
    lo esperado se ajusta al volumen de cada intervalo (ver arriba)."""
    alarmas, s = [], 0.0
    for t in range(minimo_base, len(conteos)):
        previos = conteos[:t]
        if totales is not None:
            base = sum(totales[:t])
            lam0 = max((sum(previos) / base if base else 0.0) * totales[t], piso)
        else:
            lam0 = max(sum(previos) / len(previos), piso)
        lam1 = lam0 * factor
        s = max(0.0, s + conteos[t] * math.log(lam1 / lam0) - (lam1 - lam0))
        if s > h:
            alarmas.append((t, lam0, round(s, 2)))
            s = 0.0  # reinicio tras alarmar
    return alarmas


def detectar(series: dict[str, list[datetime]], intervalo: str = "dia", total: list[datetime] | None = None,
             **kw) -> list[Alerta]:
    """`total`: fechas de TODAS las publicaciones; si se da, cada serie se mide
    contra su peso habitual en la conversación en vez de contra su conteo bruto."""
    todas = total or [f for fs in series.values() for f in fs]
    if not todas:
        return []
    inicio, fin = min(todas), max(todas)
    totales = [c for _, c in serie(total, intervalo, inicio, fin)] if total else None
    alertas = []
    for nombre, fechas in series.items():
        s = serie(fechas, intervalo, inicio, fin)
        for i, esperado, puntaje in cusum_poisson([c for _, c in s], totales=totales, **kw):
            alertas.append(Alerta(nombre, s[i][0], s[i][1], round(esperado, 2), puntaje))
    return sorted(alertas, key=lambda a: (a.momento, -a.puntaje), reverse=True)


def intervalo_sugerido(fechas: list[datetime]) -> str:
    """Con menos de 4 días de datos, por hora; si no, por día."""
    return "hora" if fechas and (max(fechas) - min(fechas)) < timedelta(days=4) else "dia"
