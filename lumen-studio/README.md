# LUMEN STUDIO

**Cinematic Lighting Engine for Photoshop.** Un estudio de iluminación virtual dentro de Photoshop: creas lámparas virtuales, las colocas, les das color, las pintas y las proteges, cada una en su propia capa. La foto original nunca se toca.

Funciona en **Photoshop CC 2018 (19.0) y posteriores**, en Windows y Mac.

## Por qué CEP y no UXP

UXP es la plataforma nueva de Adobe, pero sólo existe desde Photoshop 2021 (22.0): **no funciona en Photoshop 2018**. Por eso LUMEN está hecho como panel CEP (HTML + CSS + JavaScript + ExtendScript), que funciona en 2018 y en las versiones actuales.

El motor de iluminación (`client/js/engine.js`) es JavaScript puro, sin nada de Photoshop, así que se puede llevar a UXP cuando actualices Photoshop.

## Instalar

1. Descarga y descomprime **lumen-studio.zip**.
2. **Windows:** doble clic en `install/instalar_windows.bat`. **Mac:** ejecuta `install/instalar_mac.sh`.
3. Reinicia Photoshop y abre **Ventana › Extensiones › LUMEN STUDIO**.

El instalador copia el panel en la carpeta de extensiones de Adobe y activa las extensiones sin firmar (`PlayerDebugMode`), igual que ENTERGALACTIC. No necesita Python.

## Cómo está hecha cada luz

Cada luz es un grupo independiente en el panel Capas:

```
LUMEN · KEY LIGHT        ← máscara de PROTECCIÓN (negro = la luz no llega)
  └── Pintura            ← máscara de lo PINTADO con «Paint Light» / «Erase Light»
        ├── Color        ← relleno de color RECORTADO a la forma = color de la luz
        └── Luz          ← OBJETO INTELIGENTE con la forma de la luz
                           modo de fusión = cómo actúa · opacidad = intensidad
                           (en un grupo de recorte, Photoshop aplica el modo de la base a todo)
```

**Dibujar la luz en la foto (como el filtro radial de Camera Raw).** En LIGHTS, pulsa **«◯ Dibujar luz en la foto»**:
1. LUMEN activa el **Marco elíptico** de Photoshop.
2. Arrastras un óvalo sobre la zona que quieres iluminar (Mayús = círculo, Alt = desde el centro).
3. Al soltar, la luz aparece llenando ese óvalo, con borde suavizado («Suavizar», como en Camera Raw).

Opciones:
- Elegir otra luminaria para el óvalo (Monolight, Softbox, Spot…).
- **Forma libre (Lazo)**: la luz toma la forma exacta que dibujas.
- **Invertir**: ilumina todo menos lo dibujado.

**La luz se manipula directamente en la foto.** Al crear o seleccionar una luz, LUMEN deja activa la herramienta **Mover**:
- Arrastra la luz sobre la imagen para moverla.
- Pulsa **Ctrl+T** (o activa «Mostrar controles de transformación» en la barra de opciones) para escalarla, estirarla y girarla con las asas.

Es la transformación nativa de Photoshop: fluida y sin recalcular nada. Al volver al panel, LUMEN lee dónde quedó la luz.

El panel sólo recalcula la forma cuando cambias la suavidad, la caída, la proporción, la distancia o un modificador. Entonces cambia el objeto inteligente por uno nuevo en la misma posición, sin tocar lo pintado ni la protección.

Las luces pintadas y el Rim Light usan un relleno de color sólido con máscara, porque su forma se pinta o se calcula a partir del sujeto.

- Puedes cambiar el color, la intensidad, la forma o la posición después de pintar.
- Mover o cambiar la forma de una luz **no borra lo pintado**.
- La protección se respeta siempre.
- Puedes encender, apagar, duplicar, borrar o reordenar cada luz sin afectar a las demás.
- Los parámetros se guardan dentro del PSD, como metadatos XMP del grupo. Al volver a abrir el archivo, LUMEN los recupera.
- Cada operación es **un solo paso del historial**: Ctrl+Z la deshace.

## Editor de luz (estilo Camera Raw)

Una **ventana flotante grande** dentro de Photoshop con tu foto. Se abre con **«⛶ Abrir editor de luz»** (pestaña LIGHTS) o desde *Ventana › Extensiones › LUMEN STUDIO · Editor de luz*.

- **Clic** en la foto: pone una luz ahí.
- **Clic y arrastrar**: la dibuja del tamaño que quieras, larga o pequeña (Mayús = círculo).
- **Cuadritos** de los lados: la alargan o acortan por cada eje.
- **Punto de arriba**: la gira (Mayús = de 15° en 15°).
- **Centro**: la mueve.
- **Rueda del mouse**: la agranda o achica.
- A la derecha: tipo de luz para dibujar (incluidos los efectos FX), color, intensidad, difusión, caída, ángulo y modo.
- **Ctrl+Z / Ctrl+Mayús+Z**: deshacer y rehacer. **Supr**: borrar la luz. **H**: ocultar las guías. **P**: antes/después.
- **Aplicar** (Enter) crea o actualiza las capas en Photoshop dentro de RELIGHT y cierra la ventana. El panel se actualiza solo.
- **Cancelar** (Esc) no toca nada.
- **Resultado** (junto a Aplicar):
  - **Una capa (foto iluminada)**, por defecto: LUMEN crea un **clon de tu foto con la luz ya puesta**, justo encima de ella, y borra las capas de luz. Queda una sola capa, «NOMBRE · iluminada». Si vuelves a aplicar luz, se trabaja sobre esa capa. Las capas que tengas encima de la foto (ajustes, Dodge & Burn, TONES) no entran en el clon y se quedan como estaban.
  - **Capas de luz editables**: deja cada luz como grupo dentro de RELIGHT, para seguir ajustándola. Después puedes hornear desde LAYERS › «Hornear».

Las luces pintadas y de contorno aparecen en la lista, pero se ajustan desde el panel.

### Esquema de estudio (vista cenital)

Arriba de la barra derecha del editor, pestaña **«Esquema de estudio»**. Es la forma de trabajar de los diagramas de iluminación de retrato (Rembrandt, split, loop, mariposa, 3 puntos…): decides **desde dónde** llega cada luz y **con cuánta intensidad**, no dónde pintarla.

1. Al entrar, LUMEN usa **Seleccionar sujeto** de Photoshop en una copia de la foto. Con esa silueta calcula un volumen aproximado del sujeto. Tu documento no se toca.
2. **Esquemas listos**: Rembrandt (softbox, panal, paraguas), Rembrandt short y broad, split, split con relleno, loop (cerca y lejos), mariposa, clamshell, 3 puntos, octabox + gel al fondo, octabox + luz de pelo y estudio cálido.
3. **Vista cenital**: el sujeto está al centro y la cámara abajo. **Arrastra cada luz**:
   - el ángulo alrededor del sujeto (0° = desde la cámara, 90° = de lado, 180° = detrás, contraluz);
   - la distancia (más cerca = luz más envolvente y suave).
   - **Mayús** da saltos de 15°.
4. Por luz: modificador (softbox, octabox, paraguas, beauty dish, strip, panal, spot, reflector, gel al fondo), intensidad, ángulo, altura, distancia, color y protección de altas luces.
5. **Profundidad de sombras**: una capa «SOMBRAS DEL ESQUEMA» (Multiplicar con gris neutro, como bajar la exposición) oscurece donde no llega ninguna luz. Se recalcula con cada luz.
   - Las luces del esquema son **exposición**, como encender un flash:
     - cada luz suma la propia foto teñida por su color (capa «Foto» recortada + «Color» en Multiplicar + forma en Sobreexposición lineal), así la piel conserva textura y color;
     - la luz es un campo continuo que cae con la distancia: llega al pelo, las manos y el fondo, y **no se corta** en el borde de «Seleccionar sujeto»;
     - el volumen del sujeto sólo modula esa luz.
   - Las versiones anteriores (Sobreexponer color y Luz suave) se veían como una «mezcla». Los esquemas aplicados como capas editables con ellas se vuelven a crear solos al abrir el editor y pulsar Aplicar.
6. **+ Luz**, **+ Gel al fondo** e **↔ Invertir** (pasa todo el esquema al otro lado).

Al aplicar, cada luz del esquema es una capa de luz más dentro de RELIGHT, o se hornea en el clon iluminado según «Resultado». Se vuelve a editar abriendo el editor: entra directo en el esquema.

Limitación honesta: es **relieve 2.5D**, no 3D real. Funciona bien para el lado iluminado, el paso a la sombra, el contraluz en el borde y el color del fondo. Pero la nariz no proyecta su triángulo exacto, y el resultado depende de que «Seleccionar sujeto» recorte bien a la persona (requiere Photoshop CC 2018 **19.1** o posterior).

### Máscaras (estilo Lightroom)

La tercera pestaña del editor, **Máscaras**, funciona como el panel de máscaras de Lightroom. Arriba está el histograma en vivo. Debajo, «Crear nueva máscara»:

| Máscara | Qué selecciona |
|---|---|
| **Sujeto** / **Fondo** | La persona (o todo lo demás), con «Seleccionar sujeto» de Photoshop. **Refinar bordes** (50 % por defecto) pega el contorno a los bordes reales de la foto con un filtro guiado |
| **Cielo** | Lo calcula LUMEN, sin Photoshop: zonas lisas, claras o azules unidas al borde de arriba, con un modelo de color por altura (azul arriba, claro en el horizonte), y también entre ramas o torres. Si no hay cielo, lo dice |
| **Persona: Rostro, Piel, Ropa** | Dentro del sujeto. La piel se reconoce por su color, aprendido de la propia foto (sirve para cualquier tono de piel); el rostro es la zona de piel más grande arriba del sujeto (puede incluir el cuello); la ropa es el sujeto menos la piel (incluye el pelo) |
| **Rango de profundidad** | Profundidad **estimada**: una foto JPG/RAW de cámara no trae datos de distancia, así que LUMEN la calcula (sujeto = cerca, cielo = lejos, lo desenfocado y lo alto = más lejos). Desde / Hasta eligen lo cercano o lo lejano |
| **Foto completa** | Toda la foto: el ajuste general que se hace primero (como el panel Editar) |
| **Pincel** | Lo que pintes. Rueda = tamaño, Alt = borrar. Con **Densidad** y **Máscara automática**: el pincel sólo pinta donde el color se parece al del centro, así no se sale de la piel, la ropa o el cielo |
| **Degradado lineal** | Arrastra de dónde empieza a dónde termina |
| **Degradado radial** | Arrastra un óvalo. Se mueve desde el centro y se estira desde los bordes |
| **Rango de luminancia** | Sólo las luces, medios o sombras que elijas |
| **Rango de color** | Haz clic en la foto sobre el color (p. ej. un vestido rojo) |

Cada máscara se puede **invertir** y refinar con el pincel: **Añadir / Restar → Pincel** en el menú de componentes, o la tecla **B** (Alt = borrar). Como en Lightroom, también se puede componer con otras formas: **Añadir / Restar / Intersecar** (por ejemplo, Sujeto − Degradado lineal para que la luz no baje a las piernas). Cada componente se selecciona y se edita en la foto por separado. La **superposición roja** (tecla **O**) muestra qué zona está tomada. Cada una lleva sus ajustes:

- **Luz:** exposición, contraste, altas luces, sombras, blancos, negros.
- **Color:** temperatura, matiz, intensidad, saturación.
- **Efectos:** textura, claridad.
- **Cantidad:** escala todos los ajustes de la máscara (0–200 %).
- **Curva de puntos:** RGB, R, G y B. Clic = punto, arrastrar = mover, doble clic o sacarlo = borrar.
- **Recetas:** varias máscaras de un clic, que luego se editan una a una. «Atardecer dramático» es el flujo típico de los tutoriales de Lightroom: oscurecer toda la foto con una curva, bajar el fondo, levantar al sujeto y meter un rayo de sol cálido en diagonal. «Retrato que resalta» baja y apaga el fondo, aclara al sujeto, suaviza la piel y pone luz en la cara.
**Valores exactos:** doble clic en el **número** de un control para escribirlo (acepta coma o punto; Enter = aceptar, Esc = cancelar, flechas = ±paso, Mayús+flecha = ±10 pasos). Doble clic en el **nombre** lo devuelve a 0. Funciona igual en el panel.

**Cómo se mezcla una máscara:** cada píxel tiene un valor de 0 a 1 y el resultado es `final = original + máscara × (editado − original)`: 100 % recibe todo el ajuste, 50 % la mitad, 0 % nada. Por eso los bordes son transiciones y no cortes. Añadir = el máximo de las dos, Restar = × (1 − la otra), Intersecar = × la otra, Invertir = 1 − máscara.

**Velocidad y calidad:** la vista previa se calcula **siempre a resolución completa**, también mientras arrastras: no hay grano ni pixelado. Si el equipo tiene tarjeta gráfica con WebGL, LUMEN hace la cuenta en la GPU (en pruebas, ~1 ms por movimiento con 3 máscaras, y además a la densidad real de la pantalla si Windows tiene la escala al 125–200 %); el resultado coincide con el de la CPU con diferencias de 1–3 niveles de 255, invisibles. Si no hay WebGL o sólo hay WebGL emulado por el procesador, se usa la CPU, también a resolución completa: sólo se recalcula la máscara que mueves y las de encima (en pruebas, 6–20 ms en la de arriba y hasta ~90 ms en la de abajo con 4 máscaras). La foto exportada la calcula siempre la CPU.

**Pincel fluido:** al pintar una máscara, cada movimiento sólo pinta el tramo nuevo y recalcula ese trocito de la foto, no la foto entera ni los trazos anteriores. En pruebas: ~1 ms por movimiento (antes ~70 ms), aunque lleves muchos trazos, y con fotos de 24 MP igual. El resultado es idéntico a recalcularlo todo. Al abrir, LUMEN hace una prueba de menos de un segundo: si la tarjeta gráfica es más lenta que el procesador (equipos sencillos), usa el procesador. Para ahorrar memoria (equipos de 8 GB) guarda como mucho 2 tamaños de vista previa.

#### Revelado: ver en el plugin, exportar una foto

Funciona como Lightroom: todo se ve y se ajusta **dentro del editor**, y el botón **«Exportar a Photoshop»** calcula la foto revelada a **resolución completa** con la misma matemática de la vista previa. Se abre directo desde el panel con **«◐ Revelado estilo Lightroom»** o con la pestaña Máscaras. El selector de abajo dice dónde va la foto:

- **Capa revelada sobre la foto** (por defecto): una sola capa de píxeles **«LUMEN · REVELADO»** encima de tu foto, en un solo paso del historial (Ctrl+Z la quita). Tus máscaras y ajustes van **guardados dentro de esa capa**: al reabrir el editor vuelven tal cual, y al exportar otra vez se reemplaza la misma capa, siempre calculada desde la foto original (no se acumula). Las luces de RELIGHT siguen encima, editables.
- **Foto nueva (documento aparte)**: duplica tu documento con la foto revelada dentro. El original no se toca.
- **Grupos de capas de ajuste (como antes)**: el modo anterior, descrito abajo.

Detalles:

- La foto se lee **sin convertir su perfil de color**, y la capa revelada recibe el mismo perfil.
- Se calcula en 8 bits por canal. En un documento de 16 bits, la capa revelada es de 8 bits convertida a 16.
- Una foto de 24 MP con varias máscaras tarda unos segundos; el editor muestra el porcentaje.
- Para colocarla, LUMEN usa el **portapapeles** de Photoshop (copiar y pegar), así que lo que tuvieras copiado se pierde.
- Si el documento tenía grupos «LUMEN · MÁSCARA» de antes, al exportar sus ajustes pasan a la capa revelada y los grupos se borran, para que no se apliquen dos veces.

Con **«Grupos de capas de ajuste»**, cada máscara se convierte en un grupo **«LUMEN · MÁSCARA · nombre»** encima de la foto. El grupo lleva la máscara de capa exacta que viste en el editor y, dentro:

- una capa de **Curvas** con exposición, tono, temperatura, matiz y curva de puntos (256 valores por canal, la misma matemática que la vista previa);
- una capa de **Intensidad**, si mueves intensidad o saturación;
- copias de la foto en **Paso alto + Superponer** para textura y claridad.

Todo sigue editable en Photoshop, y al reabrir el editor las máscaras vuelven con sus ajustes. Para cambiar una se reemplaza su grupo; el ojo la oculta y «Borrar» la elimina. Con «Resultado: una capa», las máscaras también se hornean.

Límites:

- Cielo, Objetos y Personas no existen en Photoshop 2018, así que no aparecen.
- Textura y claridad son una copia estática de la foto: si después retocas la foto, vuelve a aplicar.
- Sujeto/Fondo dependen de lo bien que «Seleccionar sujeto» recorte a la persona.

### Atajos de teclado (como Lightroom)

Pulsa **?** o el botón ⌨ del editor para verlos todos. Ninguno funciona mientras escribes en un campo.

| Tecla | Qué hace |
|---|---|
| Ctrl+Z / Ctrl+Mayús+Z | Deshacer / rehacer (en el editor) |
| Mayús+E | Exportar a Photoshop (igual que el botón) |
| \\ | Antes / después dividido: izquierda = original. Arrastra la línea para comparar |
| F4 | Ver el original completo |
| J | Recorte de luces (rojo: algún canal en 255) y de sombras (azul: negro puro), con el porcentaje |
| F | Ventana a tamaño completo de la pantalla (otra vez = tamaño anterior) |
| Tab / Mayús+Tab | Ocultar el panel lateral / ocultar todos los paneles |
| Ctrl+rueda, Ctrl + / − / 0 | Acercar / alejar hacia el ratón / encajar (hasta 16 veces el tamaño encajado) |
| Mayús (Shift)+rueda | Con zoom: subir / bajar la foto (rueda hacia ti = bajar) |
| Espacio | Tocar: 100 % ↔ encajar. Mantener y arrastrar: mover la foto con zoom |
| E / D | Editar / Detalle: abre la máscara «Foto completa» de abajo del todo (AJUSTE GENERAL, se crea si no existe) en Luz o en Detalle |
| W | Balance de blancos: clic en algo que deba ser gris o blanco (promedio de 5×5 px). Ajusta Temperatura y Matiz del ajuste general |
| Mayús+A | Tono automático: exposición, contraste, altas luces, sombras, blancos y negros según el histograma |
| V | Blanco y negro (saturación −100; otra vez = recupera la saturación que tenías) |
| C | Recortar: proporciones Original, Libre, 1:1, 4:5, 2:3, 16:9, 9:16; X = vertical/horizontal; Enter = aplicar; Esc = salir |
| Ctrl+[ / Ctrl+] | Girar 90° a la izquierda / derecha |
| B, O, H, P, Supr, Enter, Esc | Pincel, máscara en rojo, superposición, vista previa, borrar, aplicar, salir |

**Recortar y girar** cambian el **documento de Photoshop** (un solo paso de historial: Ctrl+Z en Photoshop lo deshace) y las máscaras del revelado se reubican solas. Por eso piden que antes exportes o apliques lo pendiente (Mayús+E). Si la foto tiene capas de luz de LUMEN, recórtala en Photoshop: esas luces no se reubican solas.

**Ventana:** los botones de arriba a la derecha la ponen **minimizada** (solo la barra del título, 560×46), **chiquita** (760×500, panel lateral más estrecho), **normal** (1280×820) o **completa** (lo que mide tu pantalla). Photoshop no deja que un plugin se minimice de verdad ni se mueva solo: «minimizar» es esa barra pequeña y en «completa» puede que tengas que arrastrar la ventana a la esquina. También puedes estirar el borde a mano.

**El zoom** amplía la vista previa del editor (hasta 2400 px de lado), no la foto a resolución completa: para revisar nitidez al píxel, exporta y mira en Photoshop al 100 %.

## El panel

| Sección | Qué hace |
|---|---|
| **Escenario** | Miniatura de la foto con la vista previa de las luces. También puedes arrastrar aquí el punto para mover la luz, el borde punteado para cambiar el tamaño y el punto blanco para girarla (**Light Positioning**). Lo más fluido, de todos modos, es moverla directamente en la foto. |
| **LIGHTS** | **Dibujar luz en la foto** (óvalo o lazo, con suavizado e invertir), **✋ Elegir zonas con el mouse** (Selección rápida sobre la foto y «Bañar con luz»), **📍 Clic para colocar luces** (cada clic en la foto crea una luz ahí) y catálogo: Radial, RGB Monolight, Softbox, Softbox + Grid, LED Tube, Spotlight, Fresnel, Rim Light, Beauty Dish, Ring Light, Ambient Light, Luz pintada, Sombra pintada. También nombre, modo de la luz, duplicar y borrar. |
| **COLOR** | Rueda de 360°, Hue, Saturation, modo temperatura de 2000–10000 K con Tint verde-magenta, Intensity de 0–200 %, HEX, presets de color y colores guardados. |
| **BRUSH** | Paint Light, Erase Light, Paint Shadow, Light Mask (proteger), Unprotect, Dodge, Burn. Ajusta el pincel de Photoshop (tamaño, dureza, opacidad, flujo) y apunta a la máscara correcta. **Light Spread** suaviza y expande lo pintado. |
| **SHAPE** | Posición, tamaño, proporción, ángulo, suavidad, **Light Falloff** (caída), distancia aparente y modificadores: Softbox, Grid, Snoot, Barn Doors, Diffuser, Reflector, Fresnel. |
| **MASKS** | **Light Occlusion**: proteger el sujeto (la luz sólo afecta al fondo), sólo el sujeto, limitar a tu selección, invertir, suavizar. Usa «Seleccionar sujeto» de Photoshop. |
| **FX** | Efectos luminosos: Destello estrella, Halo, Bokeh, Orbe de brillo, Destello anamórfico y Chispa, con color, opacidad, tamaño y difusión; se colocan con clics en la foto. **Pincel de brillo**: halos y reflejos pintados a mano. |
| **TONES** | **Control selectivo**: «Recuperar luces» y «Abrir sombras» (rellenos limitados por máscaras de luminosidad). **Máscaras de luminosidad** Luces/Medios/Sombras nivel 1–3: como selección o para limitar una luz a un rango de tonos. **Dodge & Burn**. |
| **LAYERS** | **Capa RELIGHT**: intensidad general, «Atenuar escena» y antes/después. **Light Stacking**: todas las luces, con encender/apagar, solo, duplicar y borrar. |
| **PRESETS** | Hollywood Lighting, Teal & Orange, Cyberpunk, Neon Blue, Neon Red, Golden Hour, Cold Moon, Dramatic Portrait, Beauty Lighting, Editorial Fashion. Crean luces editables, no filtros. Puedes guardar tus propios esquemas: se guardan en `Documentos/LUMEN STUDIO/lumen.json`. |

### Capa RELIGHT

Todas las luces y efectos se crean dentro del grupo **«LUMEN · RELIGHT»** (modo Pasar a través), que sigue siendo editable:

- su opacidad es la **intensidad general** de toda la iluminación;
- su ojo es el **antes/después**;
- **«Atenuar escena»** añade al fondo del grupo un relleno negro en Multiplicar, para oscurecer la foto y que tus luces manden.

Los documentos con luces de versiones anteriores siguen funcionando: al crear la capa Relight, las luces sueltas entran en el grupo.

### Clics y zonas en la foto

- **Clic para colocar**: LUMEN activa el **Muestreador de color** de Photoshop. Cada clic deja una muestra; el panel la lee, crea la luz o el efecto en ese punto y la borra. Por eso, al entrar en este modo, se borran los puntos de muestra que tuvieras.
- **Elegir zonas**: LUMEN activa la **Selección rápida** (W). Pintas sobre lo que quieres iluminar y pulsas **«Bañar con luz»**. Se crea una luz pintada con esa zona suavizada, y puedes seguir eligiendo más zonas.

### Máscaras de luminosidad

Se calculan desde la foto (Ctrl+clic en RGB) con las capas de LUMEN ocultas un momento:

- Luces 1 = luminosidad; Luces 2 y 3 = intersecciones sucesivas.
- Sombras = lo inverso.
- Medios = todo − Luces 2 − Sombras 2.

### Que la luz no queme: protección y nitidez

- **Proteger altas luces** (en cada luz, COLOR y editor; 45 % por defecto): aplica **«Fusionar si › Capa subyacente»** a la luz. La luz es plena en sombras y medios tonos y se retira sola donde la foto ya es clara, así no quema la piel ni el cielo y se conserva la textura. 0 % = sin protección.
- **Proteger sombras** (0 % por defecto): el lado negro del mismo «Fusionar si». La luz no levanta lo que ya es oscuro, así se conservan las sombras y el volumen originales.
- **Rebote de esta luz** (editor, luz seleccionada): crea una luz compañera real, del mismo color y centro, 2,6 veces más grande, muy suave y al 35 % de intensidad, debajo de la principal. Simula la luz que rebota en paredes y objetos cercanos y tiñe el entorno.
- **Nitidez / detalle** (TONES y editor): crea «LUMEN · Nitidez», una copia de la foto con **Paso alto** en **Superponer** encima de las luces. Devuelve la textura que la luz aplana. Se ajusta con Cantidad (opacidad) y Radio (fino ↔ grueso). Al hornear en una capa, entra en el clon.

### Cómo actúa cada luz (modo de fusión)

| Modo | Uso |
|---|---|
| **Superficie** (Sobreexponer color) | Por defecto. La luz cae sobre las superficies: aclara según el brillo de cada zona y el negro sigue negro. Su potencia está limitada para que los colores saturados no quemen. |
| **Aire y brillo** (Sobreexposición lineal) | Luz que se suma: resplandores, tubos de neón, bruma iluminada. |
| **Suave** (Trama) | Aclarado suave sin quemar. |
| **Contraste** (Luz suave) | Da volumen sin cambiar los negros. |
| **Sólo color** (Color) | Tiñe la zona sin cambiar el brillo. |
| **Sombra** (Multiplicar) | Oscurece. Lo usa «Sombra pintada». |

### Rim Light

Usa **Seleccionar sujeto** de Photoshop sobre tu foto (la capa visible más alta que no es de LUMEN, no el fondo). Calcula el borde del sujeto que da hacia la luz: toma la silueta, la desplaza en la dirección contraria a la luz y se queda con la franja que sobra. Ajustas la dirección, el ancho y la suavidad.

«Seleccionar sujeto» llegó en Photoshop CC 2018 19.1 (enero de 2018). En la 19.0, LUMEN te avisa y puedes usar tu propia selección.

## Límites

- Photoshop no conoce la geometría 3D, la profundidad ni los materiales de la foto. LUMEN simula la luz con capas, máscaras, formas calculadas y modos de fusión, no con una simulación física.
- Un panel CEP no puede pintar dentro del lienzo de Photoshop. Por eso los pinceles de LUMEN preparan el **pincel de Photoshop** sobre la máscara correcta, y tú pintas en la foto como siempre.
- Photoshop no avisa a un panel de los clics en el lienzo. LUMEN los detecta por el punto de muestra del Muestreador de color (revisa unas 3 veces por segundo).
- La vista previa del escenario es aproximada. El resultado real es el que ves en Photoshop.

## Archivos

```
lumen-studio/
├── com.fotoneando.lumen/
│   ├── CSXS/manifest.xml        ← panel CEP 8 (Photoshop 19+)
│   ├── client/index.html, css/  ← interfaz
│   ├── client/js/engine.js      ← motor: luminarias, formas, color, modificadores, presets, PNG
│   ├── client/js/main.js        ← panel: escenario, pestañas, llamadas a Photoshop
│   ├── client/js/editor.js      ← ventana «Editor de luz» (luces libres y esquema de estudio)
│   ├── client/js/scheme.js      ← esquema de estudio: volumen del sujeto, luz por ángulo, sombras
│   └── host/lumen.jsx           ← Photoshop: capas, máscaras, pincel, sujeto, rim
├── install/                     ← instaladores Windows y Mac
└── tests/
    ├── engine.test.js           ← pruebas del motor (node tests/engine.test.js)
    └── mock_host.js             ← Photoshop simulado para probar el panel en un navegador
```
