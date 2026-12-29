// Cálculo de las gráficas, sin tocar la página: aquí se puede probar todo.
const DIA_MS = 864e5;
const sumar = (dia, n) => new Date(Date.parse(dia) + n * DIA_MS).toISOString().slice(0, 10);

/** De qué fecha a qué fecha y cada cuánto se junta una vela. */
export const RANGOS = {
  hoy: { rotulo: 'Hoy', dias: 0 },
  semana: { rotulo: '1S', dias: 7, vela: 'dia' },
  mes: { rotulo: '1M', dias: 30, vela: 'dia' },
  trimestre: { rotulo: '3M', dias: 90, vela: 'semana' },
  anio: { rotulo: '1A', dias: 365, vela: 'mes' },
};

const grupo = {
  dia: (d) => d,
  semana: (d) => sumar(d, -((new Date(d).getUTCDay() + 6) % 7)),
  mes: (d) => `${d.slice(0, 7)}-01`,
};

/**
 * Velas del saldo: { dia, abre, cierra, alto, bajo }. En "hoy" hay una por movimiento;
 * en los demás, una por día aunque no haya movimientos.
 */
export function velas({ inicio: primero, base, puntos }, hoy, rango, porGrupo = false) {
  if (!primero) return [];
  let valor = base;
  if (rango === 'hoy') {
    const de = [];
    for (const [dia, cambio] of puntos) {
      const abre = valor;
      valor += cambio;
      if (dia >= hoy) de.push({ dia, abre, cierra: valor, alto: Math.max(abre, valor), bajo: Math.min(abre, valor) });
    }
    return de.length ? de : [{ dia: hoy, abre: valor, cierra: valor, alto: valor, bajo: valor }];
  }
  const inicio = [sumar(hoy, -RANGOS[rango].dias), primero < hoy ? primero : hoy].sort()[1]; // nada antes del primer saldo
  const lista = [];
  let i = 0;
  while (i < puntos.length && puntos[i][0] < inicio) valor += puntos[i++][1];
  // Un movimiento con fecha futura se cuenta en el último día.
  for (let dia = inicio; dia <= hoy; dia = sumar(dia, 1)) {
    const v = { dia, abre: valor, cierra: valor, alto: valor, bajo: valor };
    while (i < puntos.length && (puntos[i][0] <= dia || dia === hoy)) {
      valor += puntos[i++][1];
      v.alto = Math.max(v.alto, valor);
      v.bajo = Math.min(v.bajo, valor);
    }
    v.cierra = valor;
    lista.push(v);
  }
  if (!porGrupo) return lista;
  const juntas = new Map();
  for (const v of lista) {
    const k = grupo[RANGOS[rango].vela](v.dia);
    const j = juntas.get(k);
    if (!j) juntas.set(k, { ...v, dia: k < v.dia ? v.dia : k });
    else Object.assign(j, { cierra: v.cierra, alto: Math.max(j.alto, v.alto), bajo: Math.min(j.bajo, v.bajo) });
  }
  return [...juntas.values()];
}

/** 1, 2 o 5 por una potencia de diez, igual o mayor que `v`. */
export function escalon(v) {
  const base = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return [1, 2, 5, 10].find((k) => k * base >= v) * base;
}

/** Límites y marcas redondas para el eje, con aire arriba y abajo. */
export function eje(min, max, marcas = 4) {
  if (min === max) {
    const aire = Math.max(Math.abs(min) * 0.02, 10_000);
    min -= aire;
    max += aire;
  }
  const paso = escalon((max - min) / marcas / 100) * 100;
  const aire = (max - min) * 0.08;
  const [desde, hasta] = [min - aire, max + aire];
  const lista = [];
  for (let v = Math.ceil(desde / paso) * paso; v <= hasta; v += paso) lista.push(v);
  return { desde, hasta, marcas: lista };
}

/** Mapa de calor: reparte el rectángulo según `total`, lo más cuadrado posible. */
export function mosaico(lista, ancho, alto) {
  const suma = lista.reduce((t, x) => t + x.total, 0);
  const areas = lista.map((x) => ({ ...x, area: (x.total / suma) * ancho * alto }));
  const cajas = [];
  let [x, y, w, a] = [0, 0, ancho, alto];
  const peor = (fila, lado) => {
    const s = fila.reduce((t, f) => t + f.area, 0);
    return Math.max(...fila.map((f) => Math.max((lado * lado * f.area) / (s * s), (s * s) / (lado * lado * f.area))));
  };
  while (areas.length) {
    const lado = Math.min(w, a);
    const fila = [areas.shift()];
    while (areas.length && peor([...fila, areas[0]], lado) <= peor(fila, lado)) fila.push(areas.shift());
    const grueso = fila.reduce((t, f) => t + f.area, 0) / lado;
    let corre = 0;
    for (const { area, ...f } of fila) {
      const largo = area / grueso;
      cajas.push(w >= a ? { ...f, x, y: y + corre, w: grueso, h: largo } : { ...f, x: x + corre, y, w: largo, h: grueso });
      corre += largo;
    }
    if (w >= a) [x, w] = [x + grueso, w - grueso];
    else [y, a] = [y + grueso, a - grueso];
  }
  return cajas;
}

/** Cambio en % contra el mes anterior; null si no había con qué comparar. */
export const cambio = (ahora, antes) => (antes > 0 ? Math.round(((ahora - antes) * 100) / antes) : null);
