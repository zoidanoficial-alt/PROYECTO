# Warren Buffett (mi dinero)

Skill privada de Alexa para llevar tus gastos e ingresos por voz. Es independiente de
`alexa-whatsapp`: tiene su propia skill, su propio Worker de Cloudflare y su propia base de datos.

| Dices | Hace |
|---|---|
| "Alexa, abre Warren Buffett" | Dice cuánto llevas hoy y espera |
| "tengo 3000 pesos" | Fija con cuánto empiezas, o cuadra el saldo |
| "gasté 200 en gasolina", "ayer gasté 80 en tacos" | Anota el gasto y lo clasifica |
| "me pagaron 5000 de la quincena" | Anota el ingreso |
| "cuánto dinero tengo" | Saldo |
| "cuánto gasté en comida esta semana" | Total por categoría, concepto y fechas |
| "dame el resumen de este mes" | Entradas, gastos y en qué se fue más |
| "qué fue lo último", "borra el último", "eran 300" | Revisar, borrar y corregir |

De corrido, sin abrirla: "Alexa, dile a Warren Buffett que gasté 200 en gasolina".

### El método de 4 pasos

Aplica con tus números el método del libro *4 simples pasos para ordenar tus finanzas personales*
(Hombre Común): gastar menos de lo que ganas, fondo de emergencia, metas con nombre y plazo, y retiro.

| Dices | Hace |
|---|---|
| "en qué paso voy" | Revisa tus números y dice qué sigue |
| "mi costo de vida es 10000 pesos" | Base para el fondo de emergencia (6 meses) |
| "pon apartados 100 para el transporte", "quita 5000 y ponlo en el apartado coche" | Lo separa: deja de contar en tu disponible |
| "gasté 300 de llantas del apartado coche" | Gasta de ahí; tu disponible no cambia |
| "regresa 200 del apartado coche" | Lo devuelve a tu disponible |
| "mis apartados" | Cuánto hay en cada uno |
| "quiero juntar 20000 para un viaje en 10 meses" | Crea la meta y dice cuánto apartar al mes |
| "cómo van mis metas" | Avance de cada una |
| "puedo comprar algo de 3000" | Si te alcanza y cuántos días de ingreso cuesta |
| "cuánto necesito para mi libertad financiera", "si invierto el 20 por ciento" | Estimaciones del libro |
| "dame un consejo" | Uno distinto cada vez |

Son reglas generales, no asesoría financiera. Los consejos son ideas del libro con otras palabras; la
skill no tiene relación con Warren Buffett ni lo cita.

### Límites, pagos fijos y deudas

| Dices | Hace |
|---|---|
| "mi límite de comida es 2000" | Desde ahí, cada gasto dice cuánto te queda |
| "recuérdame pagar 5000 de renta el día 1" | Guarda el pago fijo |
| "ya pagué la renta" | Lo anota como gasto y lo pasa al próximo mes |
| "qué pagos tengo" | Lista lo que viene |
| "le presté 500 a Juan", "Juan me pagó 200" | Mueve tu saldo y lleva la cuenta con Juan |
| "Juan me debe 300", "le debo 100 a Gaby" | Solo lo apunta; tu saldo no cambia |
| "quién me debe" | Lista de cuentas pendientes |

### Quincena

| Dices | Hace |
|---|---|
| "gano 5000 a la quincena" (o "gano 10000 al mes") | Guarda tu sueldo: 15 y último de cada mes |
| "ya me cayó la quincena" | La suma a tu saldo |
| "cuánto puedo gastar al día" | Saldo menos los pagos fijos que vencen antes, entre los días que faltan |

El día de pago, la app avisa y Alexa pregunta al abrirla; nada se suma sin que lo confirmes. Si te pagan antes
por fin de semana, cuenta igual desde 5 días antes.

## Página y app

Alexa, la página y la app usan la misma libreta: lo que cambia en una aparece en las otras al momento.

- **Página** (`web/`): `npm run abrir` la abre ya conectada. Sirve en cualquier navegador.
- **App** (`android/`): muestra esa misma página y avisa de los pagos que vencen en dos días o menos.
  Para conectarla: en la página, *Ajustes → Conectar otro aparato*, y escanea el código con el teléfono.
- *Disponible* grafica tu saldo por movimiento o por día, en línea o en velas; el mapa de gastos compara con
  el mes pasado hasta el mismo día.
- Sin señal, los gastos e ingresos esperan en el aparato y se suben solos, sin duplicarse.
- *Pasar a Excel* baja un CSV con todo.

El enlace y el código llevan la clave de tu libreta: quien los tenga puede ver y cambiar tus finanzas. Si se
filtran, `npm run publicar -- --clave-nueva` crea otra y desconecta todos los aparatos. En tu computadora la
clave vive en `.config.json`, fuera de git.

Compilar la app: `cd android && ./gradlew :app:testDebugUnitTest :app:assembleRelease`.

## Instalar

1. En <https://developer.amazon.com/alexa/console/ask>, *Create Skill*: nombre **Warren Buffett**,
   idioma **Spanish (MX)**, *Custom*, *Provision your own*, *Start from Scratch*.
2. *Interaction Model → JSON Editor*: pega `modelo/es-MX.json`, guarda y construye (*Build*).
3. En *Endpoint → HTTPS* copia *Your Skill ID*.
4. En esta carpeta: `npm ci` y `npm run publicar`. Pega el Skill ID cuando lo pida; solo lo pide una vez
   (`npm run publicar -- --otra-skill` lo cambia).
   Al terminar se abre tu página.
5. Pega en *Endpoint → HTTPS → Default Region* la dirección que muestra, con el certificado
   *My development endpoint is a sub-domain of a domain that has a wildcard certificate…*
6. En *Test*, elige **Development**. No la publiques: así solo funciona con tu cuenta.

## Notas

- **Nombre.** Amazon no admite nombres de personas solos en skills publicadas. Si no te deja construirla, o
  Alexa contesta con su biografía, cambia `INVOCACION` en `src/modelo.js` (por ejemplo `mi asesor warren`)
  o edítalo en la consola, en *Invocations*.
- No tiene PIN: quien esté junto a tu Echo puede preguntar por tu dinero.
- No se conecta a tu banco; solo sabe lo que le dictas. Lo anotado vive en tu cuenta de Cloudflare,
  y volver a publicar no lo borra.
- Lo que dictas pasa por Amazon y queda en tu historial de voz.
- La hora es la del centro de México; se cambia con `ZONA` en `wrangler.jsonc`.
- Categorías y palabras: `src/categorias.js`. Después: `npm run modelo`, pegar el JSON y publicar.

Pruebas: `npm test` (Node 22.13 o superior).
