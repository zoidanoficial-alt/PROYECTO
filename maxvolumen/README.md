# MaxVolumen

App Android para subir el volumen de **todo el teléfono** por encima del 100 %
(hasta 500 %, con modo Turbo), con ecualizador de 5 bandas, graves y sonido envolvente 3D.

Hecha para reemplazar apps tipo "EQ Blue / volume booster" sin sus fallas:

| Falla de la otra app | MaxVolumen |
|---|---|
| Burbuja / pestaña flotante en la pantalla | No tiene. Los controles están en la notificación (−10 %, +10 %, Apagar) y en un botón de ajustes rápidos. |
| El potenciador se apaga solo cada ~5 min | No hay temporizador. Un vigilante revisa cada 2 s que el efecto siga activo y lo repara solo si Android u otra app se lo quitan. |
| Se pierde al conectar/desconectar audífonos Bluetooth | Detecta el cambio de salida y vuelve a aplicar el efecto. |
| Anuncios | Cero anuncios, cero internet (la app no pide permiso de internet). |
| Se cierra / "continúa fallando" | Todo el acceso a efectos de audio está protegido; si algo falla, reintenta en vez de cerrarse. |

## Sonido

- **Mis audífonos (corrección):** EQ medido para Audio-Technica ATH-M20x y ATH-PRO700 que quita la coloración de fábrica (20 bandas al final de la cadena; si el teléfono no lo permite, se suma al EQ de 10 o de 5 bandas). Curvas de [AutoEq](https://github.com/jaakkopasanen/AutoEq) (MIT), mediciones de oratory1990 (M20x) y Headphone.com (PRO700).
- **Modo Hi-Fi:** estilo plano, sin graves extra, 3D, compresor ni Turbo.
- **Estilos de sonido:** Natural, Hi-Fi, Cine 3D, Concierto, Fiesta, Voz clara y Graves. Cada uno ajusta EQ, graves, 3D y cuerpo de un toque.
- **Ecualizador de 10 bandas** (31 Hz a 16 kHz). Requiere Android 9+ con DynamicsProcessing; si el teléfono no lo tiene, se adapta al ecualizador básico de 5 bandas.
- **Cuerpo (compresor multibanda):** 4 zonas, para un sonido más lleno y con más golpe.
- **Envolvente 3D con modo audífonos (binaural)**, si el teléfono lo soporta.
- **Turbo:** amplificación extra con limitador.
- **Audio espacial del teléfono:** muestra si tu teléfono y tus audífonos lo soportan (y si siguen tu cabeza) y abre Dolby Atmos / audio espacial. Solo el sistema puede prenderlo.

Todo funciona sobre el audio de todo el teléfono (YouTube, Spotify, TikTok…).

## Instalar

1. Descarga `MaxVolumen.apk` desde la sección **Releases** del repo (la más reciente).
2. Ábrelo en el teléfono y permite "instalar apps de origen desconocido".
3. Abre MaxVolumen, enciende **Potenciador** y sube el volumen.
4. Una sola vez, en la tarjeta **Que nunca se apague**:
   - **Quitar ahorro de batería** → Permitir.
   - **Inicio automático (Xiaomi)** → activa MaxVolumen.
   - En Xiaomi/Redmi además: Ajustes de la app → Ahorro de batería → **Sin restricciones**.
5. Si tienes EQ Blue u otro ecualizador instalado, desinstálalo para que no peleen por el control del audio.

## Compilar

`./gradlew assembleRelease` (requiere Android SDK). El APK queda en
`app/build/outputs/apk/release/app-release.apk`. Se firma con la llave fija
`app/maxvolumen.keystore` para que cada versión nueva se instale encima de la anterior.
