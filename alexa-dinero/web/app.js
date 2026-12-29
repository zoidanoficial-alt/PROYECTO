// Página y app de "mi dinero". Lee y escribe la misma libreta que Alexa.
const $ = (id) => document.getElementById(id);
const CLAVE = /^[A-Za-z0-9_-]{32,64}$/;
const memoria = {
  leer: (k) => JSON.parse(localStorage.getItem(k) ?? 'null'),
  poner: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

let clave = memoria.leer('clave');
let estado = memoria.leer('estado');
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
    if (orden.orden !== 'anotar') throw new Error('Sin conexión. Inténtalo cuando vuelva la señal.');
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
  gasto: ['Gasto', () => ({
    campos: [
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'concepto', rotulo: 'En qué', tipo: 'texto', ejemplo: 'gasolina, tacos, renta…', sugiere: conceptosUsados('gasto') },
      { n: 'categoria', rotulo: 'Categoría', tipo: 'elige', opcional: true, opciones: [['', 'Automática'], ...opcionesCategoria()] },
      { n: 'dia', rotulo: 'Fecha', tipo: 'fecha', valor: hoyLocal() },
    ],
    enviar: ({ categoria, ...v }) => ({ orden: 'anotar', tipo: 'gasto', ...v, ...(categoria && { categoria }) }),
  })],
  ingreso: ['Ingreso', () => ({
    campos: [
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'concepto', rotulo: 'De qué', tipo: 'texto', ejemplo: 'quincena, una venta…', sugiere: conceptosUsados('ingreso') },
      { n: 'dia', rotulo: 'Fecha', tipo: 'fecha', valor: hoyLocal() },
    ],
    enviar: (v) => ({ orden: 'anotar', tipo: 'ingreso', ...v }),
  })],
  ahorro: ['Ahorro', () => ({
    campos: [
      { n: 'signo', rotulo: 'Qué haces', tipo: 'elige', opciones: [['1', 'Aparto dinero'], ['-1', 'Saco dinero']] },
      { n: 'centavos', rotulo: 'Cantidad', tipo: 'dinero' },
      { n: 'meta', rotulo: 'Para qué', tipo: 'texto', sugiere: [...new Set(['fondo de emergencia', ...estado.metas.map((m) => m.nombre), 'retiro'])], valor: 'fondo de emergencia' },
    ],
    enviar: ({ signo, centavos: c, meta }) => ({ orden: 'ahorro', centavos: c * signo, meta }),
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

function anotar(tipo = 'gasto') {
  abrirDialogo(
    h('h2', {}, 'Anotar'),
    h('div', { class: 'tipos', role: 'group', 'aria-label': 'Tipo' },
      Object.entries(TIPOS).map(([t, [texto]]) =>
        h('button', { type: 'button', 'aria-pressed': String(t === tipo), onclick: () => anotar(t) }, texto))),
    forma(TIPOS[tipo][1]()),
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

/** Barras de mayor a menor: un solo color, la cifra al final. Tocar una muestra sus gastos. */
function barrasCategoria() {
  const lista = estado.porCategoria;
  const max = lista[0].total;
  return h('ul', { class: 'barras' }, lista.map((c) => {
    const parte = `${Math.round((c.total * 100) / estado.gasto)}% de tus gastos`;
    return h('li', {}, h('button', {
      'aria-label': `${c.categoria}: ${$$(c.total)}, ${parte}. Ver movimientos`,
      onclick: () => { sinPista(); filtro = c.categoria; irA('movimientos'); },
      ...alSenalar((e) => pista(e, c.categoria, [$$(c.total), parte])),
    }, h('span', {}, c.categoria),
    h('div', { class: 'riel' }, h('i', { style: { width: `calc((100% - 6rem) * ${c.total / max})` } }), $$(c.total))));
  }));
}

/** Entró contra gastó, seis meses. */
function columnasMeses() {
  const An = 340, Al = 170, izq = 38, piso = 146, techo = 10;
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

/** 1, 2 o 5 por una potencia de diez. */
function escalon(v) {
  const base = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return [1, 2, 5, 10].find((k) => k * base >= v) * base;
}

const medidor = (parte, total, pasado) =>
  h('span', { class: `medidor${pasado ? ' pasado' : ''}` }, h('i', { style: { width: `${Math.min(100, total ? (parte * 100) / total : 0)}%` } }));

// --- Pantallas -----------------------------------------------------------------------

const hoja = (titulo, boton, ...hijos) =>
  h('section', { class: 'hoja' },
    boton ? h('div', { class: 'titulo' }, h('h2', {}, titulo), h('button', { onclick: boton[1] }, boton[0])) : h('h2', {}, titulo), ...hijos);
const vacio = (t) => h('p', { class: 'vacio' }, t);

function saldo() {
  const aparte = estado.metas.reduce((t, m) => t + m.lleva, 0);
  const actual = estado.mes === estado.hoy.slice(0, 7);
  return h('section', { class: 'hoja saldo ancha' },
    h('p', { class: 'rotulo' }, !estado.conSaldo ? 'Para empezar' : estado.saldo < 0 ? 'Vas abajo por' : 'Tienes disponible'),
    h('p', { class: 'grande' }, estado.conSaldo ? $$(Math.abs(estado.saldo)) : '¿Cuánto tienes?'),
    estado.conSaldo
      ? aparte > 0 && h('p', { class: 'rotulo' }, `y ${$$(aparte)} apartados`)
      : h('button', { onclick: formaSaldo }, 'Poner con cuánto empiezo'),
    h('dl', {}, [
      ['Entró', estado.entro],
      ['Gastaste', estado.gasto],
      [actual ? 'Te queda' : 'Quedó', estado.entro - estado.gasto],
    ].map(([t, v]) => h('div', {}, h('dt', {}, t), h('dd', {}, $$(v))))));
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
  return h('section', { class: 'hoja' }, h('h2', {}, 'Tu plan de 4 pasos'),
    h('ol', { class: 'pasos' }, PASOS.map((t, i) =>
      h('li', { class: i + 1 < p.paso ? 'hecho' : i + 1 === p.paso ? 'actual' : null, 'aria-current': i + 1 === p.paso ? 'step' : null }, t))),
    h('p', {}, textoPaso(p)),
    p.falta === 'costo' && h('button', { onclick: formaCosto, style: { marginTop: '.75rem' } }, 'Poner mi costo de vida'));
}

function describir(m) {
  if (m.tipo === 'ajuste') return 'Ajuste de saldo';
  if (m.tipo === 'ahorro') return m.centavos < 0 ? `Sacado de ${m.concepto}` : `Apartado para ${m.concepto}`;
  if (m.tipo === 'prestamo') return m.centavos < 0 ? `${m.concepto} te dio` : `Le diste a ${m.concepto}`;
  if (m.tipo === 'deuda') return m.centavos < 0 ? `Le debes a ${m.concepto}` : `${m.concepto} te debe`;
  return m.concepto;
}
/** Lo que le hizo al saldo; las deudas sin dinero de por medio no llevan signo. */
function cifra(m) {
  const sale = ['gasto', 'ahorro', 'prestamo'].includes(m.tipo) ? -m.centavos : m.centavos;
  if (m.tipo === 'deuda') return h('span', { class: 'cifra' }, $$(Math.abs(m.centavos)));
  return h('span', { class: `cifra${sale > 0 ? ' entra' : ''}` }, `${sale > 0 ? '+' : '−'}${$$(Math.abs(m.centavos))}`);
}
const fila = (m) => h('li', {}, h('button', { class: 'fila', onclick: () => editar(m) },
  h('b', {}, describir(m)), cifra(m), m.tipo === 'gasto' && h('small', {}, m.categoria)));

function porSubir() {
  if (!cola.length) return null;
  return h('section', { class: 'hoja ancha' }, h('h2', {}, 'Por subir'),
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
      h('b', {}, p.nombre), h('span', { class: 'cifra' }, $$(p.centavos)),
      h('small', { class: p.dias < 0 ? 'vencido' : null }, `${venceEn(p.dias)} · ${diaCorto(p.vence)}`)),
    p.dias <= 15 && h('button', {
      onclick: (e) => deUnToque(e, { orden: 'pagar', nombre: p.nombre, clave: nuevaClave() }, `${p.nombre}: pagado y anotado como gasto`),
    }, 'Ya pagué'));
}

let filtro = null;

const PANTALLAS = {
  inicio: ['Inicio', () => {
    const pronto = estado.pagos.filter((p) => p.dias <= 7);
    return [
      saldo(),
      porSubir(),
      pronto.length > 0 && hoja('Pagos cercanos', null, h('ul', { class: 'filas' }, pronto.map(filaPago))),
      quincena(),
      cuatroPasos(),
      hoja('En qué se va', null, estado.porCategoria.length ? barrasCategoria() : vacio('Aún no hay gastos este mes. Toca + Anotar, o dile a Alexa: gasté 200 en gasolina.')),
      hoja('Últimos 6 meses', null, estado.meses.some((m) => m.entro || m.gasto) ? columnasMeses() : vacio('Aquí verás lo que entra contra lo que gastas.')),
      h('section', { class: 'hoja ancha' }, h('h2', {}, 'Consejo de hoy'), h('p', { style: { marginTop: '.5rem' } }, estado.consejo)),
    ];
  }],
  movimientos: ['Movimientos', () => {
    const lista = estado.movimientos.filter((m) => !filtro || (m.tipo === 'gasto' && m.categoria === filtro));
    const dias = Map.groupBy ? [...Map.groupBy(lista, (m) => m.dia)] : agrupar(lista);
    const nombre = (d) => ({ 0: 'Hoy', 1: 'Ayer' })[diasEntre(d, estado.hoy)] ?? fecha(d, { weekday: 'long', day: 'numeric', month: 'long' });
    return [
      porSubir(),
      h('section', { class: 'hoja ancha' },
        h('div', { class: 'titulo' }, h('h2', {}, filtro ? `Gastos de ${filtro}` : 'Movimientos'),
          filtro ? h('button', { onclick: () => { filtro = null; pintar(); } }, 'Ver todo') : h('button', { onclick: exportar }, 'Pasar a Excel')),
        !lista.length && vacio('No hay nada anotado en este mes.'),
        dias.map(([d, ms]) => [h('p', { class: 'dia' }, nombre(d)), h('ul', { class: 'filas' }, ms.map(fila))])),
    ];
  }],
  plan: ['Plan', () => [
    cuatroPasos(),
    hoja('Metas y ahorros', ['Nueva', () => formaMeta()],
      !estado.metas.length && vacio('Ponle nombre, cantidad y fecha a lo que quieres. Te digo cuánto apartar al mes.'),
      h('ul', { class: 'filas' }, estado.metas.map((m) => h('li', {}, h('button', { class: 'medida', onclick: () => formaMeta(m) },
        h('b', {}, m.nombre), h('span', { class: 'cifra' }, m.objetivo ? `${$$(m.lleva)} de ${$$(m.objetivo)}` : $$(m.lleva)),
        m.objetivo > 0 && medidor(m.lleva, m.objetivo),
        h('small', {}, !m.objetivo ? 'Toca para ponerle meta y fecha'
          : !m.falta ? 'Meta completa'
          : m.alMes ? `Aparta ${$$(m.alMes)} al mes para el ${diaCorto(m.limite)}`
          : m.limite ? `Se cumplió la fecha; faltan ${$$(m.falta)}` : `Faltan ${$$(m.falta)}`)))))),
    hoja('Límites por categoría', ['Nuevo', () => formaLimite()],
      !estado.limites.length && vacio('Pon un máximo al mes, por ejemplo para comida. Alexa te avisa cuánto te queda.'),
      h('ul', { class: 'filas' }, estado.limites.map((l) => {
        const pasado = l.gastado > l.centavos;
        return h('li', {}, h('button', { class: 'medida', onclick: () => formaLimite(l) },
          h('b', {}, l.categoria), h('span', { class: 'cifra' }, `${$$(l.gastado)} de ${$$(l.centavos)}`),
          medidor(l.gastado, l.centavos, pasado),
          h('small', { class: pasado ? 'vencido' : null }, pasado ? `⚠ Te pasaste ${$$(l.gastado - l.centavos)}` : `Te quedan ${$$(l.centavos - l.gastado)}`)));
      }))),
    hoja('Libertad financiera', ['Costo de vida', formaCosto],
      estado.costo
        ? h('p', {}, 'Vivir te cuesta ', h('b', {}, $$(estado.costo)), ' al mes. Para vivir solo de tus inversiones necesitarías juntar unos ', h('b', {}, sinCentavos.format(Math.round(estado.libertad / 1e5) * 1000)), '.')
        : vacio('Pon cuánto te cuesta vivir un mes para hacer la cuenta.'),
      h('p', { class: 'nota', style: { marginTop: '.5rem' } }, 'Es 29 veces tu costo anual, la regla del libro. Es una guía, no una garantía.')),
  ]],
  pagos: ['Pagos', () => {
    const mio = estado.deudas.filter((d) => d.centavos > 0);
    const ajeno = estado.deudas.filter((d) => d.centavos < 0);
    const suma = (l) => $$(Math.abs(l.reduce((t, d) => t + d.centavos, 0)));
    const lista = (l) => h('ul', { class: 'filas' }, l.map((d) => h('li', {}, h('div', { class: 'fila' }, h('b', {}, d.persona), h('span', { class: 'cifra' }, $$(Math.abs(d.centavos)))))));
    return [
      hoja('Pagos fijos', ['Nuevo', () => formaPago()],
        !estado.pagos.length && vacio('Agrega renta, luz o suscripciones. La app te avisa antes de que venzan.'),
        h('ul', { class: 'filas' }, estado.pagos.map(filaPago))),
      hoja('Deudas y préstamos', ['Anotar', () => anotar('prestamo')],
        !estado.deudas.length && vacio('Nadie te debe y no le debes a nadie.'),
        mio.length > 0 && [h('p', { class: 'dia' }, `Te deben ${suma(mio)}`), lista(mio)],
        ajeno.length > 0 && [h('p', { class: 'dia' }, `Debes ${suma(ajeno)}`), lista(ajeno)]),
    ];
  }],
};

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
  $('conexion').textContent = enLinea ? '' : cola.length ? `Sin señal · ${cola.length} por subir` : 'Sin señal';
}

function pintar() {
  if (!estado || !clave) return;
  const actual = estado.hoy.slice(0, 7);
  $('mes-nombre').textContent = nombreMes(estado.mes);
  $('mes-despues').disabled = estado.mes >= actual;
  pintarConexion();
  $('contenido').style.opacity = '';
  $('contenido').replaceChildren(...PANTALLAS[pestana][1]().flat(9).filter(Boolean));
  document.querySelector('.pestanas').replaceChildren(...Object.entries(PANTALLAS).map(([k, [t]]) =>
    h('button', { 'aria-current': k === pestana ? 'page' : null, onclick: () => { filtro = null; irA(k); } }, t)));
}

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
