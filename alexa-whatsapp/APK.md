# Modo APK: Alexa + tu WhatsApp oficial

```
Tú → Echo → Amazon → relevo (Cloudflare) → APK en tu Android → WhatsApp
```

El APK lee las notificaciones de WhatsApp y contesta con su botón "Responder",
como un reloj inteligente. No se conecta a WhatsApp por su cuenta.

**Puede:** leer mensajes nuevos, responder a quien te haya escrito y, si le das
permiso a tus contactos, dejar listo un mensaje para cualquiera de ellos: te
llega un aviso, lo tocas y lo envías desde WhatsApp.
**No puede:** enviar solo a quien no te ha escrito, leer el historial, ni leer
chats cuya notificación no aparezca (silenciados, bloqueados con contraseña, o
con el contenido oculto).

La agenda no sale del teléfono: el relevo pregunta por un nombre y recibe solo
los que coinciden, sin números. Los apodos ("recuerda que mi mamá es Gaby") se
guardan en tu relevo.

## Instalación

Necesitas una computadora (solo esta vez) con **Node 22.19 o superior** y
cuentas gratuitas de [Amazon Developer](https://developer.amazon.com) y
[Cloudflare](https://dash.cloudflare.com/sign-up).

### 1. Skill

1. Entra a <https://developer.amazon.com/alexa/console/ask> con **la misma
   cuenta de Amazon que tu Echo**.
2. *Create Skill* → **Spanish (MX)**, o el español que use tu Echo → *Custom* →
   *Provision your own*.
3. *Interaction Model → JSON Editor*: pega `modelo/es-MX.json`, guarda y *Build*.
4. En *Endpoint*, copia *Your Skill ID*.

### 2. Relevo

```bash
cd alexa-whatsapp
npm ci
npm run relevo
```

Pide el Skill ID y un PIN (no uses el de tu banco), abre Cloudflare para que
autorices y termina mostrando una dirección y un QR.

En la consola de Alexa, *Endpoint → HTTPS → Default Region*: pega la dirección
que termina en `/alexa` y elige *My development endpoint is a sub-domain of a
domain that has a wildcard certificate…*. Guarda. En la pestaña *Test*, elige
**Development**. No publiques la skill.

### 3. Teléfono

1. Copia el APK al Android e instálalo. Android avisará que viene de fuera de
   Play Store.
2. Abre **Mi mensajero** → *Dar permiso* y actívalo. En Android 13 o superior
   puede salir bloqueado: ve a *información de la app → ⋮ → Permitir ajustes
   restringidos* y repite.
3. *Quitar ahorro de batería*. En Xiaomi, Huawei, Oppo o Vivo activa además el
   inicio automático en los ajustes del sistema.
4. Escanea el QR con la cámara, toca *Abrir en Mi mensajero* y confirma. O pega
   el enlace en la app.

Debe decir **✅ Conectado**. Pide que alguien te escriba y di: "Alexa, abre mi
mensajero".

## Seguridad

- Tus mensajes pasan por tu cuenta de Cloudflare, que guarda los que no has
  leído, y por Amazon cuando Alexa los lee. El número de teléfono solo sale si
  WhatsApp lo muestra como nombre (contactos sin guardar).
- El QR es una contraseña: quien lo tenga puede hacerse pasar por tu teléfono.
  Si se filtra, repite `npm run relevo`: crea una clave nueva y hay que volver a
  vincular.
- "Enviado" significa que WhatsApp aceptó la respuesta en tu teléfono. Si no
  tiene señal en ese momento, WhatsApp la manda después.

## Avisos al llegar un mensaje (opcional)

Con una cuenta de [Voice Monkey](https://voicemonkey.io) (API v3), Alexa dice
"Mensaje nuevo de Ana" sin que preguntes:

```bash
cd relevo
npx wrangler secret put VOICEMONKEY_TOKEN
npx wrangler secret put VOICEMONKEY_DEVICE
```

## Problemas comunes

| Síntoma | Qué revisar |
|---|---|
| "Tu teléfono no está conectado" | Abre la app y mira el estado; revisa batería e internet |
| La app dice "rechazó la clave" | Repite `npm run relevo` y escanea el QR nuevo |
| Conectado, pero no hay mensajes | ¿WhatsApp muestra notificaciones con el texto? |
| "Ya no puedo responder a ese chat" | Reiniciaste el teléfono o la app; hace falta que te escriban otra vez |
| Error de la skill | Revisa la dirección `/alexa`, el certificado y el Skill ID |

## Compilar el APK

Con JDK 17 o superior y el SDK de Android (plataforma 37):

```bash
cd android && ./gradlew :app:assembleRelease
```

Sin `firma.properties` se firma con la llave de depuración. Android solo
actualiza una app si la firma coincide; si cambia, hay que desinstalar antes.

Pruebas: `npm test` y `cd android && ./gradlew :app:testDebugUnitTest`.
