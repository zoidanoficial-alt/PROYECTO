// Genera modelo/es-MX.json (lo que se pega en la consola de Alexa).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORIAS, DIAS, INGRESOS, OTROS, PERIODOS } from './categorias.js';

const NUM = 'AMAZON.NUMBER';
const slots = (o) => Object.entries(o).map(([name, type]) => ({ name, type }));
const valor = (value, synonyms = []) => ({ name: { value, ...(synonyms.length && { synonyms }) } });
const cruzar = (inicios, finales) => inicios.flatMap((a) => finales.map((b) => `${a} ${b}`));

const MONTO = ['{monto}', '{monto} pesos'];
const CON_CENTAVOS = ['{monto} con {centavos}', '{monto} pesos con {centavos} centavos'];
const PREGUNTA_MONTO = ['{monto}', '{monto} pesos', 'fueron {monto}', 'fueron {monto} pesos', ...CON_CENTAVOS];

const intents = [
  {
    name: 'GastoIntent',
    slots: slots({ monto: NUM, centavos: NUM, concepto: 'CONCEPTO', dia: 'DIA' }),
    samples: [
      'gasté', 'anota un gasto', 'agrega un gasto', 'registra un gasto', 'nuevo gasto', 'un gasto',
      'gasté en {concepto}', 'compré {concepto}', 'pagué {concepto}', 'pagué {concepto} {dia}',
      ...cruzar(['gasté', 'pagué', 'me gasté'], MONTO),
      ...cruzar(['gasté', 'me gasté', 'anota', 'agrega', 'registra', 'anota un gasto de', 'que gasté'],
        cruzar(MONTO, ['en {concepto}'])),
      ...cruzar(['pagué'], cruzar(MONTO, ['de {concepto}', 'en {concepto}', 'por {concepto}'])),
      ...cruzar(['anota', 'agrega un gasto de', 'anota un gasto de'], cruzar(MONTO, ['de {concepto}'])),
      ...cruzar(['gasté', 'pagué'], cruzar(MONTO, ['en {concepto} {dia}', 'de {concepto} {dia}'])),
      ...cruzar(['{dia} gasté'], cruzar(MONTO, ['en {concepto}'])),
      ...cruzar(['{dia} pagué'], cruzar(MONTO, ['de {concepto}'])),
      ...cruzar(['gasté', 'pagué'], cruzar(CON_CENTAVOS, ['en {concepto}', 'de {concepto}'])),
      ...cruzar(['compré {concepto} por', 'compré {concepto} de'], MONTO),
      '{concepto} me costó {monto}', '{concepto} me costó {monto} pesos', 'me costó {monto} pesos {concepto}',
    ],
    pide: {
      monto: ['¿Cuánto gastaste?', PREGUNTA_MONTO],
      concepto: ['¿En qué lo gastaste?', ['{concepto}', 'en {concepto}', 'de {concepto}', 'fue en {concepto}', 'para {concepto}']],
    },
  },
  {
    name: 'IngresoIntent',
    slots: slots({ monto: NUM, centavos: NUM, concepto: 'CONCEPTO_INGRESO', dia: 'DIA' }),
    samples: [
      'anota un ingreso', 'agrega un ingreso', 'nuevo ingreso', 'un ingreso', 'me pagaron', 'me depositaron',
      ...cruzar(['me pagaron', 'me depositaron', 'gané', 'recibí', 'cobré', 'me cayeron', 'me entraron', 'me dieron',
        'anota un ingreso de', 'agrega un ingreso de', 'que me pagaron'], MONTO),
      ...cruzar(['me pagaron', 'me depositaron', 'gané', 'recibí', 'cobré', 'me cayeron', 'me entraron', 'me dieron',
        'anota un ingreso de'], cruzar(MONTO, ['de {concepto}', 'por {concepto}'])),
      ...cruzar(['{dia} me pagaron', '{dia} gané', '{dia} recibí'], cruzar(MONTO, ['de {concepto}'])),
      ...cruzar(['me pagaron', 'gané', 'recibí'], cruzar(CON_CENTAVOS, ['de {concepto}'])),
    ],
    pide: {
      monto: ['¿Cuánto recibiste?', PREGUNTA_MONTO],
      concepto: ['¿De qué fue?', ['{concepto}', 'de {concepto}', 'por {concepto}', 'fue de {concepto}', 'fue por {concepto}']],
    },
  },
  {
    name: 'SaldoIntent',
    slots: [],
    samples: [
      'cuánto dinero tengo', 'cuánto tengo', 'cuánto me queda', 'cuánto dinero me queda', 'cuál es mi saldo',
      'mi saldo', 'saldo', 'cuánto traigo', 'dime mi saldo', 'cuánto dinero hay',
    ],
  },
  {
    name: 'FijarSaldoIntent',
    slots: slots({ monto: NUM, centavos: NUM }),
    samples: [
      'ajusta mi saldo', 'cambia mi saldo', 'corrige mi saldo',
      ...cruzar(['tengo', 'ahorita tengo', 'empiezo con', 'mi saldo es', 'mi saldo es de', 'ajusta mi saldo a',
        'traigo', 'en total tengo', 'que tengo'], [...MONTO, ...CON_CENTAVOS]),
    ],
    pide: { monto: ['¿Cuánto dinero tienes ahorita?', [...PREGUNTA_MONTO, 'tengo {monto}', 'tengo {monto} pesos']] },
  },
  {
    name: 'CuantoGasteIntent',
    slots: slots({ concepto: 'CONCEPTO', periodo: 'PERIODO' }),
    samples: [
      ...cruzar(['cuánto gasté', 'cuánto he gastado', 'cuánto llevo gastado', 'cuánto llevo'],
        ['{periodo}', 'en {concepto}', 'en {concepto} {periodo}', '{periodo} en {concepto}']),
      'cuánto gasté', 'cuánto he gastado', 'cuánto llevo', 'cuánto llevo gastado', 'mis gastos', 'gastos de {periodo}',
      'mis gastos de {periodo}', 'cuánto se me fue en {concepto}', 'cuánto se me fue en {concepto} {periodo}',
    ],
  },
  {
    name: 'CuantoGaneIntent',
    slots: slots({ periodo: 'PERIODO' }),
    samples: [
      'cuánto gané', 'cuánto he ganado', 'cuánto me ha entrado', 'mis ingresos', 'cuánto gané {periodo}',
      'cuánto he ganado {periodo}', 'cuánto me entró {periodo}', 'cuánto me ha entrado {periodo}', 'ingresos de {periodo}',
    ],
  },
  {
    name: 'ResumenIntent',
    slots: slots({ periodo: 'PERIODO' }),
    samples: [
      'resumen', 'dame el resumen', 'mi resumen', 'resumen de {periodo}', 'dame el resumen de {periodo}',
      'el resumen de {periodo}', 'cómo voy', 'cómo voy {periodo}', 'cómo van mis finanzas', 'en qué gasto más',
      'en qué gasté más', 'en qué gasté más {periodo}', 'en qué se me va el dinero', 'en qué se me fue el dinero {periodo}',
    ],
  },
  {
    name: 'UltimosIntent',
    slots: [],
    samples: [
      'qué fue lo último', 'lo último', 'últimos movimientos', 'mis últimos movimientos', 'qué anoté',
      'qué fue lo último que anoté', 'mis últimos gastos', 'últimos gastos',
    ],
  },
  {
    name: 'BorrarIntent',
    slots: [],
    samples: [
      'borra el último', 'borra lo último', 'bórralo', 'quita el último', 'quítalo', 'elimina el último', 'elimínalo',
      'borra ese gasto', 'borra el último gasto', 'cancela el último', 'deshacer', 'está mal bórralo',
    ],
  },
  {
    name: 'CorregirIntent',
    slots: slots({ monto: NUM, centavos: NUM }),
    samples: [
      'corrígelo', 'corrige el último', 'está mal', 'esa no es la cantidad', 'cambia la cantidad',
      ...cruzar(['no fueron', 'no eran', 'fueron', 'eran', 'corrige a', 'cámbialo a', 'corrígelo a', 'está mal fueron',
        'está mal eran'], [...MONTO, ...CON_CENTAVOS]),
    ],
    pide: { monto: ['¿Cuánto era?', ['{monto}', '{monto} pesos', ...CON_CENTAVOS]] },
  },
];

const conPreguntas = intents.filter((i) => i.pide);
const idPregunta = (i, s) => `Elicit.${i.name}.${s}`;

export const MODELO = {
  interactionModel: {
    languageModel: {
      invocationName: 'mi dinero',
      intents: [
        ...['Cancel', 'Help', 'Stop', 'NavigateHome', 'Fallback'].map((n) => ({ name: `AMAZON.${n}Intent`, samples: n === 'Stop' ? ['salir', 'eso es todo'] : [] })),
        { name: 'AMAZON.YesIntent', samples: ['sí bórralo'] },
        { name: 'AMAZON.NoIntent', samples: ['no lo borres', 'nada más'] },
        ...intents.map(({ pide = {}, ...i }) => ({
          ...i,
          slots: i.slots.map((s) => ({ ...s, ...(pide[s.name] && { samples: pide[s.name][1] }) })),
        })),
      ],
      types: [
        { name: 'CONCEPTO', values: [...Object.entries(CATEGORIAS).flatMap(([c, t]) => [c.toLowerCase(), ...t]), OTROS.toLowerCase()].filter((v, i, a) => a.indexOf(v) === i).map((v) => valor(v)) },
        { name: 'CONCEPTO_INGRESO', values: INGRESOS.map((v) => valor(v)) },
        { name: 'DIA', values: Object.entries(DIAS).map(([v, s]) => valor(v, s)) },
        { name: 'PERIODO', values: Object.entries(PERIODOS).map(([v, s]) => valor(v, s)) },
      ],
    },
    dialog: {
      delegationStrategy: 'SKILL_RESPONSE',
      intents: conPreguntas.map((i) => ({
        name: i.name,
        confirmationRequired: false,
        prompts: {},
        slots: i.slots.map((s) => ({
          ...s,
          confirmationRequired: false,
          elicitationRequired: Boolean(i.pide[s.name]),
          prompts: i.pide[s.name] ? { elicitation: idPregunta(i, s.name) } : {},
        })),
      })),
    },
    prompts: conPreguntas.flatMap((i) =>
      Object.entries(i.pide).map(([s, [value]]) => ({
        id: idPregunta(i, s),
        variations: [{ type: 'PlainText', value }],
      })),
    ),
  },
};

export const ARCHIVO = fileURLToPath(new URL('../modelo/es-MX.json', import.meta.url));
export const JSON_MODELO = `${JSON.stringify(MODELO, null, 2)}\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(ARCHIVO, JSON_MODELO);
  console.log(`Listo: ${ARCHIVO}`);
}
