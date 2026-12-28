# Alexa + WhatsApp

Skill privada de Alexa que lee y envía mensajes de tu WhatsApp personal.

Hay dos modos, con la misma skill:

| | [APK](APK.md) (recomendado) | Servidor (este documento) |
|---|---|---|
| Conexión | Notificaciones de tu WhatsApp oficial | Baileys, no oficial |
| Riesgo de bloqueo | Bajo | Mayor |
| Iniciar chats nuevos | No | Sí |
| Necesita | Android encendido + Cloudflare gratis | Servidor 24/7 |

## Modo servidor

```
Tú → Echo → Amazon → túnel HTTPS → este servidor → WhatsApp
```

| Dices | Hace |
|---|---|
| "Alexa, abre mi mensajero" | Pide el PIN y dice cuántos mensajes hay |
| "sí", cuando pregunta "¿Te los leo?" | Los lee de tres en tres |
| "lee los mensajes de Ana" | Solo los de Ana |
| "responde" | Contesta al último que leyó |
| "envía un mensaje a Ana" | Dictas, Alexa lo repite y pide confirmación |

Dentro de la skill habla **sin decir "Alexa"**: "Alexa, lee mis mensajes" lo atiende
la mensajería propia de Amazon.

## Antes de empezar

- **Riesgo de bloqueo.** Usa [Baileys](https://github.com/WhiskeySockets/Baileys),
  que no es oficial y va contra los términos de WhatsApp. Podrían suspender tu
  número. Pruébalo primero con uno secundario.
- **Privacidad.** Lo que Alexa lee y lo que dictas (PIN incluido) pasa por
  Amazon y queda en tu historial de voz. No uses el PIN de tu banco.
- `data/` contiene tu sesión de WhatsApp. Quien la copie puede entrar a tu cuenta.

## Instalación

Necesitas un equipo siempre encendido con **Node 20.12 o superior**: PC,
Raspberry Pi, VPS o un Android con Termux.

En **Termux** (instálalo desde F-Droid), prepara antes:

```bash
pkg install nodejs-lts git
termux-wake-lock
```

y quita a Termux la optimización de batería en los ajustes de Android.

### 1. Servidor

```bash
cd alexa-whatsapp
npm ci --omit=dev --ignore-scripts
cp .env.example .env
cp contactos.example.json contactos.json
```

Edita `contactos.json`. **Solo se puede enviar a quien esté en esa lista.** El
teléfono lleva código de país (México: `52` + 10 dígitos). Luego genera el
modelo de voz con tus contactos:

```bash
npm run modelo
```

### 2. Skill

1. Entra a <https://developer.amazon.com/alexa/console/ask> con **la misma
   cuenta de Amazon que tu Echo**.
2. *Create Skill* → idioma **Spanish (MX)**, el mismo que tenga el Echo →
   *Custom* → *Provision your own*.
3. *Interaction Model → JSON Editor*: pega `data/modelo-es-MX.json`, guarda y
   pulsa *Build*.
4. En *Endpoint*, copia *Your Skill ID* en `ALEXA_SKILL_ID` de tu `.env`, y
   define ahí también tu `PIN`.

Si tu Echo usa otro español (España o EE. UU.), elige ese idioma; el JSON es el mismo.

### 3. Vincular WhatsApp

```bash
npm start
```

En el teléfono: *WhatsApp → Dispositivos vinculados → Vincular dispositivo*, y
escanea el QR. Si el servidor corre en ese mismo teléfono, pon `WHATSAPP_NUMERO`
en `.env` y te dará un código en lugar del QR.

### 4. Publicar por HTTPS

Con [ngrok](https://ngrok.com) (la cuenta gratuita incluye un dominio fijo):

```bash
ngrok http --url=TU-DOMINIO.ngrok-free.app 3000
```

En la consola de Alexa, *Endpoint → HTTPS → Default Region*:

- URL: `https://TU-DOMINIO.ngrok-free.app/alexa`
- Certificado: *My development endpoint is a sub-domain of a domain that has a
  wildcard certificate…*

Guarda. En la pestaña *Test*, elige **Development**. No la publiques: así solo
funciona con tu cuenta.

### 5. Probar

"Alexa, abre mi mensajero". El servidor y ngrok deben seguir encendidos.

## Avisos al llegar un mensaje (opcional)

Alexa no deja que una skill privada hable por su cuenta. Con
[Voice Monkey](https://voicemonkey.io), crea un dispositivo y rellena
`VOICEMONKEY_TOKEN` y `VOICEMONKEY_DEVICE`. Dirá "Mensaje nuevo de Ana", nunca el
contenido. Usa su API v3; las cuentas antiguas de v2 no sirven.

## Problemas comunes

| Síntoma | Qué revisar |
|---|---|
| "Hubo un problema con la respuesta de la skill" | ¿Siguen encendidos servidor y ngrok? ¿`https://TU-DOMINIO/salud` responde `ok`? |
| Alexa no conoce "mi mensajero" | Cuenta de Amazon, idioma del Echo y *Development* activado |
| "WhatsApp está desconectado" | Mira la consola; si la sesión se cerró, borra `data/auth` y vincula otra vez |
| No entiende un nombre | Agrega un `alias`, ejecuta `npm run modelo` y pega el JSON de nuevo |

## Límites

- Solo ve mensajes que lleguen después de vincularlo, no el historial.
- De fotos y notas de voz dice qué son; no las reproduce.
- Alexa puede escribir mal lo que dictas: por eso repite el mensaje antes de enviarlo.

Pruebas: `npm test`
