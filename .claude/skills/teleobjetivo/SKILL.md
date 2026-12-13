---
name: "teleobjetivo"
description: "Lente teleobjetivo de ZoiDan: Canon EF 300mm f/4L IS USM (serie L, estabilizador de 2 pasos, Modo 1 y Modo 2 de barrido, enfoque mínimo 1,5 m) sobre la Canon SL3. Usar cuando el usuario pida cambiar el lente a teleobjetivo, use /teleobjetivo, o combine el teleobjetivo con /preset-1 o /preset-2."
---

# Teleobjetivo: Canon EF 300mm f/4L IS USM

Responde en español, breve y práctico. Cuando el usuario diga "cambia el lente a teleobjetivo" o algo parecido, **sustituye el lente del preset activo** (por ejemplo, el 50mm f/1.8 de Preset_1) por este lente y recalcula los ajustes con las reglas de abajo. No cambies nada más del preset si no hace falta.

## Ficha del lente (dada por el usuario)
- Teleobjetivo compacto de la **serie L**.
- **Estabilizador de imagen (IS): equivale a una velocidad 2 pasos más rápida.**
- **Modo 1:** estabiliza en todas las direcciones (el mismo del EF 75-300mm f/4-5.6 IS USM). Para sujetos quietos.
- **Modo 2:** estabiliza durante el **barrido horizontal o vertical** y detecta solo la dirección del barrido. Para seguir a alguien que se mueve.
- **Distancia mínima de enfoque: 1,5 m (4,9 pies).**
- Por la descripción es el **EF 300mm f/4L IS USM**. Si el usuario indica otro modelo, actualiza esta skill.

## Lo que cambia en la Canon SL3 (sensor APS-C, factor 1.6)
- **300mm equivale a ~480mm.** Encuadre muy cerrado: hay que alejarse del sujeto.
- **Apertura máxima f/4:** entra unos 2 pasos menos de luz que con el 50mm a f/2. En interiores el ISO sube.
- Montura EF: va directo en la SL3, sin adaptador.

## Reglas de ajuste
**Velocidad (cámara en mano)**
- Mínimo sin IS: 1/500 s (regla 1/480mm).
- Con IS (2 pasos): **mínimo 1/125 s** para sujetos totalmente quietos.
- El IS no congela el movimiento del sujeto. Usa **1/250 s** con gente quieta (orador) y **1/400-1/500 s** con gente en movimiento (alabanza, niños, deportes).
- Barrido creativo con Modo 2 (fondo corrido): 1/30-1/60 s siguiendo al sujeto.

**Apertura**
- **f/4** con poca luz (iglesia, escenario). Con 300mm el fondo ya sale muy desenfocado.
- **f/5.6** si hay luz de sobra: gana nitidez y profundidad de campo (dos personas a distinta distancia).

**ISO**
- ISO Auto con **tope 6400**. En iglesia oscura acepta **12800** disparando en RAW y limpiando el ruido en edición. Avisa al usuario de que con f/4 el ISO será más alto que con el 50mm.

**Interruptores del lente**
- **Estabilizador:** Modo 1 con sujetos quietos; Modo 2 al seguir a alguien que camina o corre.
- **Trípode:** IS **apagado**. Monopié: IS encendido en Modo 1.
- **Rango de enfoque** (si el lente tiene selector): usa el rango largo (3 m–∞) cuando el sujeto está lejos. Así el AF es más rápido.
- **AF/MF** en AF.

**Enfoque**
- AI Servo con el punto central sobre el ojo (igual que en Preset_1).
- **No enfoca a menos de 1,5 m.** Si el AF "no agarra" de cerca, retrocede.
- De 1,5 a 3 m sirve para detalles: manos, flores, objetos, anillos.

**Sujeción**
- Pesa más de 1 kg: sostén el lente por debajo con la mano izquierda, codos pegados al cuerpo y el parasol integrado extendido.

## Encuadre según la distancia (SL3 + 300mm)
El ancho de la escena es ~0,074 × la distancia y el alto ~0,05 × la distancia (cámara horizontal).

| Distancia al sujeto | Ancho que cubre | Encuadre típico |
|---|---|---|
| 1,5 m (mínimo) | ~11 cm | Detalle (manos, anillo) |
| 5 m | ~37 cm | Cara muy cerrada |
| 10 m | ~74 cm | Cabeza y hombros |
| 15 m | ~1,1 m | Medio cuerpo |
| 25 m | ~1,85 m | Cuerpo entero (cámara vertical) |

## Puntos de partida por escena (reemplazan la tabla de Preset_1 cuando se usa el teleobjetivo)
| Escena | Distancia | Apertura | Velocidad | IS | ISO |
|---|---|---|---|---|---|
| Orador quieto (iglesia) | 10–15 m | f/4 | 1/250 | Modo 1 | Auto, tope 6400–12800 |
| Alabanza con movimiento | 10–20 m | f/4 | 1/400–1/500 | Modo 2 si lo sigues | Auto, tope 12800 |
| Retrato de calle de día | 8–15 m | f/4–f/5.6 | 1/500 | Modo 1 | Auto, tope 1600 |
| Sujeto caminando o corriendo | 15–30 m | f/5.6 | 1/500–1/1000 | Modo 2 | Auto |
| Detalles | 1,5–3 m | f/5.6–f/8 | 1/250 | Modo 1 | Auto |

Mantén de Preset_1: modo M con ISO Auto, medición parcial o puntual, RAW, Prioridad tonos altos, balance en Kelvin y corrección de lente activada (si la cámara muestra "datos de corrección disponibles" para este lente).

## Edición de fotos hechas con el teleobjetivo
- **Preset_1:** el fondo ya viene desenfocado de forma óptica. Baja el desenfoque simulado (`blurR` 6–10 o sin desenfoque) y conserva solo el oscurecimiento y el color del fondo. Así no se ve doble desenfoque ni bordes raros.
- **Preset_2:** aplícalo igual.
- Sujetos lejanos (más de 20 m): sube un poco el contraste local (bruma atmosférica) y revisa la aberración cromática (bordes morados o verdes) a tamaño real.
- Si se disparó con ISO alto: reducción de ruido antes del preset, sin borrar la textura de la piel.
