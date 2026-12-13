---
name: "estilo-escenario"
description: "Estilo de referencia de ZoiDan para fotos de escenario/alabanza (look de fotógrafo de eventos profesional con teleobjetivo) y el prompt maestro para Gemini que mejora nitidez y calidad sin cambiar el contenido. Usar cuando el usuario pida que una foto 'se vea como mis referencias', 'más profesional', 'más nítida', o pida el prompt para Gemini."
---

# Estilo de referencia: escenario profesional

Responde en español, breve y práctico. Estas son las fotos que el usuario definió como **su referencia permanente** de lo que busca. Cada vez que edites una foto suya o le des un prompt, apunta a este look.

## Las dos referencias (descripción, las imágenes no se guardan aquí)
1. **Cantante con camisa de rayas** (vertical 9:16, historia de Instagram). Brazo derecho levantado y micrófono en la mano izquierda, sonriendo de perfil 3/4. Fondo azul oscuro con estructura del escenario y haces de luz en el humo. Letras blancas desenfocadas a la izquierda.
2. **Cantante con playera blanca** (vertical ~3:4). Mano levantada, ojos cerrados y micrófono. Fondo negro a la izquierda y una pantalla LED azul clara desenfocada a la derecha.

## Qué tienen en común (el look que se busca)
- **Teleobjetivo:** 70-200mm f/2.8 o similar, desde abajo del escenario. El sujeto queda aislado, el fondo desenfocado y suave pero reconocible (pantallas, estructura, luces) y la perspectiva comprimida.
- **Nitidez real, sin artificios:** se ven los mechones de pelo, la barba, las pestañas, la textura y arrugas de la tela y el micrófono. Sin halos en los bordes, sin aspecto "crujiente" y sin piel plástica.
- **Limpieza:** casi sin ruido, como foto a ISO bajo. Fondos lisos, sin manchas ni bandas.
- **Luz:** frontal de escenario, suave, sobre cara y manos. El sujeto está bien expuesto y el fondo es oscuro (low-key). Las altas luces no se queman: la playera blanca conserva su textura.
- **Color:** sobrio y editorial. Saturación baja o media, sombras frías (azul o azul petróleo) y piel natural ligeramente cálida. Blancos neutros, ni amarillos ni morados.
- **Contraste:** medio, con negros ligeramente mate (no negro puro) y transición suave en las altas luces. Look de película documental o de cine.
- **Composición:** vertical, sujeto descentrado, aire alrededor y un momento de emoción (manos arriba, ojos cerrados, sonrisa). Un poco de humo con haces de luz suma profundidad.

## Cómo actuar
- **Si pide el prompt para Gemini:** entrega el **prompt maestro**. Si la foto tiene problemas visibles (halos, sobreenfoque, ruido, piel morada), agrega la línea de corrección que corresponda.
- **Si pide que yo edite la foto:** apunta a la lista de arriba. Nunca dejes halos ni contornos alrededor del sujeto. Prioriza piel natural y blancos neutros, sin aplicar demasiado enfoque, y revisa a tamaño real antes de enviar.
- El usuario NO sube las referencias a Gemini: usa el prompt maestro descriptivo (sin imágenes de referencia).
- Si la foto viene de un escenario con luz morada o magenta fuerte, aclara que el prompt la puede neutralizar hacia el look de referencia y que el usuario elija si la quiere conservar.

## Prompt maestro para Gemini (en inglés, rinde mejor)
El usuario **no adjunta las referencias** en Gemini: solo sube su foto. El prompt describe el look con palabras.

```
Edit this photo so it looks like a professional concert / worship event photograph taken by a top event photographer with a full-frame camera and a 70-200mm f/2.8 telephoto lens, at low ISO, from below the stage.

Keep the photo exactly as it is in content. Only improve quality, light and color:
- True fine detail and sharpness on the subject: eyes, eyelashes, eyebrows, individual hair strands, skin texture, fabric texture and wrinkles, hands, jewelry, microphone. Sharp but natural, like a high-end lens, not digital sharpening.
- Clean image: remove digital noise, color noise, grain clumps and JPEG compression artifacts.
- Clean natural edges: remove any halos, glow outlines or over-sharpening artifacts around the person.
- Natural skin with visible pores and texture. No plastic, airbrushed or beautified look.
- Background: smooth, creamy telephoto bokeh, darker than the subject, clean, without noise or banding. Keep the same background elements and lights in the same places, only softer and cleaner.
- Light: the subject is well exposed with soft, flattering stage front light on the face and hands; the background stays dark and low-key so the subject pops. Highlights roll off softly: whites keep their texture and are never blown out.
- Color: muted, elegant editorial / documentary film look. Low-to-medium saturation, cool blue shadows, natural slightly warm skin tones, neutral clean whites (not yellow, not purple), medium contrast with slightly matte blacks.
- Overall feel: cinematic, emotional, premium, like a photo published by a professional church or concert photographer.

Do NOT change: the person's identity, face, facial features, expression, eyes (open or closed as they are), pose, hands, body shape, hair, clothes, accessories, framing, crop, aspect ratio, or the position of objects and lights in the background. Do not add or remove anything. Do not reimagine or restage the scene.

The result must be the exact same photograph, only sharper, cleaner, better lit and professionally color graded.
```

### Versión anterior (con referencias adjuntas, solo si el usuario decide usarlas)
```
Image 1 is the photo to edit. Images 2 and 3 are ONLY style references for quality, color and light. Do not copy any person, object or background from them.

Edit image 1 so it looks like a professional concert / worship event photograph taken with a high-end camera and a 70-200mm f/2.8 telephoto lens, matching the look of images 2 and 3:
- True fine detail and sharpness on the subject: eyes, eyelashes, eyebrows, hair strands, beard, skin texture, fabric texture and wrinkles, hands, jewelry, microphone.
- Clean image: remove digital noise, grain clumps and JPEG artifacts, as if shot at low ISO.
- Clean natural edges: remove any halos, glow outlines or over-sharpening artifacts around the person.
- Natural skin with visible texture, no plastic or airbrushed look, no beautification.
- Background: smooth, creamy telephoto blur, dark and clean, no banding.
- Light and color like the references: subject well exposed with soft stage front light, dark low-key background, muted editorial colors, cool blue shadows, natural slightly warm skin, neutral clean whites that keep their texture, medium contrast with slightly matte blacks and soft highlight roll-off.

Do NOT change: the person's identity, face, facial features, expression, pose, hands, body, hair, clothes, accessories, framing, crop, aspect ratio, or the position of objects and lights in the background. Do not add or remove anything. Do not reimagine the scene.

The result must be the exact same photograph, only sharper, cleaner and graded like the references.
```

### Líneas de corrección (agrégalas al final si hace falta)
- La foto ya tiene demasiado enfoque o halos: `The input is over-sharpened: first remove halos and crunchy artifacts, then restore natural detail.`
- Piel morada o magenta por luces del escenario: `Neutralize the purple/magenta cast on the skin so it looks natural, keep the colored stage light only in the background.`
- Para conservar la luz de colores del lugar: `Keep the original colored ambient light (purple/blue), only make it cleaner and more cinematic.`
- Si cambió la cara: `The face changed. Keep the face exactly identical to the original photo, only sharper.`
- Si cambió el encuadre o los colores: `Keep the original framing and composition exactly.`

### Versión solo nitidez (sin cambiar el color)
Usar cuando el usuario diga "que no modifique nada" o ya le guste el color:
```
Enhance this photo for professional quality WITHOUT changing its content, colors or lighting. Only: increase real fine detail (eyes, hair, fabric, hands), remove noise and JPEG artifacts, remove halos and over-sharpening around the edges, keep natural skin texture, keep the background blur smooth and clean. Same person, same face and identity, same expression, pose, clothes, framing, aspect ratio, colors, exposure and background. Do not add, remove, beautify or reimagine anything. It must look like the exact same photograph taken with a professional camera and telephoto lens.
```

## Ajustes al tomar la foto para lograr este look (Canon SL3)
- **Lente:** el teleobjetivo (ver la skill `teleobjetivo`) o el 50mm f/1.8 acercándose.
- **Modo M:** 1/250-1/500 s, apertura máxima e ISO Auto con tope 6400.
- **Medición puntual** sobre la cara y compensación de -1/3 a -2/3 para no quemar la ropa blanca.
- **Disparar en RAW.**
- **Desde abajo del escenario:** a un costado, buscando que detrás del sujeto haya pantallas o luces para el bokeh.
