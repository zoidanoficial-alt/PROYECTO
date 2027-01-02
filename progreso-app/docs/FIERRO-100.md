# FIERRO 100 · decisiones, auditoría y camino

Lema: **A tu ritmo, a tu personalización.** Origen: documento del dueño "FIERRO 100 — Evolución inteligente".

## Decisiones del dueño (1 ene 2027)

| Tema | Decisión |
|---|---|
| Tecnología | Seguir con la base actual (WebView). No rehacer en Kotlin |
| Competencia (Olympia, duelos, liga) | Se queda igual que hoy, prendida para todos |
| Coach | En el teléfono, con reglas. Sin chat de IA |
| Entregas | Una versión por fase. Se llama 100 hasta que todo esté probado |
| Cambios por su cuenta | **Ninguno: siempre pregunta**, en una revisión por semana. El dolor se atiende al momento |
| Pantalla Hoy | Simplificarla a fondo (fase 7) |
| Tono | Cada quien elige: Tranquilo, Normal o Intenso (fase 5) |
| Chequeo | Un toque |
| Pruebas | Primero el dueño, luego los 25 testers |
| Prioridad | Que los consejos se sientan propios, fácil de usar, comida, y que no falle ni pierda datos |

## Fase 1 · Auditoría de la 76.0

**Números:** 123 archivos JS (2.97 MB), 403 KB de CSS, 9 clases Android. 64 módulos se enganchan al arrancar. `renderTrain` tiene 20 capas; `renderFood` y `startSession`, 9.

**Riesgos encontrados**
1. *Grave, corregido en 77.0.* Si el archivo de datos no se podía leer, la app abría vacía y el siguiente guardado lo pisaba.
2. *Grave, corregido.* Cada 4 semanas el Coach rehacía la rutina sin preguntar y borraba lo editado.
3. *Corregido.* La descarga de la temporada empezaba sola. Las calorías se recalibraban solas al cambiar la actividad o el gasto observado.
4. *Corregido.* Con 3 años de datos y procesador 4 veces más lento, abrir tardaba 6.3 s y Hoy 1.45 s. `sessionCompletion` recorría todo el historial por cada sesión.
5. *Pendiente, fase 4.* Todo vive en un solo registro con límite de 5 millones de caracteres. 3 años muy completos (9 alimentos diarios) usan 72 %.
6. *Pendiente, fase 8.* `targetSdk` 34: Google Play pide una versión más nueva. El APK pesa 97 MB, casi todo por los modelos de foto.
7. *Pendiente, fase 7.* Las capas funcionan pero son difíciles de mantener. Se juntan al rehacer Hoy.

**Personalización:** el plan inicial sí cambia entre personas (días, minutos, equipo, nivel, objetivo). Lo que faltaba: aprender. A quien planeaba 5 días de 45 minutos e iba 2 de 96 se le volvía a dar 5 de 45.

**Seguridad:** sin contenido mixto ni acceso a archivos, servicios no exportados, avisos de salud de solo lectura. Nada grave.

## Fase 2 · Motor que aprende (77.0)
Ver `AUDITORIA-v12.md`, sección 77.0.

## Lo que sigue
3. **Hecha en la 78.0.** Entrenamiento y recuperación a tu ritmo.
4. Nutrición y progreso: promedios semanales, periodos de 4 semanas a 1 año, y guardar los datos en un lugar sin ese límite.
5. Coach antes, durante y después; tono a elegir.
6. Ciencia verificable y criterios por deporte. Agregar Powerlifting.
7. Hoy y navegación.
8. Validación, Android al día y nombre FIERRO 100.


## Cambio de orden (FIERRO Connect)

El dueño pidió el ecosistema de relojes. 79.0 = motor Connect, pantalla y comido contra gastado. 80.0 = Recovery y Training con esos datos. 81.0 = pulso en vivo con sensores reales. Comida y progreso pasan a la 82.0 y lo demás se recorre en el mismo orden.

80 y 81 se entregaron juntas como 81.0 (FIERRO Intelligence + recuperación y vida). Sigue 82 = tipos de serie (pedido del dueño), 83 = pulso en vivo, 84 = comida y progreso.
