# Mi dinero

Skill privada de Alexa para llevar tus gastos e ingresos por voz. Es independiente de
`alexa-whatsapp`: tiene su propia skill, su propio Worker de Cloudflare y su propia base de datos.

| Dices | Hace |
|---|---|
| "Alexa, abre mi dinero" | Dice cuánto llevas hoy y espera |
| "tengo 3000 pesos" | Fija con cuánto empiezas, o cuadra el saldo |
| "gasté 200 en gasolina", "ayer gasté 80 en tacos" | Anota el gasto y lo clasifica |
| "me pagaron 5000 de la quincena" | Anota el ingreso |
| "cuánto dinero tengo" | Saldo |
| "cuánto gasté en comida esta semana" | Total por categoría, concepto y fechas |
| "dame el resumen de este mes" | Entradas, gastos y en qué se fue más |
| "qué fue lo último", "borra el último", "eran 300" | Revisar, borrar y corregir |

De corrido, sin abrirla: "Alexa, dile a mi dinero que gasté 200 en gasolina".

## Instalar

1. En <https://developer.amazon.com/alexa/console/ask>, *Create Skill*: nombre **Mi dinero**,
   idioma **Spanish (MX)**, *Custom*, *Provision your own*, *Start from Scratch*.
2. *Interaction Model → JSON Editor*: pega `modelo/es-MX.json`, guarda y construye (*Build*).
3. En *Endpoint → HTTPS* copia *Your Skill ID*.
4. En esta carpeta: `npm ci` y `npm run publicar`. Pega el Skill ID cuando lo pida.
5. Pega en *Endpoint → HTTPS → Default Region* la dirección que muestra, con el certificado
   *My development endpoint is a sub-domain of a domain that has a wildcard certificate…*
6. En *Test*, elige **Development**. No la publiques: así solo funciona con tu cuenta.

## Notas

- No tiene PIN: quien esté junto a tu Echo puede preguntar por tu dinero.
- No se conecta a tu banco; solo sabe lo que le dictas. Lo anotado vive en tu cuenta de Cloudflare,
  y volver a publicar no lo borra.
- Lo que dictas pasa por Amazon y queda en tu historial de voz.
- La hora es la del centro de México; se cambia con `ZONA` en `wrangler.jsonc`.
- Categorías y palabras: `src/categorias.js`. Después: `npm run modelo`, pegar el JSON y publicar.

Pruebas: `npm test` (Node 22.13 o superior).
