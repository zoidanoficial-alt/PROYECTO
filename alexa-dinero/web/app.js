// Página y app de "mi dinero". Lee y escribe la misma libreta que Alexa.
import { cambio, eje, escalon, mosaico, RANGOS, velas } from './graficas.js';

const $ = (id) => document.getElementById(id);
const CLAVE = /^[A-Za-z0-9_-]{32,64}$/;
const memoria = {
  leer: (k) => JSON.parse(localStorage.getItem(k) ?? 'null'),
  poner: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

const VERSION = 2; // la misma que en src/api.js

let clave = memoria.leer('clave');
let estado = memoria.leer('estado');
if (estado?.version !== VERSION) estado = null; // lo guardó otra versión: puede faltarle algo
let cola = memoria.leer('cola') ?? []; // gastos e ingresos anotados sin señal
let mes = null; // null: el mes en curso, según el servidor
let pestana = 'inicio';
let enLinea = false;

// --- Utilidades ---------------------------------------------------------------

/** Crea un elemento. Los textos entran como texto, nunca como HTML. */
function h(tag, props = {}, ...hijos) {
  const e = tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}

const conCentavos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const sinCentavos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const $$ = (c) => (c % 100 ? conCentavos : sinCentavos).format(c / 100);
const entero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
/** Para el eje: completo mientras quepa, y si no "120 k". */
const deEje = (c) => (Math.abs(c) < 1e7 ? entero : compacto).format(c / 100);
const compacto = new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1 });

const fecha = (dia, f) => new Intl.DateTimeFormat('es-MX', { ...f, timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`));
const nombreMes = (m) => fecha(`${m}-01`, { month: 'long', year: 'numeric' }).replace(' de ', ' ');
const diaCorto = (d) => fecha(d, { day: 'numeric', month: 'short', year: d.slice(0, 4) === estado.hoy.slice(0, 4) ? undefined : 'numeric' });
const moverMes = (m, n) => {
  const [a, x] = m.split('-').map(Number);
  return new Date(Date.UTC(a, x - 1 + n, 1)).toISOString().slice(0, 7);
};
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** "1,500.50" -> 150050; null si no es una cantidad. */
function centavos(t) {
  const limpio = String(t).replace(/[$\s,]/g, '');
  return /^\d{1,9}(\.\d{1,2})?$/.test(limpio) ? Math.round(Number(limpio) * 100) : null;
}
const nuevaClave = () => crypto.randomUUID();

let relojGlobo;
function avisar(texto) {
  $('globo').textContent = texto;
  $('globo').hidden = false;
  clearTimeout(relojGlobo);
  relojGlobo = setTimeout(() => ($('globo').hidden = true), 4000);
}

// --- Conexión -------------------------------------------------------------------

class SinSenal extends Error {}

async function pedir(ruta, orden) {
  let r;
  try {
    r = await fetch(`/api/${ruta}`, {
      headers: { authorization: `Bearer ${clave}` },
      signal: AbortSignal.timeout(12_000),
      ...(orden && { method: 'POST', body: JSON.stringify(orden) }),
    });
  } catch {
    throw new SinSenal('No hay conexión');
  }
  if (r.status === 401) {
    desconectar('La clave cambió. Conecta otra vez este aparato.');
    throw new Error('Clave incorrecta');
  }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw r.status >= 500 ? new SinSenal(datos.error ?? 'El servidor no contestó') : new Error(datos.error ?? 'No se pudo');
  return datos;
}

const consulta = () => (mes ? `?mes=${mes}` : '');

function recibir(nuevo) {
  if (nuevo.version !== VERSION) {
    // Se publicó otra versión con esta pantalla abierta. Un solo intento, por si aún no se propaga.
    if (sessionStorage.getItem('recarga') !== String(nuevo.version)) {
      sessionStorage.setItem('recarga', nuevo.version);
      location.reload();
    }
    return;
  }
  if (mes && nuevo.mes !== mes) return; // llegó tarde: ya cambió de mes
  estado = nuevo;
  if (!mes) memoria.poner('estado', estado);
  enLinea = true;
  pintar();
}

let turno = 0;
async function cargar() {
  const mio = ++turno;
  $('contenido').style.opacity = estado && mes && estado.mes !== mes ? '.5' : '';
  try {
    const nuevo = await pedir(`estado${consulta()}`);
    if (mio === turno) recibir(nuevo);
  } catch (e) {
    if (mio !== turno || !clave) return;
    enLinea = false;
    if (estado) {
      if (mes && estado.mes !== mes) mes = estado.mes; // sin señal solo hay lo guardado
      pintar();
    } else {
      $('contenido').replaceChildren(h('p', { class: 'vacio' }, `${e.message}. `, h('button', { onclick: cargar }, 'Reintentar')));
    }
  }
}

/** Manda una orden. Solo los gastos e ingresos esperan en el aparato si no hay señal. */
async function mandar(orden) {
  try {
    turno += 1;
    recibir(await pedir(`orden${consulta()}`, orden));
  } catch (e) {
    if (!(e instanceof SinSenal)) throw e;
    enLinea = false;
    if (orden.orden !== 'anotar' || orden.apartado) throw new Error('Sin conexión. Inténtalo cuando vuelva la señal.');
    cola.push(orden);
    memoria.poner('cola', cola);
    pintar();
    avisar('Sin señal: quedó en este aparato y se subirá solo.');
  }
}

let vaciando = false;
async function vaciarCola() {
  if (vaciando || !clave) return;
  vaciando = true;
  try {
    while (cola.length) {
      try {
        await pedir('orden', cola[0]); // la clave de cada orden evita duplicados al reintentar
      } catch (e) {
        if (e instanceof SinSenal || !clave) return;
        avisar(`No se pudo subir "${cola[0].concepto}": ${e.message}`);
      }
      cola.shift();
      memoria.poner('cola', cola);
    }
  } finally {
    vaciando = false;
  }
}

async function sincronizar() {
  await vaciarCola();
  await cargar();
}

let vivo;
let espera = 1000;
function escuchar() {
  if (!clave || (vivo && vivo.readyState <= WebSocket.OPEN)) return;
  const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/vivo`, ['dinero', clave]);
  vivo = ws;
  const latido = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 45_000);
  ws.onopen = () => {
    espera = 1000;
    sincronizar();
  };
  ws.onmessage = (m) => m.data === 'cambio' && cargar();
  ws.onclose = () => {
    clearInterval(latido);
    if (vivo !== ws || !clave) return;
    vivo = null;
    enLinea = false;
    pintarConexion();
    if (document.visibilityState === 'visible') setTimeout(escuchar, espera);
    espera = Math.min(espera * 2, 60_000);
  };
}

function desconectar(motivo) {
  clave = null;
  estado = null;
  localStorage.removeItem('clave');
  localStorage.removeItem('estado');
  vivo?.close();
  vivo = null;
  if ($('dialogo').open) $('dialogo').close();
  $('conectar-motivo').textContent = motivo;
  $('libreta').hidden = true;
  $('conectar').hidden = false;
}

function conectar(nueva) {
  if (clave !== nueva) {
    estado = null;
    localStorage.removeItem('estado');
  }
  clave = nueva;
  memoria.poner('clave', clave);
  $('conectar').hidden = true;
  $('libreta').hidden = false;
  if (estado) pintar();
  sincronizar();
  escuchar();
}

// --- Formularios ------------------------------------------------------------------

function abrirDialogo(...hijos) {
  const d = $('dialogo');
  d.replaceChildren(...hijos);
  if (!d.open) d.showModal();
}
const cerrar = () => $('dialogo').close();

let listas = 0;
/** campo: { n, rotulo, tipo: dinero|texto|fecha|numero|elige, valor, opciones, sugiere, opcional } */
function campo(c) {
  const comun = { name: c.n, required: !c.opcional, autocomplete: 'off' };
  if (c.tipo === 'elige') {
    const s = h('select', comun, c.opciones.map(([v, t]) => h('option', { value: v, selected: v === c.valor }, t)));
    return h('label', {}, c.rotulo, s);
  }
  const extra = {
    dinero: { inputmode: 'decimal', class: 'dinero', placeholder: '0' },
    fecha: { type: 'date', max: c.max, min: c.min },
    numero: { type: 'number', min: c.min, max: c.max, inputmode: 'numeric' },
    texto: { maxlength: 80, placeholder: c.ejemplo },
  }[c.tipo];
  const lista = c.sugiere?.length ? `lista-${++listas}` : null;
  return h('label', {}, c.rotulo,
    h('input', { ...comun, ...extra, list: lista, value: c.valor ?? '' }),
    lista && h('datalist', { id: lista }, c.sugiere.map((v) => h('option', { value: v }))));
}

/** `enviar(valores)` devuelve la orden, o lanza Error con lo que falta. */
function forma({ campos, enviar, boton = 'Guardar', quitar = null }) {
  const error = h('p', { class: 'error', role: 'alert', hidden: true });
  const f = h('form', { novalidate: true }, campos.map(campo), error,
    h('div', { class: 'botones' },
      quitar && h('button', { type: 'button', class: 'peligro', onclick: () => hacer(() => quitar.orden) }, quitar.texto),
      h('button', { type: 'button', class: 'suave', onclick: cerrar }, 'Cancelar'),
      h('button', { class: 'principal' }, boton)));
  async function hacer(crear) {
    error.hidden = true;
    const botones = [...f.querySelectorAll('button')];
    botones.forEach((b) => (b.disabled = true));
    try {
      await mandar(crear());
      cerrar();
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    } finally {
      botones.forEach((b) => (b.disabled = false));
    }
  }
  // Una clave por formulario: tocar Guardar otra vez tras un error no duplica.
  const unica = nuevaClave();
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    hacer(() => {
      const v = Object.fromEntries(new FormData(f));
      for (const c of campos) {
        if (!v[c.n].trim() && !c.opcional) throw new Error(`Falta: ${c.rotulo.toLowerCase()}`);
        if (c.tipo === 'dinero') {
          v[c.n] = centavos(v[c.n]);
          if (v[c.n] === null || (!v[c.n] && !c.cero)) throw new Error('Escribe una cantidad válida, por ejemplo 200 o 99.50');
        }
      }
      return { ...enviar(v), clave: unica };
    });
  });
  return f;
}

const abrirForma = (titulo, f, nota) => abrirDialogo(h('h2', {}, titulo), nota ? h('p', { class: 'nota' }, nota) : '', forma(f));
const enPesos = (c) => (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
const opcionesCategoria = () => estado.categorias.map((c) => [c, c]);
const conceptosUsados = (tipo) => [...new Set(estado.movimientos.filter((m) => m.tipo === tipo).map((m) => m.concepto))].slice(0, 30);

const TIPOS = {
  gasto: ['Gasto', (de) => ({
    campos: [
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'concepto', rotulo: 'En qué', tipo: 'texto', ejemplo: 'gasolina, tacos, renta…', sugiere: conceptosUsados('gasto') },
      { n: 'categoria', rotulo: 'Categoría', tipo: 'elige', opcional: true, opciones: [['', 'Automática'], ...opcionesCategoria()] },
      ...(estado.metas.some((m) => m.lleva > 0) ? [{ n: 'apartado', rotulo: 'Sale de', tipo: 'elige', opcional: true, valor: de,
        opciones: [['', `Disponible (${$$(estado.saldo)})`], ...estado.metas.filter((m) => m.lleva > 0).map((m) => [m.nombre, `Apartado ${m.nombre} (${$$(m.lleva)})`])] }] : []),
      { n: 'dia', rotulo: 'Fecha', tipo: 'fecha', valor: hoyLocal() },
    ],
    enviar: ({ categoria, apartado, ...v }) => ({ orden: 'anotar', tipo: 'gasto', ...v, ...(categoria && { categoria }), ...(apartado && { apartado }) }),
  })],
  ingreso: ['Ingreso', () => ({
    campos: [
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'concepto', rotulo: 'De qué', tipo: 'texto', ejemplo: 'quincena, una venta…', sugiere: conceptosUsados('ingreso') },
      { n: 'dia', rotulo: 'Fecha', tipo: 'fecha', valor: hoyLocal() },
    ],
    enviar: (v) => ({ orden: 'anotar', tipo: 'ingreso', ...v }),
  })],
  ahorro: ['Apartar', () => ({
    campos: [
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'meta', rotulo: 'En qué apartado', tipo: 'texto', ejemplo: 'coche, transporte, emergencias…', sugiere: [...new Set([...estado.metas.map((m) => m.nombre), 'fondo de emergencia', 'retiro'])] },
    ],
    enviar: (v) => ({ orden: 'ahorro', ...v }),
  })],
  prestamo: ['Préstamo', () => ({
    campos: [
      { n: 'caso', rotulo: 'Qué pasó', tipo: 'elige', opciones: [
        ['prestamo 1', 'Le presté o le pagué'], ['prestamo -1', 'Me prestó o me pagó'],
        ['deuda 1', 'Me debe (no salió de mi dinero)'], ['deuda -1', 'Le debo (no recibí dinero)']] },
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'persona', rotulo: 'Quién', tipo: 'texto', sugiere: estado.deudas.map((d) => d.persona) },
    ],
    enviar: ({ caso, centavos: c, persona }) => {
      const [tipo, signo] = caso.split(' ');
      return { orden: 'prestamo', tipo, centavos: c * signo, persona };
    },
  })],
};

/** Hoy en este aparato: lo guardado sin señal puede ser de ayer. */
const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function anotar(tipo = 'gasto', de = '') {
  abrirDialogo(
    h('h2', {}, 'Anotar'),
    h('div', { class: 'tipos', role: 'group', 'aria-label': 'Tipo' },
      Object.entries(TIPOS).map(([t, [texto]]) =>
        h('button', { type: 'button', 'aria-pressed': String(t === tipo), onclick: () => anotar(t) }, texto))),
    forma(TIPOS[tipo][1](de)),
  );
  $('dialogo').querySelector('input.dinero').focus();
}

function editar(m) {
  const quitar = { texto: 'Borrar', orden: { orden: 'borrar', id: m.id } };
  if (!['gasto', 'ingreso'].includes(m.tipo)) {
    const f = forma({ campos: [], enviar: () => quitar.orden, boton: 'Borrar' });
    return abrirDialogo(h('h2', {}, `¿Borrar ${describir(m).toLowerCase()} de ${$$(Math.abs(m.centavos))}?`), f);
  }
  return abrirForma(m.tipo === 'gasto' ? 'Editar gasto' : 'Editar ingreso', {
    quitar,
    campos: [
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero', valor: enPesos(m.centavos) },
      { n: 'concepto', rotulo: m.tipo === 'gasto' ? 'En qué' : 'De qué', tipo: 'texto', valor: m.concepto },
      ...(m.tipo === 'gasto' ? [{ n: 'categoria', rotulo: 'Categoría', tipo: 'elige', valor: m.categoria, opciones: opcionesCategoria() }] : []),
      { n: 'dia', rotulo: 'Fecha', tipo: 'fecha', valor: m.dia },
    ],
    enviar: (v) => ({ orden: 'editar', id: m.id, ...v }),
  });
}

const formaSaldo = () => abrirForma('¿Cuánto tienes ahorita?', {
  campos: [{ n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero', cero: true, valor: estado.conSaldo && estado.saldo >= 0 ? enPesos(estado.saldo) : '' }],
  enviar: (v) => ({ orden: 'saldo', ...v }),
}, 'Suma efectivo y cuentas, sin contar lo que ya apartaste.');

const formaSueldo = () => abrirForma('Tu quincena', {
  quitar: estado.sueldo ? { texto: 'Quitar', orden: { orden: 'sueldo', centavos: 0 } } : null,
  campos: [
    { n: 'centavos', rotulo: 'Cuánto te pagan cada quincena', tipo: 'dinero', valor: estado.sueldo ? enPesos(estado.sueldo.centavos) : '' },
    { n: 'siguiente', rotulo: 'Próximo pago (vacío: el 15 o el último)', tipo: 'fecha', opcional: true, valor: estado.sueldo?.siguiente },
  ],
  enviar: ({ siguiente, ...v }) => ({ orden: 'sueldo', ...v, ...(siguiente && { siguiente }) }),
}, 'No se suma a tu saldo hasta que confirmes que te cayó.');

const formaCosto = () => abrirForma('¿Cuánto te cuesta vivir un mes?', {
  campos: [{ n: 'centavos', rotulo: 'Cantidad al mes', tipo: 'dinero', cero: true, valor: estado.costo ? enPesos(estado.costo) : '' }],
  enviar: (v) => ({ orden: 'costo', ...v }),
}, 'Con todo: renta, comida, transporte. Pon 0 para usar el promedio de tus gastos.');

const formaMeta = (m) => abrirForma(m ? 'Editar meta' : 'Nueva meta', {
  quitar: m?.limite ? { texto: 'Quitar', orden: { orden: 'borrarMeta', nombre: m.nombre } } : null,
  campos: [
    { n: 'nombre', rotulo: 'Para qué', tipo: 'texto', valor: m?.nombre, ejemplo: 'un viaje, una cámara…' },
    { n: 'centavos', rotulo: 'Cuánto quieres juntar', tipo: 'dinero', valor: m?.objetivo ? enPesos(m.objetivo) : '' },
    { n: 'limite', rotulo: 'Para cuándo', tipo: 'fecha', valor: m?.limite, min: estado.hoy },
  ],
  enviar: (v) => ({ orden: 'meta', ...v }),
});

const formaLimite = (l) => abrirForma(l ? `Límite de ${l.categoria}` : 'Nuevo límite', {
  quitar: l ? { texto: 'Quitar', orden: { orden: 'limite', categoria: l.categoria, centavos: 0 } } : null,
  campos: [
    ...(l ? [] : [{ n: 'categoria', rotulo: 'Categoría', tipo: 'elige', opciones: opcionesCategoria() }]),
    { n: 'centavos', rotulo: 'Máximo al mes', tipo: 'dinero', valor: l ? enPesos(l.centavos) : '' },
  ],
  enviar: (v) => ({ orden: 'limite', categoria: l?.categoria, ...v }),
});

const formaPago = (p) => abrirForma(p ? `Pago fijo: ${p.nombre}` : 'Nuevo pago fijo', {
  quitar: p ? { texto: 'Quitar', orden: { orden: 'borrarPago', nombre: p.nombre } } : null,
  campos: [
    ...(p ? [] : [{ n: 'nombre', rotulo: 'Qué pagas', tipo: 'texto', ejemplo: 'renta, luz, internet…' }]),
    { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero', valor: p ? enPesos(p.centavos) : '' },
    { n: 'dia', rotulo: 'Día del mes', tipo: 'numero', min: 1, max: 31, valor: p?.dia },
  ],
  enviar: (v) => ({ orden: 'pago', nombre: p?.nombre, ...v, dia: Number(v.dia) }),
});

// --- Gráficas ---------------------------------------------------------------------

function pista(ev, titulo, ...lineas) {
  const p = $('pista');
  p.replaceChildren(h('span', {}, titulo), ...lineas.map(([valor, que]) => h('span', {}, h('b', {}, valor), que)));
  p.hidden = false;
  const r = ev.currentTarget.getBoundingClientRect();
  const x = Math.min(Math.max(8, r.left + r.width / 2 - p.offsetWidth / 2), innerWidth - p.offsetWidth - 8);
  p.style.left = `${x}px`;
  p.style.top = `${Math.max(8, r.top - p.offsetHeight - 8)}px`;
}
const sinPista = () => ($('pista').hidden = true);
const alSenalar = (f) => ({ onpointerenter: f, onfocus: f, onpointerleave: sinPista, onblur: sinPista });

const conSigno = (p) => (p === null ? 'nuevo' : p === 0 ? '= igual' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p)}%`);
const antesDe = (c) => estado.antes.find((a) => a.categoria === c)?.total ?? 0;
const verCategoria = (c) => () => {
  sinPista();
  filtro = c;
  irA('historial');
};

/** Mapa de calor: tamaño, lo gastado; color, contra el mes anterior a estas fechas. */
function mapa() {
  const lienzo = h('div', { class: 'lienzo mapa' });
  lienzo.dibujar = (ancho) => {
    const alto = ancho < 500 ? 230 : 260;
    lienzo.style.height = `${alto}px`;
    lienzo.replaceChildren(...mosaico(estado.porCategoria, ancho, alto).map((c) => {
      const p = cambio(c.total, antesDe(c.categoria));
      const tono = p === null || Math.abs(p) < 5 ? 'igual' : `${p > 0 ? 'mas' : 'menos'}${Math.abs(p) >= 25 ? '-2' : ''}`;
      const cabe = c.w > 62 && c.h > 44;
      return h('button', {
        class: `loseta ${tono}`,
        style: { left: `${c.x}px`, top: `${c.y}px`, width: `${c.w - 2}px`, height: `${c.h - 2}px`, fontSize: `${Math.min(19, Math.max(13, Math.sqrt(c.w * c.h) / 8))}px` },
        'aria-label': `${c.categoria}: ${$$(c.total)}, ${conSigno(p)}. Ver movimientos`,
        onclick: verCategoria(c.categoria),
        ...alSenalar((e) => pista(e, c.categoria, [$$(c.total), `${conSigno(p)}${p === null ? '' : ' contra el mes pasado'}`])),
      }, cabe && [h('b', {}, c.categoria), h('span', {}, conSigno(p))]);
    }));
  };
  return lienzo;
}

/** Las mismas categorías en lista, con sus cifras. */
function barrasCategoria() {
  const max = estado.porCategoria[0].total;
  return h('ul', { class: 'barras' }, estado.porCategoria.map((c) => {
    const p = cambio(c.total, antesDe(c.categoria));
    return h('li', {}, h('button', { onclick: verCategoria(c.categoria) },
      h('span', {}, c.categoria),
      h('span', { class: 'riel' }, h('i', { style: { width: `${(100 * c.total) / max}%` } })),
      h('span', { class: 'num' }, $$(c.total)),
      h('span', { class: `num ${p > 0 ? 'mal' : p < 0 ? 'bien' : 'nota'}` }, conSigno(p))));
  }));
}

/** Entró contra gastó, seis meses. */
function columnasMeses() {
  const An = 340, Al = 180, izq = 38, piso = 156, techo = 10;
  const tope = Math.max(...estado.meses.flatMap((m) => [m.entro, m.gasto]));
  const paso = escalon(tope / 100 / 3) * 100;
  const max = Math.ceil(tope / paso) * paso;
  const y = (v) => piso - ((piso - techo) * v) / max;
  const banda = (An - izq) / estado.meses.length;
  const ancho = 15;
  const columna = (x, v, cls) => {
    if (!v) return null;
    const alto = Math.max(2, piso - y(v));
    const r = Math.min(4, alto);
    return h('svg:path', { class: `marca ${cls}`, d: `M${x} ${piso}v${r - alto}q0 ${-r} ${r} ${-r}h${ancho - 2 * r}q${r} 0 ${r} ${r}v${alto - r}z` });
  };
  const marcas = [];
  for (let v = 0; v <= max; v += paso) {
    marcas.push(
      h('svg:line', { x1: izq, x2: An, y1: y(v), y2: y(v), class: v ? null : 'piso' }),
      h('svg:text', { x: izq - 6, y: y(v) + 4, 'text-anchor': 'end' }, compacto.format(v / 100)),
    );
  }
  const grupos = estado.meses.map((m, i) => {
    const x = izq + banda * i;
    const centro = x + banda / 2;
    return h('svg:g', {
      tabindex: 0, role: 'img', 'aria-label': `${nombreMes(m.mes)}: entró ${$$(m.entro)}, gastaste ${$$(m.gasto)}`,
      ...alSenalar((e) => pista(e, nombreMes(m.mes), [$$(m.entro), 'entró'], [$$(m.gasto), 'gastaste'])),
    },
    h('svg:rect', { class: 'golpe', x, y: techo, width: banda, height: Al - techo, fill: 'transparent', rx: 6 }),
    columna(centro - ancho - 1, m.entro, 's1'), columna(centro + 1, m.gasto, 's2'),
    h('svg:text', { x: centro, y: Al - 6, 'text-anchor': 'middle', class: m.mes === estado.mes ? 'actual' : null },
      fecha(`${m.mes}-01`, { month: 'short' })));
  });
  return [
    h('div', { class: 'leyenda' },
      h('span', { class: 'l1' }, 'Entró'), h('span', { class: 'l2' }, 'Gastaste')),
    h('svg:svg', { class: 'columnas', viewBox: `0 0 ${An} ${Al}` }, marcas, grupos),
    h('details', {}, h('summary', {}, 'Ver como tabla'),
      h('table', {}, h('tr', {}, h('th', {}, 'Mes'), h('th', {}, 'Entró'), h('th', {}, 'Gastaste'), h('th', {}, 'Quedó')),
        estado.meses.map((m) => h('tr', {}, h('th', {}, nombreMes(m.mes)), [m.entro, m.gasto, m.entro - m.gasto].map((v) => h('td', {}, $$(v))))))),
  ];
}

const medidor = (parte, total, pasado) =>
  h('span', { class: `medidor${pasado ? ' pasado' : ''}` }, h('i', { style: { width: `${Math.min(100, total ? (parte * 100) / total : 0)}%` } }));

// --- Pantallas -----------------------------------------------------------------------

const hoja = (titulo, boton, ...hijos) =>
  h('section', { class: 'hoja' },
    h('div', { class: 'titulo' }, h('h2', {}, titulo), boton && h('button', { onclick: boton[1] }, boton[0])),
    h('div', { class: 'cuerpo' }, ...hijos));
const vacio = (t) => h('p', { class: 'vacio' }, t);

let rango = memoria.leer('rango');
let forma_ = memoria.leer('forma') ?? 'linea';
const apartadoTotal = () => estado.metas.reduce((t, m) => t + m.lleva, 0);

function saldo() {
  if (!estado.conSaldo) {
    return hoja('Tu saldo', null,
      h('p', { class: 'grande' }, '¿Cuánto tienes?'),
      h('p', { class: 'nota' }, 'Con eso arranca tu gráfica. Puedes decírselo a Alexa: "tengo 3000 pesos".'),
      h('button', { class: 'principal', style: { marginTop: '1rem' }, onclick: formaSaldo }, 'Poner con cuánto empiezo'));
  }
  // Recién empezado, la vista de hoy ya tiene algo que contar.
  const r = rango ?? (diasEntre(estado.curva.inicio, estado.hoy) < 3 ? 'hoy' : 'mes');
  const elegir = (k, v) => () => {
    if (k === 'rango') rango = v;
    else forma_ = v;
    memoria.poner(k, v);
    pintar();
  };
  const opcion = (k, v, actual, texto) => h('button', { 'aria-pressed': String(v === actual), onclick: elegir(k, v) }, texto);
  const cifra_ = h('p', { class: 'grande' });
  const delta = h('p', { class: 'delta' });
  const lienzo = h('div', { class: 'lienzo curva' });
  const datos = velas(estado.curva, estado.hoy, r, forma_ === 'velas');
  lienzo.dibujar = (ancho) => curva(lienzo, ancho, datos, r, cifra_, delta);
  const actual = estado.mes === estado.hoy.slice(0, 7);
  return h('section', { class: 'hoja' },
    h('div', { class: 'titulo' }, h('h2', {}, 'Disponible'),
      h('div', { class: 'grupo', role: 'group', 'aria-label': 'Tipo de gráfica' }, opcion('forma', 'linea', forma_, 'Línea'), opcion('forma', 'velas', forma_, 'Velas'))),
    h('div', { class: 'cuerpo' },
      cifra_, delta, lienzo,
      h('div', { class: 'grupo rangos', role: 'group', 'aria-label': 'Periodo' }, Object.entries(RANGOS).map(([k, { rotulo }]) => opcion('rango', k, r, rotulo))),
      forma_ === 'velas' && h('div', { class: 'leyenda' }, h('span', { class: 'v1' }, 'Subió'), h('span', { class: 'l2' }, 'Bajó')),
      h('dl', { class: 'datos' }, [
        ['Apartado', apartadoTotal()],
        ['Total', estado.saldo + apartadoTotal()],
        ['Entró', estado.entro],
        ['Gastaste', estado.gasto],
        [actual ? 'Te queda' : 'Quedó', estado.entro - estado.gasto],
      ].map(([t, v]) => h('div', {}, h('dt', {}, t), h('dd', {}, $$(v)))))));
}

/** Gráfica del saldo. Al recorrerla, la cifra grande muestra el punto señalado. */
function curva(lienzo, ancho, datos, r, cifraGrande, delta) {
  const alto = ancho < 500 ? 220 : 300;
  const der = 58;
  const piso = alto - 22;
  const W = ancho - der;
  const enVelas = forma_ === 'velas';
  // En línea, el primer punto es con cuánto abrió.
  const pts = enVelas ? datos : [{ dia: datos[0].dia, cierra: datos[0].abre, apertura: true }, ...datos];
  const valores = enVelas ? datos.flatMap((v) => [v.alto, v.bajo]) : pts.map((v) => v.cierra);
  const e = eje(Math.min(...valores), Math.max(...valores));
  const y = (v) => piso - ((piso - 8) * (v - e.desde)) / (e.hasta - e.desde);
  const x = enVelas ? (i) => ((i + 0.5) * W) / pts.length : (i) => (i * W) / (pts.length - 1);
  const ultimo = datos.at(-1).cierra;
  const abrio = datos[0].abre;

  const cuando = (p, i) => {
    if (p.apertura) return r === 'hoy' ? 'Al empezar hoy' : `Al empezar el ${diaCorto(p.dia)}`;
    if (r === 'hoy') return `Movimiento ${enVelas ? i + 1 : i} de hoy`;
    const v = enVelas ? RANGOS[r].vela : 'dia';
    return v === 'semana' ? `Semana del ${diaCorto(p.dia)}` : v === 'mes' ? nombreMes(p.dia.slice(0, 7)) : diaCorto(p.dia);
  };
  const leer = (i) => {
    if (i === null) {
      const d = ultimo - abrio;
      const pct = abrio > 0 ? ` (${Math.abs((d * 100) / abrio).toFixed(1)}%)` : '';
      const que = { hoy: 'hoy', semana: 'en 7 días', mes: 'en 30 días', trimestre: 'en 3 meses', anio: 'en 1 año' }[r];
      const desde = r !== 'hoy' && estado.curva.inicio > new Date(Date.parse(estado.hoy) - RANGOS[r].dias * 864e5).toISOString().slice(0, 10);
      cifraGrande.textContent = `${ultimo < 0 ? '−' : ''}${$$(Math.abs(ultimo))}`;
      delta.className = `delta ${d > 0 ? 'bien' : d < 0 ? 'mal' : ''}`;
      delta.textContent = `${d > 0 ? '▲ +' : d < 0 ? '▼ −' : '= '}${$$(Math.abs(d))}${pct} ${desde ? `desde el ${diaCorto(estado.curva.inicio)}` : que}`;
      return;
    }
    const p = pts[i];
    cifraGrande.textContent = `${p.cierra < 0 ? '−' : ''}${$$(Math.abs(p.cierra))}`;
    delta.className = 'delta';
    delta.textContent = enVelas ? `${cuando(p, i)} · abrió ${$$(p.abre)} · máx ${$$(p.alto)} · mín ${$$(p.bajo)}` : cuando(p, i);
  };

  const cruz = h('svg:g', { class: 'cruz', visibility: 'hidden' }, h('svg:line', { y1: 0, y2: piso }), h('svg:circle', { r: 5 }));
  let elegido = null;
  const senalar = (i) => {
    elegido = i;
    leer(i);
    if (i === null) return cruz.setAttribute('visibility', 'hidden');
    cruz.setAttribute('visibility', 'visible');
    cruz.firstChild.setAttribute('x1', x(i));
    cruz.firstChild.setAttribute('x2', x(i));
    cruz.lastChild.setAttribute('cx', x(i));
    return cruz.lastChild.setAttribute('cy', y(pts[i].cierra));
  };
  const alMover = (ev) => {
    const px = ev.clientX - svg.getBoundingClientRect().left;
    const i = Math.round(enVelas ? (px * pts.length) / W - 0.5 : (px * (pts.length - 1)) / W);
    senalar(Math.min(pts.length - 1, Math.max(0, i)));
  };

  const cuerpo = enVelas
    ? pts.map((v, i) => {
      const w = Math.max(2, Math.min(16, (W / pts.length) * 0.62));
      const [a, b] = [y(Math.max(v.abre, v.cierra)), y(Math.min(v.abre, v.cierra))];
      const clase = v.cierra > v.abre ? 'sube' : v.cierra < v.abre ? 'baja' : 'quieta';
      return h('svg:g', { class: `vela ${clase}` },
        h('svg:line', { x1: x(i), x2: x(i), y1: y(v.alto), y2: a }), h('svg:line', { x1: x(i), x2: x(i), y1: b, y2: y(v.bajo) }),
        h('svg:rect', { x: x(i) - w / 2, y: a, width: w, height: Math.max(1.5, b - a) }));
    })
    : [
      h('svg:path', { class: 'area', d: `M0 ${piso}${pts.map((p, i) => `L${x(i)} ${y(p.cierra)}`).join('')}V${piso}z` }),
      h('svg:path', { class: 'linea', d: `M${pts.map((p, i) => `${x(i)} ${y(p.cierra)}`).join('L')}` }),
      h('svg:circle', { class: 'punta', cx: x(pts.length - 1), cy: y(ultimo), r: 4 }),
    ];

  // Fechas al pie: primera, media y última, si son distintas.
  const pies = r === 'hoy' ? [] : [...new Set([0, Math.floor((pts.length - 1) / 2), pts.length - 1])]
    .filter((i, n, l) => n === 0 || pts[i].dia !== pts[l[n - 1]].dia);
  const yUltimo = Math.min(piso - 10, Math.max(12, y(ultimo)));
  const svg = h('svg:svg', {
    viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto, tabindex: 0, role: 'img',
    'aria-label': `Tu saldo: abrió en ${$$(abrio)} y va en ${$$(ultimo)}. Usa las flechas para recorrerlo.`,
    onpointermove: alMover, onpointerdown: alMover, onpointerleave: () => senalar(null), onpointercancel: () => senalar(null),
    onblur: () => senalar(null),
    onkeydown: (ev) => {
      const paso = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
      if (!paso) return;
      ev.preventDefault();
      senalar(Math.min(pts.length - 1, Math.max(0, (elegido ?? pts.length) + paso)));
    },
  },
  h('svg:defs', {}, h('svg:linearGradient', { id: 'brillo', x1: 0, x2: 0, y1: 0, y2: 1 },
    h('svg:stop', { offset: 0, class: 'brillo-a' }), h('svg:stop', { offset: 1, class: 'brillo-b' }))),
  e.marcas.map((v) => [
    h('svg:line', { class: 'reja', x1: 0, x2: W, y1: y(v), y2: y(v) }),
    Math.abs(y(v) - yUltimo) > 16 && y(v) > 6 && h('svg:text', { x: W + 8, y: y(v) + 4 }, deEje(v)),
  ]),
  cuerpo,
  h('svg:line', { class: 'precio', x1: 0, x2: W, y1: y(ultimo), y2: y(ultimo) }),
  h('svg:rect', { class: 'etiqueta', x: W + 2, y: yUltimo - 10, width: der - 2, height: 20 }),
  h('svg:text', { class: 'en-etiqueta', x: W + 8, y: yUltimo + 4 }, deEje(ultimo)),
  pies.map((i, n) => h('svg:text', { x: x(i), y: alto - 5, 'text-anchor': n === 0 && !enVelas ? 'start' : i === pts.length - 1 ? 'end' : 'middle' },
    r === 'anio' ? fecha(pts[i].dia, { month: 'short', year: '2-digit' }) : fecha(pts[i].dia, { day: 'numeric', month: 'short' }))),
  cruz);
  lienzo.replaceChildren(svg);
  leer(null);
}

// --- Apartados -------------------------------------------------------------------

function filaApartado(m) {
  const nota = !m.objetivo ? null
    : !m.falta ? 'Meta completa'
    : m.alMes ? `Meta: ${$$(m.objetivo)}. Aparta ${$$(m.alMes)} al mes para el ${diaCorto(m.limite)}`
    : m.limite ? `Se cumplió la fecha; faltan ${$$(m.falta)}` : `Meta: ${$$(m.objetivo)}. Faltan ${$$(m.falta)}`;
  return h('li', {}, h('button', { class: 'medida', onclick: () => verApartado(m) },
    h('b', {}, m.nombre), h('span', { class: 'num' }, $$(m.lleva)),
    m.objetivo > 0 && medidor(m.lleva, m.objetivo), nota && h('small', {}, nota)));
}

function apartados() {
  const total = apartadoTotal();
  return hoja('Apartados', ['Apartar', () => anotar('ahorro')],
    estado.metas.length
      ? [h('p', { class: 'cantidad' }, $$(total)), h('p', { class: 'nota' }, 'Ya no cuentan en tu disponible.'),
        h('ul', { class: 'filas' }, [...estado.metas].sort((a, b) => b.lleva - a.lleva).map(filaApartado))]
      : vacio('Separa dinero que no quieres contar. Dile a Alexa: "quita 500 y ponlo en el apartado coche".'));
}

function verApartado(m) {
  const mover = (titulo, boton, signo) => () => abrirForma(titulo, {
    boton, campos: [{ n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' }],
    enviar: (v) => ({ orden: 'ahorro', meta: m.nombre, centavos: signo * v.centavos }),
  }, signo > 0 ? `Sale de tu disponible: ${$$(estado.saldo)}.` : `Vuelve a tu disponible. Aquí hay ${$$(m.lleva)}.`);
  abrirDialogo(h('h2', {}, `Apartado: ${m.nombre}`), h('p', { class: 'cantidad' }, $$(m.lleva)),
    h('div', { class: 'lista-ajustes', style: { marginTop: '1rem' } },
      h('button', { class: 'principal', onclick: mover(`Meter a ${m.nombre}`, 'Meter', 1) }, 'Meter dinero'),
      m.lleva > 0 && h('button', { onclick: () => anotar('gasto', m.nombre) }, 'Gastar de aquí'),
      m.lleva > 0 && h('button', { onclick: mover(`Regresar de ${m.nombre}`, 'Regresar', -1) }, 'Regresar a mi disponible'),
      h('button', { onclick: () => formaMeta(m) }, m.limite ? 'Cambiar la meta' : 'Ponerle meta y fecha'),
      h('div', { class: 'botones' }, h('button', { class: 'suave', onclick: cerrar }, 'Cerrar'))));
}

function quincena() {
  const s = estado.sueldo;
  if (!s) {
    return hoja('Tu quincena', ['Poner', formaSueldo], h('p', { class: 'nota' }, 'Dime cuánto ganas y te digo cuánto puedes gastar al día hasta tu próximo pago.'));
  }
  return hoja('Tu quincena', ['Cambiar', formaSueldo],
    s.porDia === null
      ? h('p', {}, 'Pon cuánto tienes para saber cuánto puedes gastar al día.')
      : [h('p', { class: 'cantidad' }, `${$$(s.porDia)} al día`),
        h('p', { class: 'nota' }, `Es lo que puedes gastar hasta el ${diaCorto(s.hasta)}${s.fijos ? `, ya apartados ${$$(s.fijos)} de pagos fijos` : ''}.`)],
    s.dias <= 5 && h('div', { class: 'con-boton', style: { marginTop: '.75rem' } },
      h('span', {}, `${s.dias < 0 ? 'Era' : 'Toca'} el ${diaCorto(s.siguiente)}: ${$$(s.centavos)}`),
      h('button', { class: 'principal', onclick: (e) => deUnToque(e, { orden: 'cobrar', clave: nuevaClave() }, 'Quincena anotada') }, 'Ya me cayó')));
}

const PASOS = ['Gastar menos', 'Emergencias', 'Metas', 'Retiro'];
function textoPaso(p) {
  if (p.falta === 'ingresos') return 'Anota lo que te entra este mes para saber en qué paso vas.';
  if (p.falta === 'costo') return `Gastas el ${p.pct}% de lo que te entra. Falta saber cuánto te cuesta vivir un mes.`;
  const bien = `Gastas el ${p.pct}% de lo que te entra.`;
  return {
    1: () => `${p.completo ? 'El mes pasado' : 'En lo que va del mes'} se fue el ${p.pct}% de lo que entró; la meta es máximo ${p.tope}%. Hay que bajar ${$$(p.bajar)}. Lo que más pesa: ${p.mayor.categoria}, ${$$(p.mayor.total)}.`,
    2: () => `${bien} Ahora junta tu fondo de emergencia: llevas ${$$(p.fondo)} de ${$$(p.objetivo)}, que son ${p.meses} meses de tu vida.`,
    3: () => `${bien} Tu fondo está completo. Ponle nombre y fecha a tus planes.`,
    4: () => `${bien} Ya tienes fondo y metas. Empieza tu retiro con ${$$(p.alMes)} al mes, el ${p.minimo}% de lo que ganas.`,
    5: () => `${bien} Ya vas en los cuatro pasos. Mantenlo cada mes.`,
  }[p.paso]();
}

function cuatroPasos() {
  const p = estado.paso;
  return hoja('Tu plan de 4 pasos', null,
    h('ol', { class: 'pasos' }, PASOS.map((t, i) =>
      h('li', { class: i + 1 < p.paso ? 'hecho' : i + 1 === p.paso ? 'actual' : null, 'aria-current': i + 1 === p.paso ? 'step' : null }, t))),
    h('p', {}, textoPaso(p)),
    p.falta === 'costo' && h('button', { onclick: formaCosto, style: { marginTop: '.75rem' } }, 'Poner mi costo de vida'));
}

function describir(m) {
  if (m.tipo === 'ajuste') return 'Ajuste de saldo';
  if (m.tipo === 'ahorro') return m.centavos < 0 ? `Del apartado ${m.concepto}` : `Al apartado ${m.concepto}`;
  if (m.tipo === 'prestamo') return m.centavos < 0 ? `${m.concepto} te dio` : `Le diste a ${m.concepto}`;
  if (m.tipo === 'deuda') return m.centavos < 0 ? `Le debes a ${m.concepto}` : `${m.concepto} te debe`;
  return m.concepto;
}
/** Lo que le hizo al saldo; las deudas sin dinero de por medio no llevan signo. */
function cifra(m) {
  const sale = ['gasto', 'ahorro', 'prestamo'].includes(m.tipo) ? -m.centavos : m.centavos;
  if (m.tipo === 'deuda') return h('span', { class: 'num' }, $$(Math.abs(m.centavos)));
  return h('span', { class: `num${sale > 0 ? ' bien' : ''}` }, `${sale > 0 ? '+' : '−'}${$$(Math.abs(m.centavos))}`);
}
const fila = (m) => h('li', {}, h('button', { class: 'fila', onclick: () => editar(m) },
  h('b', {}, describir(m)), cifra(m), m.tipo === 'gasto' && h('small', {}, m.pago?.startsWith('apartado') ? `${m.categoria} · de un apartado` : m.categoria)));

function porSubir() {
  if (!cola.length) return null;
  return hoja('Por subir', null,
    h('p', { class: 'nota' }, 'Lo anotaste sin señal. Se sube solo al volver la conexión.'),
    h('ul', { class: 'filas' }, cola.map((o) => h('li', {}, h('div', { class: 'fila' }, h('b', {}, o.concepto), cifra(o))))));
}

const venceEn = (n) =>
  n < -1 ? `Venció hace ${-n} días` : n === -1 ? 'Venció ayer' : n === 0 ? 'Vence hoy' : n === 1 ? 'Vence mañana' : `En ${n} días`;

async function deUnToque(ev, orden, hecho) {
  const b = ev.currentTarget;
  b.disabled = true;
  try {
    await mandar(orden);
    avisar(hecho);
  } catch (e) {
    b.disabled = false;
    avisar(e.message);
  }
}

function filaPago(p) {
  return h('li', { class: 'con-boton' },
    h('button', { class: 'fila', onclick: () => formaPago(p) },
      h('b', {}, p.nombre), h('span', { class: 'num' }, $$(p.centavos)),
      h('small', { class: p.dias < 0 ? 'vencido' : null }, `${venceEn(p.dias)} · ${diaCorto(p.vence)}`)),
    p.dias <= 15 && h('button', {
      onclick: (e) => deUnToque(e, { orden: 'pagar', nombre: p.nombre, clave: nuevaClave() }, `${p.nombre}: pagado y anotado como gasto`),
    }, 'Ya pagué'));
}

let filtro = null;

/** Dos columnas en pantalla grande; en el teléfono, una sola en el orden `orden`. */
const columnas = (grande, chica) => [
  h('div', { class: 'col' }, grande.map(([orden, x]) => x && (x.style.order = orden, x))),
  h('div', { class: 'col' }, chica.map(([orden, x]) => x && (x.style.order = orden, x))),
];

const PANTALLAS = {
  inicio: ['Inicio', () => {
    const pronto = estado.pagos.filter((p) => p.dias <= 7);
    const hayGastos = estado.porCategoria.length > 0;
    return columnas([
      [1, saldo()],
      [5, hoja('Mapa de gastos', null, hayGastos
        ? [mapa(), h('div', { class: 'leyenda' }, h('span', { class: 'l-menos' }, 'Menos que el mes pasado'), h('span', { class: 'l-mas' }, 'Más')), barrasCategoria()]
        : vacio('Aún no hay gastos este mes. Toca Anotar, o dile a Alexa: gasté 200 en gasolina.'))],
      [6, hoja('Últimos 6 meses', null, estado.meses.some((m) => m.entro || m.gasto) ? columnasMeses() : vacio('Aquí verás lo que entra contra lo que gastas.'))],
    ], [
      [0, porSubir()],
      [2, apartados()],
      [3, pronto.length > 0 && hoja('Pagos cercanos', null, h('ul', { class: 'filas' }, pronto.map(filaPago)))],
      [4, quincena()],
      [7, cuatroPasos()],
      [8, hoja('Consejo de hoy', null, h('p', {}, estado.consejo))],
    ]);
  }],
  historial: ['Historial', () => {
    const lista = estado.movimientos.filter((m) => !filtro || (m.tipo === 'gasto' && m.categoria === filtro));
    const nombre = (d) => ({ 0: 'Hoy', 1: 'Ayer' })[diasEntre(d, estado.hoy)] ?? fecha(d, { weekday: 'long', day: 'numeric', month: 'long' });
    return [h('div', { class: 'col ancha' }, porSubir(),
      hoja(filtro ? `Gastos de ${filtro}` : 'Movimientos', filtro ? ['Ver todo', () => { filtro = null; pintar(); }] : ['Pasar a Excel', exportar],
        !lista.length && vacio('No hay nada anotado en este mes.'),
        agrupar(lista).map(([d, ms]) => [h('p', { class: 'dia' }, nombre(d)), h('ul', { class: 'filas' }, ms.map(fila))])))];
  }],
  plan: ['Plan', () => columnas([
    [1, apartados()],
    [2, hoja('Límites por categoría', ['Nuevo', () => formaLimite()],
      !estado.limites.length && vacio('Pon un máximo al mes, por ejemplo para comida. Alexa te avisa cuánto te queda.'),
      h('ul', { class: 'filas' }, estado.limites.map((l) => {
        const pasado = l.gastado > l.centavos;
        return h('li', {}, h('button', { class: 'medida', onclick: () => formaLimite(l) },
          h('b', {}, l.categoria), h('span', { class: 'num' }, `${$$(l.gastado)} de ${$$(l.centavos)}`),
          medidor(l.gastado, l.centavos, pasado),
          h('small', { class: pasado ? 'vencido' : null }, pasado ? `⚠ Te pasaste ${$$(l.gastado - l.centavos)}` : `Te quedan ${$$(l.centavos - l.gastado)}`)));
      })))],
  ], [
    [3, cuatroPasos()],
    [4, hoja('Libertad financiera', ['Costo de vida', formaCosto],
      estado.costo
        ? [h('p', { class: 'cantidad' }, sinCentavos.format(Math.round(estado.libertad / 1e5) * 1000)),
          h('p', {}, `Es lo que necesitarías juntar para vivir de tus inversiones con ${$$(estado.costo)} al mes.`)]
        : vacio('Pon cuánto te cuesta vivir un mes para hacer la cuenta.'),
      h('p', { class: 'nota', style: { marginTop: '.5rem' } }, 'Es 29 veces tu costo anual, la regla del libro. Es una guía, no una garantía.'))],
  ])],
  pagos: ['Pagos', () => {
    const mio = estado.deudas.filter((d) => d.centavos > 0);
    const ajeno = estado.deudas.filter((d) => d.centavos < 0);
    const suma = (l) => $$(Math.abs(l.reduce((t, d) => t + d.centavos, 0)));
    const lista = (l) => h('ul', { class: 'filas' }, l.map((d) => h('li', {}, h('div', { class: 'fila' }, h('b', {}, d.persona), h('span', { class: 'num' }, $$(Math.abs(d.centavos)))))));
    return columnas([
      [2, hoja('Pagos fijos', ['Nuevo', () => formaPago()],
        !estado.pagos.length && vacio('Agrega renta, luz o suscripciones. La app te avisa antes de que venzan.'),
        h('ul', { class: 'filas' }, estado.pagos.map(filaPago)))],
    ], [
      [1, quincena()],
      [3, hoja('Deudas y préstamos', ['Anotar', () => anotar('prestamo')],
        !estado.deudas.length && vacio('Nadie te debe y no le debes a nadie.'),
        mio.length > 0 && [h('p', { class: 'dia' }, `Te deben ${suma(mio)}`), lista(mio)],
        ajeno.length > 0 && [h('p', { class: 'dia' }, `Debes ${suma(ajeno)}`), lista(ajeno)])],
    ]);
  }],
};

/** Cinta de cotizaciones: lo mismo que está abajo, solo ambiente; por eso no se lee en voz alta. */
let cintaPrevia = '';
function pintarCinta() {
  const piezas = [
    estado.conSaldo && ['Disponible', $$(estado.saldo), ''],
    ['Entró', $$(estado.entro), ''],
    ['Gastaste', $$(estado.gasto), ''],
    ...estado.porCategoria.map((c) => {
      const p = cambio(c.total, antesDe(c.categoria));
      return [c.categoria, $$(c.total), conSigno(p), p > 0 ? 'mal' : p < 0 ? 'bien' : ''];
    }),
    ...estado.metas.filter((m) => m.lleva).map((m) => [m.nombre, $$(m.lleva), 'apartado']),
    estado.sueldo?.porDia && ['Al día', $$(estado.sueldo.porDia), ''],
  ].filter(Boolean);
  const texto = JSON.stringify(piezas);
  if (texto === cintaPrevia) return; // no reinicia el movimiento sin motivo
  cintaPrevia = texto;
  const tira = () => h('div', { class: 'tira' }, piezas.map(([n, v, x, c]) => h('span', {}, h('b', {}, n), ` ${v} `, x && h('i', { class: c }, x))));
  const banda = h('div', { class: 'corre' }, tira());
  $('cinta').hidden = false;
  $('cinta').replaceChildren(banda);
  // Copias de sobra para llenar cualquier ancho; al correr una completa, vuelve a empezar sin salto.
  const ancho = banda.firstChild.offsetWidth;
  const copias = Math.ceil(Math.max(screen.width, innerWidth) / ancho);
  for (let i = 0; i < copias; i++) banda.append(tira());
  banda.style.setProperty('--tira', `${-ancho}px`);
  banda.style.animationDuration = `${ancho / 40}s`;
}

const agrupar = (lista) => {
  const m = new Map();
  for (const x of lista) m.set(x.dia, [...(m.get(x.dia) ?? []), x]);
  return [...m];
};

function irA(p) {
  pestana = p;
  pintar();
  scrollTo(0, 0);
}

function pintarConexion() {
  $('conexion').textContent = enLinea ? 'En vivo' : cola.length ? `Sin señal · ${cola.length} por subir` : 'Sin señal';
  $('conexion').classList.toggle('viva', enLinea);
}

let saldoPrevio = null;
function pintar() {
  if (!estado || !clave) return;
  const actual = estado.hoy.slice(0, 7);
  $('mes-nombre').textContent = nombreMes(estado.mes);
  $('mes-despues').disabled = estado.mes >= actual;
  pintarConexion();
  pintarCinta();
  $('contenido').style.opacity = '';
  $('contenido').replaceChildren(...PANTALLAS[pestana][1]().flat(9).filter(Boolean));
  dibujar();
  for (const b of document.querySelectorAll('.pestanas [data-ir]')) {
    if (b.dataset.ir === pestana) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  // La cifra parpadea al cambiar, como un precio.
  const grande = $('contenido').querySelector('.grande');
  if (grande && saldoPrevio !== null && estado.saldo !== saldoPrevio) grande.classList.add(estado.saldo > saldoPrevio ? 'subio' : 'bajo');
  saldoPrevio = estado.saldo;
}

/** Achica una cifra hasta que quepa en su renglón: un número partido se lee mal. */
function caber(e) {
  e.style.fontSize = '';
  const cabe = e.clientWidth / e.scrollWidth;
  if (cabe < 1) e.style.fontSize = `${(parseFloat(getComputedStyle(e).fontSize) * cabe * 0.98).toFixed(1)}px`;
}

/** Las gráficas se dibujan al ancho real, para que el texto no se estire. */
let anchoPrevio = 0;
function dibujar() {
  anchoPrevio = $('contenido').clientWidth;
  for (const l of document.querySelectorAll('.lienzo')) if (l.clientWidth) l.dibujar(l.clientWidth);
  for (const e of document.querySelectorAll('.grande, .cantidad, .datos dd')) caber(e);
}
new ResizeObserver(() => $('contenido').clientWidth !== anchoPrevio && estado && dibujar()).observe($('contenido'));

// --- Ajustes ----------------------------------------------------------------------------

async function exportar() {
  try {
    const filas = await pedir('todo');
    // Un texto que empieza así se ejecutaría como fórmula en Excel.
    const celda = (v) => `"${String(v).replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;
    const csv = `\ufeff${[['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Cantidad'].map(celda).join(','),
      ...filas.map((m) => [celda(m.dia), celda(m.tipo), celda(m.concepto), celda(m.categoria), (m.centavos / 100).toFixed(2)].join(','))].join('\r\n')}`;
    const nombre = `mi-dinero-${estado.hoy}.csv`;
    if (window.Android) return window.Android.guardar(nombre, csv);
    const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: nombre });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  } catch (e) {
    avisar(e.message);
  }
}

const enlacePropio = () => `${location.origin}/#${clave}`;

async function mostrarQR() {
  const { default: qrcode } = await import('./qrcode.mjs');
  const qr = qrcode(0, 'M');
  qr.addData(enlacePropio());
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  abrirDialogo(
    h('h2', {}, 'Conectar otro aparato'),
    h('p', {}, 'Escanéalo con la cámara del otro teléfono y abre el enlace.'),
    h('div', { class: 'qr' }, h('svg:svg', { viewBox: `0 0 ${n} ${n}`, role: 'img', 'aria-label': 'Código QR' }, h('svg:path', { d, fill: '#000' }))),
    h('p', { class: 'nota' }, 'Es la llave de tus finanzas: no le tomes captura ni se lo mandes a nadie.'),
    h('div', { class: 'botones' },
      h('button', { onclick: () => navigator.clipboard.writeText(enlacePropio()).then(() => avisar('Enlace copiado'), () => avisar('No se pudo copiar')) }, 'Copiar enlace'),
      h('button', { class: 'principal', onclick: cerrar }, 'Listo')),
  );
}

const enAndroid = /Android/.test(navigator.userAgent) && !window.Android;
const pasarALaApp = () => (location.href = `midinero://vincular?enlace=${encodeURIComponent(enlacePropio())}`);

function ajustes() {
  abrirDialogo(h('h2', {}, 'Ajustes'), h('div', { class: 'lista-ajustes' },
    enAndroid && h('button', { class: 'principal', onclick: pasarALaApp }, 'Pasar esta conexión a la app'),
    h('button', { onclick: formaSaldo }, 'Corregir mi saldo'),
    h('button', { onclick: formaSueldo }, 'Mi quincena'),
    h('button', { onclick: formaCosto }, 'Mi costo de vida al mes'),
    h('button', { onclick: () => { cerrar(); exportar(); } }, 'Pasar todo a Excel'),
    h('button', { onclick: mostrarQR }, 'Conectar otro aparato'),
    h('button', { class: 'peligro', style: { paddingLeft: '1rem' }, onclick: () => {
      if (cola.length && !confirm(`Hay ${cola.length} sin subir y se perderán. ¿Desconectar?`)) return;
      cola = [];
      localStorage.removeItem('cola');
      desconectar('Desconectaste este aparato. Lo anotado sigue en tu libreta.');
      window.Android?.olvidar();
    } }, 'Desconectar este aparato'),
    h('div', { class: 'botones' }, h('button', { class: 'suave', onclick: cerrar }, 'Cerrar'))));
}

// --- Arranque -------------------------------------------------------------------------------

$('mes-antes').onclick = () => { mes = moverMes(mes ?? estado.mes, -1); cargar(); };
$('mes-despues').onclick = () => {
  const m = moverMes(mes ?? estado.mes, 1);
  mes = m >= estado.hoy.slice(0, 7) ? null : m;
  cargar();
};
$('ajustes').onclick = () => estado && ajustes();
$('anotar').onclick = () => estado && anotar();
for (const b of document.querySelectorAll('.pestanas [data-ir]')) {
  b.onclick = () => {
    if (!estado) return;
    filtro = null;
    irA(b.dataset.ir);
  };
}
$('dialogo').addEventListener('click', (e) => e.target === $('dialogo') && cerrar()); // tocar afuera
$('conectar-forma').onsubmit = (e) => {
  e.preventDefault();
  const [, pegada] = /#([\w-]+)\s*$/.exec($('conectar-enlace').value) ?? [];
  if (!CLAVE.test(pegada ?? '')) return ($('conectar-motivo').textContent = 'A ese enlace le falta la clave. Cópialo completo.');
  $('conectar-enlace').value = '';
  return conectar(pegada);
};
addEventListener('online', () => { espera = 1000; escuchar(); sincronizar(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !clave) return;
  espera = 1000;
  escuchar();
  sincronizar();
});
addEventListener('scroll', sinPista, { passive: true });

function arrancar() {
  const enlace = location.hash.slice(1);
  if (enlace) history.replaceState(null, '', location.pathname); // que la clave no quede a la vista ni en el historial
  if (CLAVE.test(enlace)) {
    conectar(enlace);
    if (enAndroid) {
      abrirDialogo(h('h2', {}, 'Conectado'), h('p', {}, '¿Ya instalaste la app en este teléfono?'),
        h('div', { class: 'botones' }, h('button', { onclick: cerrar }, 'Seguir aquí'), h('button', { class: 'principal', onclick: pasarALaApp }, 'Abrir en la app')));
    }
  }
  else if (clave) conectar(clave);
  else $('conectar').hidden = false;
}
addEventListener('hashchange', arrancar);
arrancar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
