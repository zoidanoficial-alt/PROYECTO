// Genera modelo/es-MX.json (lo que se pega en la consola de Alexa).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORIAS, DIAS, FRECUENCIAS, INGRESOS, METAS, OTROS, PAGOS, PERIODOS, PERSONAS } from './categorias.js';

const INVOCACION = 'warren buffett';
const NUM = 'AMAZON.NUMBER';
const slots = (o) => Object.entries(o).map(([name, type]) => ({ name, type }));
const valor = (value, synonyms = []) => ({ name: { value, ...(synonyms.length && { synonyms }) } });
const cruzar = (inicios, finales) => inicios.flatMap((a) => finales.map((b) => `${a} ${b}`));

const MONTO = ['{monto}', '{monto} pesos'];
const CON_CENTAVOS = ['{monto} con {centavos}', '{monto} pesos con {centavos} centavos'];
const PREGUNTA_MONTO = ['{monto}', '{monto} pesos', 'fueron {monto}', 'fueron {monto} pesos', ...CON_CENTAVOS];
const PREGUNTA_SIMPLE = ['{monto}', '{monto} pesos', 'son {monto}', 'son {monto} pesos'];
const PREGUNTA_META = (texto) => [texto, ['{meta}', 'para {meta}', 'para mi {meta}', 'de {meta}', 'la de {meta}', 'es para {meta}']];
const PREGUNTA_PERSONA = ['¿Con quién?', ['{persona}', 'a {persona}', 'con {persona}', 'de {persona}', 'fue {persona}', 'fue a {persona}']];

const intents = [
  {
    name: 'GastoIntent',
    slots: slots({ monto: NUM, centavos: NUM, concepto: 'CONCEPTO', dia: 'DIA' }),
    samples: [
      'gasté', 'anota un gasto', 'agrega un gasto', 'registra un gasto', 'nuevo gasto', 'un gasto',
      'gasté en {concepto}', 'compré {concepto}', 'pagué {concepto}', 'pagué {concepto} {dia}', 'ya pagué {concepto}', 'ya pagué el {concepto}', 'ya pagué la {concepto}', 'que ya pagué {concepto}',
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
    slots: slots({ monto: NUM, centavos: NUM, origen: 'CONCEPTO_INGRESO', dia: 'DIA' }),
    samples: [
      'anota un ingreso', 'agrega un ingreso', 'nuevo ingreso', 'un ingreso', 'me pagaron', 'me depositaron',
      ...cruzar(['me pagaron', 'me depositaron', 'gané', 'recibí', 'cobré', 'me cayeron', 'me entraron', 'me dieron',
        'anota un ingreso de', 'agrega un ingreso de', 'que me pagaron'], MONTO),
      ...cruzar(['me pagaron', 'me depositaron', 'gané', 'recibí', 'cobré', 'me cayeron', 'me entraron', 'me dieron',
        'anota un ingreso de'], cruzar(MONTO, ['de {origen}', 'por {origen}'])),
      ...cruzar(['{dia} me pagaron', '{dia} gané', '{dia} recibí'], cruzar(MONTO, ['de {origen}'])),
      ...cruzar(['me pagaron', 'gané', 'recibí'], cruzar(CON_CENTAVOS, ['de {origen}'])),
    ],
    pide: {
      monto: ['¿Cuánto recibiste?', PREGUNTA_MONTO],
      origen: ['¿De qué fue?', ['{origen}', 'de {origen}', 'por {origen}', 'fue de {origen}', 'fue por {origen}']],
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
  {
    name: 'CostoVidaIntent',
    slots: slots({ monto: NUM }),
    samples: [
      'cambia mi costo de vida',
      ...cruzar(['mi costo de vida es', 'mi costo de vida es de', 'vivir me cuesta', 'gasto al mes'], MONTO),
      ...cruzar(['necesito', 'vivo con'], cruzar(MONTO, ['al mes'])), 'necesito {monto} pesos al mes para vivir',
    ],
    pide: { monto: ['¿Cuánto te cuesta vivir un mes?', PREGUNTA_SIMPLE] },
  },
  {
    name: 'ApartarIntent',
    slots: slots({ monto: NUM, meta: 'META' }),
    samples: [
      'quiero ahorrar', 'aparta dinero', 'aparta para {meta}', 'ahorra para {meta}',
      ...cruzar(['aparta', 'aparté', 'ahorré', 'ahorra', 'guardé', 'guarda', 'quiero apartar', 'que aparté'],
        [...MONTO, ...cruzar(MONTO, ['para {meta}', 'para el {meta}', 'para la {meta}', 'para mi {meta}', 'en {meta}'])]),
      ...cruzar(['pon', 'mete', 'pasa', 'separa', 'manda'], cruzar(MONTO, ['en el apartado {meta}', 'en el apartado de {meta}', 'al apartado {meta}', 'al apartado de {meta}'])),
      ...cruzar(['pon apartados', 'pon apartado', 'separa', 'deja apartados', 'ten apartados'], cruzar(MONTO, ['para {meta}', 'para el {meta}', 'para la {meta}'])),
      ...cruzar(['quita', 'quítame', 'agarra'], cruzar(MONTO, ['y ponlo en el apartado {meta}', 'y ponlos en el apartado {meta}', 'y ponlo en el apartado de {meta}',
        'y ponlos en el apartado de {meta}', 'y ponlo en {meta}', 'y ponlos en {meta}', 'y apártalos para {meta}', 'para el apartado {meta}', 'para el apartado de {meta}'])),
      'nuevo apartado', 'haz un apartado', 'haz un apartado de {meta}', 'crea un apartado', 'crea un apartado de {meta}', 'crea un apartado para {meta}',
    ],
    pide: { monto: ['¿Cuánto apartas?', PREGUNTA_SIMPLE], meta: PREGUNTA_META('¿Para qué?') },
  },
  {
    name: 'SacarIntent',
    slots: slots({ monto: NUM, meta: 'META' }),
    samples: [
      'saca dinero del ahorro', 'saqué dinero del ahorro',
      ...cruzar(['saca', 'saqué', 'retira', 'retiré'], cruzar(MONTO, ['de {meta}', 'del {meta}', 'del ahorro de {meta}', 'del ahorro', 'del apartado {meta}', 'del apartado de {meta}'])),
      ...cruzar(['regresa', 'devuelve'], cruzar(MONTO, ['del apartado {meta}', 'del apartado de {meta}', 'de {meta}'])),
    ],
    pide: { monto: ['¿Cuánto sacaste?', PREGUNTA_SIMPLE], meta: PREGUNTA_META('¿De qué ahorro?') },
  },
  {
    name: 'GastoApartadoIntent',
    slots: slots({ monto: NUM, concepto: 'CONCEPTO', meta: 'META' }),
    samples: [
      'gasté del apartado', 'gasté del apartado de {meta}',
      ...cruzar(['gasté', 'pagué', 'usé'], cruzar(MONTO, ['del apartado {meta}', 'del apartado de {meta}', 'en {concepto} del apartado {meta}', 'en {concepto} del apartado de {meta}'])),
      ...cruzar(['pagué'], cruzar(MONTO, ['de {concepto} del apartado {meta}', 'de {concepto} del apartado de {meta}'])),
    ],
    pide: { monto: ['¿Cuánto gastaste?', PREGUNTA_SIMPLE], meta: PREGUNTA_META('¿De qué apartado?') },
  },
  {
    name: 'MetaIntent',
    slots: slots({ monto: NUM, meta: 'META', meses: NUM, anios: NUM }),
    samples: [
      'nueva meta', 'quiero una meta', 'crea una meta', 'crea una meta para {meta}', 'quiero juntar para {meta}',
      ...cruzar(['quiero juntar', 'mi meta es juntar', 'quiero ahorrar'],
        [...MONTO, ...cruzar(MONTO, ['para {meta}', 'para {meta} en {meses} meses', 'para {meta} en {anios} años', 'en {meses} meses para {meta}'])]),
    ],
    pide: {
      monto: ['¿Cuánto quieres juntar?', PREGUNTA_SIMPLE],
      meta: PREGUNTA_META('¿Para qué lo quieres juntar?'),
      meses: ['¿En cuántos meses?', ['{meses}', '{meses} meses', 'en {meses} meses', 'son {meses} meses']],
    },
  },
  {
    name: 'MetasIntent',
    slots: slots({ meta: 'META' }),
    samples: [
      'mis metas', 'mis ahorros', 'mis apartados', 'cómo van mis apartados', 'cuánto tengo apartado', 'qué apartados tengo', 'cuánto hay en el apartado {meta}',
      'cuánto hay en el apartado de {meta}', 'cuánto tengo en {meta}', 'cuánto tengo en el apartado de {meta}', 'cómo van mis metas', 'cómo van mis ahorros', 'cuánto he ahorrado', 'cuánto tengo ahorrado',
      'cuánto llevo ahorrado', 'cuánto llevo para {meta}', 'cuánto tengo para {meta}', 'cuánto me falta para {meta}',
      'cómo va la meta de {meta}', 'cómo va mi {meta}', 'cómo va el {meta}',
    ],
  },
  {
    name: 'BorrarMetaIntent',
    slots: slots({ meta: 'META' }),
    samples: ['borra una meta', 'quita una meta', 'borra la meta de {meta}', 'quita la meta de {meta}', 'elimina la meta de {meta}'],
    pide: { meta: PREGUNTA_META('¿Qué meta quito?') },
  },
  {
    name: 'PasoIntent',
    slots: [],
    samples: [
      'en qué paso voy', 'qué paso sigue', 'qué sigue', 'qué hago con mi dinero', 'cómo está mi salud financiera',
      'mi salud financiera', 'revisa mis finanzas', 'mi plan', 'cuál es mi plan', 'dame un diagnóstico', 'cómo ando de dinero',
    ],
  },
  {
    name: 'LibertadIntent',
    slots: slots({ porcentaje: NUM }),
    samples: [
      'libertad financiera', 'mi libertad financiera', 'cuánto necesito para mi libertad financiera',
      'cuánto necesito para ser libre', 'cuánto necesito para dejar de trabajar', 'cuánto necesito para vivir de mis inversiones',
      ...cruzar(['si invierto el', 'si ahorro el'], ['{porcentaje} por ciento', '{porcentaje} por ciento cuánto tardo',
        '{porcentaje} por ciento en cuántos años soy libre']),
    ],
  },
  {
    name: 'CompraIntent',
    slots: slots({ monto: NUM }),
    samples: [
      'quiero comprar algo', 'me conviene comprar algo',
      ...cruzar(['puedo comprar algo de', 'puedo gastar', 'quiero comprar algo de', 'quiero comprar algo que cuesta',
        'me alcanza para algo de', 'me conviene comprar algo de', 'si gasto', 'cuánto trabajo me cuesta algo de'], MONTO),
    ],
    pide: { monto: ['¿Cuánto cuesta?', PREGUNTA_SIMPLE] },
  },
  {
    name: 'LimiteIntent',
    slots: slots({ concepto: 'CONCEPTO', monto: NUM }),
    samples: [
      'pon un límite', 'ponme un límite', 'quiero un límite', 'pon un límite de {concepto}', 'ponme un límite en {concepto}',
      ...cruzar(['mi límite de {concepto} es', 'mi límite de {concepto} es de', 'mi límite en {concepto} es'], MONTO),
      ...cruzar(['pon un límite de', 'ponme un límite de', 'mi presupuesto es de'], cruzar(MONTO, ['en {concepto}', 'para {concepto}'])),
      'no quiero gastar más de {monto} en {concepto}', 'no quiero gastar más de {monto} pesos en {concepto}',
    ],
    pide: {
      concepto: ['¿Límite para qué?', ['{concepto}', 'para {concepto}', 'en {concepto}', 'de {concepto}']],
      monto: ['¿Cuánto al mes?', PREGUNTA_SIMPLE],
    },
  },
  {
    name: 'LimitesIntent',
    slots: [],
    samples: ['mis límites', 'cómo van mis límites', 'mis presupuestos', 'cómo van mis presupuestos', 'cuánto me queda de mis límites'],
  },
  {
    name: 'QuitarLimiteIntent',
    slots: slots({ concepto: 'CONCEPTO' }),
    samples: ['quita un límite', 'borra un límite', 'quita el límite de {concepto}', 'borra el límite de {concepto}'],
    pide: { concepto: ['¿Qué límite quito?', ['{concepto}', 'el de {concepto}', 'de {concepto}']] },
  },
  {
    name: 'PagoFijoIntent',
    slots: slots({ pago: 'PAGO', monto: NUM, numero: NUM }),
    samples: [
      'agrega un pago fijo', 'nuevo pago fijo', 'un pago fijo', 'agrega un pago fijo de {pago}', 'recuérdame pagar {pago}',
      'recuérdame pagar {pago} el día {numero}', 'recuérdame pagar {pago} cada día {numero}',
      ...cruzar(['cada mes pago', 'pago al mes', 'recuérdame pagar'], cruzar(MONTO, ['de {pago}', 'de {pago} el día {numero}'])),
      ...cruzar(['pago {pago} el día {numero} y son', 'la {pago} se paga el día {numero} y son'], MONTO),
    ],
    pide: {
      pago: ['¿Qué pagas cada mes?', ['{pago}', 'de {pago}', 'es {pago}', 'pago {pago}']],
      monto: ['¿Cuánto pagas?', PREGUNTA_SIMPLE],
      numero: ['¿Qué día del mes?', ['{numero}', 'el {numero}', 'el día {numero}', 'día {numero}', 'los días {numero}']],
    },
  },
  {
    name: 'PagosIntent',
    slots: [],
    samples: ['qué pagos tengo', 'qué tengo que pagar', 'qué me falta pagar', 'mis pagos', 'mis pagos fijos', 'próximos pagos', 'qué pagos vienen', 'qué se vence'],
  },
  {
    name: 'QuitarPagoIntent',
    slots: slots({ pago: 'PAGO' }),
    samples: ['quita un pago fijo', 'borra un pago fijo', 'quita el pago fijo de {pago}', 'borra el pago fijo de {pago}', 'quita el pago de {pago}', 'borra el pago de {pago}'],
    pide: { pago: ['¿Qué pago fijo quito?', ['{pago}', 'el de {pago}', 'de {pago}']] },
  },
  {
    name: 'DiIntent',
    slots: slots({ monto: NUM, persona: 'PERSONA' }),
    samples: [
      'presté dinero', 'le presté dinero a {persona}',
      ...cruzar(['le presté', 'presté', 'le pagué', 'le devolví', 'le aboné', 'que le presté'], cruzar(MONTO, ['a {persona}'])),
    ],
    pide: { monto: ['¿Cuánto le diste?', PREGUNTA_SIMPLE], persona: PREGUNTA_PERSONA },
  },
  {
    name: 'MeDioIntent',
    slots: slots({ monto: NUM, persona: 'PERSONA' }),
    samples: [
      'me prestaron dinero', '{persona} me prestó dinero', '{persona} me pagó',
      ...cruzar(['{persona} me prestó', '{persona} me pagó', '{persona} me devolvió', '{persona} me abonó', 'que {persona} me pagó',
        'que {persona} me prestó'], MONTO),
      ...cruzar(['me prestó', 'me devolvió', 'me abonó'], cruzar(MONTO, ['{persona}'])),
    ],
    pide: { monto: ['¿Cuánto te dio?', PREGUNTA_SIMPLE], persona: PREGUNTA_PERSONA },
  },
  {
    name: 'MeDebeIntent',
    slots: slots({ monto: NUM, persona: 'PERSONA' }),
    samples: ['alguien me debe', '{persona} me debe', ...cruzar(['{persona} me debe', '{persona} me quedó a deber', 'que {persona} me debe'], MONTO), ...cruzar(['me debe'], cruzar(MONTO, ['{persona}']))],
    pide: { monto: ['¿Cuánto te debe?', PREGUNTA_SIMPLE], persona: PREGUNTA_PERSONA },
  },
  {
    name: 'LeDeboIntent',
    slots: slots({ monto: NUM, persona: 'PERSONA' }),
    samples: ['anota una deuda', 'debo dinero', ...cruzar(['le debo', 'debo', 'le quedé a deber', 'que le debo'], cruzar(MONTO, ['a {persona}']))],
    pide: { monto: ['¿Cuánto le debes?', PREGUNTA_SIMPLE], persona: PREGUNTA_PERSONA },
  },
  {
    name: 'DeudasIntent',
    slots: slots({ persona: 'PERSONA' }),
    samples: [
      'quién me debe', 'quién me debe dinero', 'cuánto me deben', 'a quién le debo', 'cuánto debo', 'mis deudas', 'qué deudas tengo',
      'cuánto me debe {persona}', 'cuánto le debo a {persona}', 'cómo voy con {persona}', 'cómo estoy con {persona}',
    ],
  },
  {
    name: 'SueldoIntent',
    slots: slots({ monto: NUM, centavos: NUM, frecuencia: 'FRECUENCIA' }),
    samples: [
      'mi sueldo', 'cambia mi sueldo', 'quiero poner mi sueldo', 'te digo cuánto gano',
      ...cruzar(['gano', 'mi sueldo es de', 'mi sueldo es', 'me pagan', 'mi quincena es de', 'mi quincena es'],
        [...MONTO, ...CON_CENTAVOS, ...cruzar([...MONTO, '{monto} pesos con {centavos} centavos'], ['{frecuencia}'])]),
    ],
    pide: { monto: ['¿Cuánto ganas cada quincena?', PREGUNTA_SIMPLE] },
  },
  {
    name: 'CobreIntent',
    slots: [],
    samples: [
      'ya me cayó la quincena', 'me cayó la quincena', 'ya me pagaron', 'ya me pagaron la quincena', 'ya cobré', 'ya cobré la quincena',
      'ya me depositaron', 'ya me depositaron la quincena', 'me pagaron la quincena',
    ],
  },
  {
    name: 'PorDiaIntent',
    slots: [],
    samples: [
      'cuánto puedo gastar', 'cuánto puedo gastar al día', 'cuánto puedo gastar hoy', 'cuánto puedo gastar por día', 'cuándo me pagan',
      'cuándo es mi quincena', 'cuánto falta para la quincena', 'me alcanza para la quincena',
    ],
  },
  {
    name: 'ConsejoIntent',
    slots: [],
    samples: [
      'dame un consejo', 'un consejo', 'otro consejo', 'dame otro consejo', 'consejo del día', 'consejo financiero',
      'enséñame algo de finanzas', 'enséñame algo de dinero', 'aconséjame',
    ],
  },
];

const conPreguntas = intents.filter((i) => i.pide);
const idPregunta = (i, s) => `Elicit.${i.name}.${s}`;

export const MODELO = {
  interactionModel: {
    languageModel: {
      invocationName: INVOCACION,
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
        { name: 'META', values: METAS.map((v) => valor(v)) },
        { name: 'PAGO', values: PAGOS.map((v) => valor(v)) },
        { name: 'PERSONA', values: PERSONAS.map((v) => valor(v)) },
        { name: 'FRECUENCIA', values: Object.entries(FRECUENCIAS).map(([v, s]) => valor(v, s)) },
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
