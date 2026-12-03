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

## El panel

| Sección | Qué hace |
|---|---|
| **Escenario** | Miniatura de la foto con la vista previa de las luces. También puedes arrastrar aquí el punto para mover la luz, el borde punteado para cambiar el tamaño y el punto blanco para girarla (**Light Positioning**). Lo más fluido, de todos modos, es moverla directamente en la foto. |
| **LIGHTS** | **Dibujar luz en la foto** (óvalo o lazo, con suavizado e invertir) y catálogo: Radial, RGB Monolight, Softbox, Softbox + Grid, LED Tube, Spotlight, Fresnel, Rim Light, Beauty Dish, Ring Light, Ambient Light, Luz pintada, Sombra pintada. También nombre, modo de la luz, duplicar y borrar. |
| **COLOR** | Rueda de 360°, Hue, Saturation, modo temperatura de 2000–10000 K con Tint verde-magenta, Intensity de 0–200 %, HEX, presets de color y colores guardados. |
| **BRUSH** | Paint Light, Erase Light, Paint Shadow, Light Mask (proteger), Unprotect, Dodge, Burn. Ajusta el pincel de Photoshop (tamaño, dureza, opacidad, flujo) y apunta a la máscara correcta. **Light Spread** suaviza y expande lo pintado. |
| **SHAPE** | Posición, tamaño, proporción, ángulo, suavidad, **Light Falloff** (caída), distancia aparente y modificadores: Softbox, Grid, Snoot, Barn Doors, Diffuser, Reflector, Fresnel. |
| **MASKS** | **Light Occlusion**: proteger el sujeto (la luz sólo afecta al fondo), sólo el sujeto, limitar a tu selección, invertir, suavizar. Usa «Seleccionar sujeto» de Photoshop. |
| **LAYERS** | **Light Stacking**: todas las luces, con encender/apagar, solo, duplicar y borrar. |
| **PRESETS** | Hollywood Lighting, Teal & Orange, Cyberpunk, Neon Blue, Neon Red, Golden Hour, Cold Moon, Dramatic Portrait, Beauty Lighting, Editorial Fashion. Crean luces editables, no filtros. Puedes guardar tus propios esquemas: se guardan en `Documentos/LUMEN STUDIO/lumen.json`. |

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
- La vista previa del escenario es aproximada. El resultado real es el que ves en Photoshop.

## Archivos

```
lumen-studio/
├── com.fotoneando.lumen/
│   ├── CSXS/manifest.xml        ← panel CEP 8 (Photoshop 19+)
│   ├── client/index.html, css/  ← interfaz
│   ├── client/js/engine.js      ← motor: luminarias, formas, color, modificadores, presets, PNG
│   ├── client/js/main.js        ← panel: escenario, pestañas, llamadas a Photoshop
│   └── host/lumen.jsx           ← Photoshop: capas, máscaras, pincel, sujeto, rim
├── install/                     ← instaladores Windows y Mac
└── tests/
    ├── engine.test.js           ← pruebas del motor (node tests/engine.test.js)
    └── mock_host.js             ← Photoshop simulado para probar el panel en un navegador
```
