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
| "aparta 500 para emergencias", "saqué 200 de emergencias" | Mueve dinero entre tu saldo y tus ahorros |
| "quiero juntar 20000 para un viaje en 10 meses" | Crea la meta y dice cuánto apartar al mes |
| "cómo van mis metas" | Avance de cada una |
| "puedo comprar algo de 3000" | Si te alcanza y cuántos días de ingreso cuesta |
| "cuánto necesito para mi libertad financiera", "si invierto el 20 por ciento" | Estimaciones del libro |
| "dame un consejo" | Uno distinto cada vez |

Son reglas generales, no asesoría financiera. Los consejos son ideas del libro con otras palabras; la
skill no tiene relación con Warren Buffett ni lo cita.

## Instalar

1. En <https://developer.amazon.com/alexa/console/ask>, *Create Skill*: nombre **Warren Buffett**,
   idioma **Spanish (MX)**, *Custom*, *Provision your own*, *Start from Scratch*.
2. *Interaction Model → JSON Editor*: pega `modelo/es-MX.json`, guarda y construye (*Build*).
3. En *Endpoint → HTTPS* copia *Your Skill ID*.
4. En esta carpeta: `npm ci` y `npm run publicar`. Pega el Skill ID cuando lo pida.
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
