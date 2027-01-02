# Auditoría de Mi Progreso 11.0 y plan para la 12.0

Fecha: 14 oct 2026. Base auditada: versión 11.0 (`versionCode` 15).

## Cómo se auditó

- **Código:** revisión de los 9 módulos JS de `assets/www` (app, data, coach, journey, cycle, strength, export) y de la capa nativa (`MainActivity`, `RestReceiver`).
- **Carga con 2 años de datos simulados:** 13,345 series, 730 días con peso y comidas, y 104 carreras. Se midió el tiempo de render de cada pestaña y de guardar una serie, con Chromium headless a 393×851.
- **Límite real de `localStorage`:** se midió en el mismo motor que usa el WebView. Da unos 5,000,000 de caracteres.
- **Pruebas funcionales:** las 7 pruebas de extremo a extremo existentes (v7, v9–v14: onboarding, coach, camino, ciclo, fuerza, nutrición y minimalismo) pasan sin errores de consola.

## Resultado de las mediciones

| Medición (2 años de datos) | Valor | Lectura |
|---|---|---|
| Datos guardados | 1.99 M caracteres | Ocupa el **40 %** del límite de unos 5 M |
| Guardar una serie (`logSet`) | 130–200 ms en escritorio | En un teléfono de gama media puede pasar de 0.5 s |
| De eso, serializar los datos | 193 ms en una sola acción | Hay **6–7 guardados por acción**, ~30 ms cada uno |
| Render de las pestañas | 4–72 ms | Correcto |

## Qué hay hoy por área

- **Running:** solo existe un registro manual de actividad (minutos, km, esfuerzo y ritmo calculado). Faltan GPS, parciales, récords, planes, guía por voz, historial, planificación de carreras, misiones y coordinación con la fuerza.
- **Ciclo menstrual:**
  - **Funciona:** registro, predicción con margen, fases orientativas, informe de patrones, y el chequeo solo reacciona a síntomas registrados.
  - **Falla en privacidad:** el Excel "para cualquier IA" incluye la hoja *Ciclo* sin preguntar, no se pueden borrar solo los datos del ciclo, al activarlo no hay un consentimiento explícito, y la tarjeta aparece en Inicio sin opción de ocultarla.
- **Misiones:**
  - **Fuerza:** tiene criterios y seguridad (dolor o descarga, nada de progresar).
  - **Running:** no hay misiones.
  - **Recompensas por exceso:** el mensaje "Modo bestia +N extra" premia las series de más, y el logro "Récord de volumen en una sesión" premia hacer más volumen.
- **Recuperación:** el chequeo usa solo datos que existen y muestra el porqué de cada punto. No inventa métricas.
- **Gamificación:**
  - **Existe:** un nivel global, retos semanales, línea de tiempo y logros.
  - **Falta:** niveles por actividad, una ruta para volver después de una pausa y un resumen mensual.
- **Experiencia de uso:**
  - **Bien:** iniciar un entreno es 1 toque y registrar una serie también.
  - **Sin lugar:** el running no tiene lugar propio dentro de la app.
  - **Accesibilidad:** hay botones de 28–36 px (lo mínimo recomendado es 40–44), no se respeta *reducir movimiento*, y faltan etiquetas accesibles en algunos botones de solo icono.

## Prioridades

### P0: críticas

#### P0-1. Guardados repetidos y lentos
- **Problema:** cada acción serializa los 2 MB de datos entre 6 y 7 veces. Por ejemplo, `missionFor` guarda dentro del render.
- **Solución:** agrupar los guardados de un mismo ciclo de eventos en una sola escritura. Se guarda de inmediato al minimizar o cerrar la app (`visibilitychange` y `pagehide`).
- **Valor:** registrar una serie se siente instantáneo, incluso con años de datos.
- **Componentes:** `app.js` (`saveData`).
- **Dependencias:** ninguna.
- **Riesgo de regresión:** medio, porque si la app se cierra de golpe podría perderse el último guardado. Se mitiga guardando al minimizar.
- **Prueba:** la auditoría de rendimiento antes y después, y recargar la página justo después de una acción.
- **Criterio de éxito:** 1 serialización por acción. `logSet` por debajo de 60 ms con 13 k series. Los datos persisten tras recargar.

#### P0-2. Privacidad del ciclo
- **Problema:** los datos de salud íntima se incluyen en exportaciones pensadas para compartir. Tampoco hay consentimiento explícito ni borrado selectivo.
- **Solución:**
  - Pedir consentimiento explícito al activar, explicando qué se guarda, dónde (solo en el teléfono) y para qué.
  - Interruptores separados para:
    1. usar el ciclo en las recomendaciones;
    2. mostrar la tarjeta en Inicio;
    3. incluirlo en exportaciones (apagado por defecto).
  - Botón "Borrar todos mis datos del ciclo".
  - El Excel y el PDF excluyen el ciclo salvo que se active el interruptor de exportación.
- **Valor:** confianza, porque cada persona controla sus datos de salud.
- **Componentes:** `cycle.js`, `export.js`, `app.js` (Más), `coach.js`.
- **Dependencias:** ninguna.
- **Riesgo de regresión:** bajo.
- **Prueba:** exportar con el ciclo activo y sin permiso de exportación (no debe haber hoja *Ciclo*), activar el permiso (sí debe aparecer) y borrar (no deben quedar campos `cyc`).
- **Criterio de éxito:** las 3 comprobaciones pasan automáticamente.

#### P0-3. Riesgo de llenar el almacenamiento
- **Problema:** con un uso intenso, el límite se alcanzaría en unos 4–5 años, y a partir de ahí los guardados fallarían.
- **Solución:**
  - Compactar las series quitando campos redundantes, como `tech:'normal'`.
  - Mostrar un medidor de espacio en Más.
  - Avisar al 75 % y recomendar una copia de seguridad.
  - La migración a IndexedDB queda como P2.
- **Valor:** evita pérdida de datos a largo plazo.
- **Componentes:** `app.js` (carga y guardado).
- **Dependencias:** P0-1.
- **Riesgo de regresión:** bajo, porque la lectura asume `normal` cuando falta el campo.
- **Prueba:** medir el tamaño antes y después de compactar, y comprobar que las técnicas especiales se conservan.
- **Criterio de éxito:** el tamaño baja al menos un 10 %, el medidor aparece y no se pierde ningún dato.

### P1: alto impacto

#### P1-1. Running: registro real
- **Problema:** no se puede registrar una carrera mientras se corre.
- **Solución:**
  - **Durante la carrera:** pantalla de carrera con GPS del teléfono (geolocalización del WebView y permiso nativo de ubicación), con distancia, tiempo, ritmo actual y medio, y parciales por km.
  - **Filtro de precisión:** se descartan puntos con más de 25 m de error o saltos de más de 12 m/s.
  - **Guía por voz:** con el `TextToSpeech` nativo de Android, mediante un puente.
  - **Si la app se cierra:** la carrera se recupera.
  - **Récords:** 1K, 5K, 10K, 21K y 42K, más la carrera más larga.
  - **Integración con relojes y apps:** importación y exportación de archivos **GPX**, que Garmin, Strava y Coros exportan.
- **Valor:** el corredor registra y ve sus parciales sin otra app.
- **Componentes:** nuevo `running.js`, `MainActivity.java` (permiso de ubicación y TTS), `AndroidManifest.xml`, `index.html`, `styles.css`.
- **Dependencias:** P0-1.
- **Riesgo de regresión:** medio en la parte nativa. Se compila y se verifica con aapt.
- **Prueba:** recorrido GPS simulado en Playwright de 3.2 km con ruido y un punto erróneo, más un GPX de muestra.
- **Criterio de éxito:** la distancia queda dentro de ±3 %, el punto erróneo se descarta, hay 3 parciales, el récord de 1K queda guardado, el GPX importado produce la misma distancia y la carrera se recupera tras recargar.
- **Limitación:** con la pantalla apagada, el WebView deja de recibir GPS. Se mantiene la pantalla encendida durante la carrera, y el servicio nativo en primer plano queda en P2.

#### P1-2. Running: planes y recomendaciones
- **Problema:** no hay ningún plan de running.
- **Solución:**
  - **Planes progresivos:** Empezar a correr (caminar y correr), 5K, 10K, 21K y 42K. Se generan según la fecha de la carrera y los días disponibles, con un aumento máximo del 10 % semanal, una semana de descarga cada 4 y reducción de volumen antes de la carrera.
  - **Siguiente sesión:** con su objetivo y su estructura por bloques, que la voz va anunciando.
  - **Planificación de carrera:** predicción del tiempo con rango (fórmula de Riegel a partir de tu mejor esfuerzo reciente) y ritmo objetivo por km.
  - **Coordinación con la fuerza:** avisa si una sesión dura cae junto a un día de pierna.
- **Valor:** el corredor sabe qué hacer hoy y por qué.
- **Componentes:** `running.js`, `data.js` (plantillas), `coach.js` (chequeo).
- **Dependencias:** P1-1.
- **Riesgo de regresión:** bajo.
- **Prueba:** generar los 5 planes, comprobar la regla del 10 % y la descarga, la predicción de Riegel con un caso conocido y el aviso de coordinación.
- **Criterio de éxito:** ninguna semana sube más del 10 % salvo la semana 1, y la predicción para un 5K de 25:00 da un 10K de unos 52:07.

#### P1-3. Motor de misiones unificado
- **Problema:** las misiones están dispersas y algunas premian el exceso.
- **Solución:**
  - Una tarjeta **"Misiones de hoy"** en Inicio con fuerza, running, hábito y recuperación. Cada misión trae objetivo, criterio de éxito y la razón.
  - Si el chequeo pide reducir, la misión cambia a una alternativa de recuperación.
  - Quitar "Modo bestia" y el logro de volumen.
- **Valor:** cada entreno suma a una meta clara, sin incentivar el sobreentrenamiento.
- **Componentes:** `journey.js`, `app.js`, `coach.js`.
- **Dependencias:** P1-2.
- **Riesgo de regresión:** bajo.
- **Prueba:** misiones con chequeo verde y rojo, y misión de running según el plan.
- **Criterio de éxito:** con el plan en rojo no aparece ninguna misión de progreso, y cada misión muestra el porqué.

#### P1-4. Ciclo: lo registrado frente a lo estimado
- **Problema:** la fase y la próxima regla parecen hechos, cuando son estimaciones.
- **Solución:**
  - Etiquetas "registrado" y "estimado" en la tarjeta y en el día.
  - En la vista de cada día se separa lo registrado de lo estimado.
  - El chequeo usa el ciclo solo con permiso.
- **Valor:** se transmite bien la incertidumbre.
- **Componentes:** `cycle.js`, `coach.js`.
- **Dependencias:** P0-2.
- **Riesgo de regresión:** bajo.
- **Prueba:** comprobar las etiquetas, y que sin permiso el chequeo ignora los cólicos.
- **Criterio de éxito:** ambas comprobaciones pasan.

#### P1-5. Gamificación sana
- **Problema:** el nivel es solo global, no hay ruta para volver tras una pausa y no hay resumen mensual.
- **Solución:**
  - Niveles por actividad (fuerza y running).
  - **"Bienvenido de vuelta"** tras 10 días o más sin moverte: 2 semanas de regreso suave, sin culpa ni rachas.
  - Resumen del mes en Historia.
  - Hitos de running: primer 5K, carrera más larga y récords.
- **Valor:** retención sin ansiedad.
- **Componentes:** `journey.js`.
- **Dependencias:** P1-1.
- **Riesgo de regresión:** bajo.
- **Prueba:** simular una pausa de 14 días, revisar niveles con datos de ambos tipos y el resumen del mes.
- **Criterio de éxito:** aparece la tarjeta de regreso y los niveles se calculan correctamente.

#### P1-6. Experiencia de uso y accesibilidad
- **Problema:** el running no tiene lugar propio, hay botones pequeños, no se respeta reducir movimiento y faltan etiquetas accesibles.
- **Solución:**
  - Entreno con un selector **Fuerza | Running**.
  - Botones de al menos 40 px.
  - Respetar `prefers-reduced-motion` (sin confeti ni brillos).
  - Agregar `aria-label` a los botones de solo icono.
  - Estados vacíos claros en running.
- **Valor:** un producto coherente que cualquiera puede usar.
- **Componentes:** `app.js`, `styles.css`, `running.js`.
- **Dependencias:** P1-1.
- **Riesgo de regresión:** bajo.
- **Prueba:** visual y medición de tamaños en Playwright.
- **Criterio de éxito:** ningún botón interactivo de los steppers mide menos de 40 px.

### P2: evolución posterior

Documentado en este archivo, sin implementar en la 12.0:

- **Servicio nativo de ubicación en primer plano:** para correr con la pantalla apagada. Requiere `FOREGROUND_SERVICE_LOCATION`, una notificación persistente y pruebas en un dispositivo real.
- **Health Connect y relojes (Garmin, Coros, Polar):** requieren SDK o API con credenciales, revisión de permisos de Google y la app de Health Connect. Mientras tanto, la integración disponible es el **GPX**.
- **Migración de datos a IndexedDB:** elimina el límite de 5 M caracteres.
- **PIN o huella para el módulo de ciclo.**
- **Zonas de frecuencia cardiaca:** requieren un sensor, y no se inventan.
- **Música y atenuación de audio** durante la guía por voz.

---

## Resultados de la 12.0 (verificados)

Cada bloque se cerró solo después de pasar sus pruebas propias y las pruebas de regresión de las versiones anteriores, en Chromium headless a 393×851.

| Bloque | Mejora | Evidencia |
|---|---|---|
| 1 · P0-1 | Guardados agrupados | `logSet`: **200 → 15 ms** con 13,345 series. 1 serialización por acción. Los datos persisten al recargar justo después de una acción. |
| 1 · P0-3 | Compactación y medidor | **−16 %** de almacenamiento. Las 60 técnicas especiales de la prueba se conservan. Medidor en Más y aviso al 75 %. |
| 2 · P0-2 | Privacidad del ciclo | Consentimiento antes de activar, también para quien ya lo tenía activado. Excel sin hoja *Ciclo* por defecto y con ella al permitirlo. La copia de seguridad pregunta. El borrado deja 0 campos `cyc`. El chequeo ignora los cólicos sin permiso. |
| 2 · P1-4 | Registrado frente a estimado | Etiquetas "fase estimada", "estimación" y "registrado" en la tarjeta, el registro del día y el calendario. |
| 3 · P1-1 | Running con GPS | Recorrido simulado de 3.2 km con ruido: **error de 0.8 %**. Parciales de 5:32 frente a 5:33 reales. Se descartan 11 puntos imprecisos y un salto de 250 m. La carrera se recupera tras recargar. El GPX importado da la misma distancia. Se exportó un GPX de 576 puntos. Se verificó que `watchPosition` recibe la ubicación real del navegador. |
| 4 · P1-2 | Planes y predicción | 5 planes. **Ninguna semana completa sube más del 10 %**, ni en la meta ni en la suma real de sesiones. Hay descargas y reducción previa. Riegel: 5K en 25:00 da un 10K de 52:07. Sesión guiada de 9 bloques que avanza por tiempo. Misión evaluada. Aviso de coordinación entre fuerza y running. |
| 5 · P1-3/5 | Misiones y regreso | Con el chequeo en rojo no hay ninguna misión de progreso, solo de recuperación. Regreso suave tras 16 días: meta de 2 días y sesión reducida. Niveles de fuerza y running. Resumen del mes. Ya no se premia el exceso. |
| 6 · P1-6 | Accesibilidad | Todos los controles de la sesión miden al menos 40 px. Ningún botón de solo símbolo queda sin `aria-label`. Sin confeti con *reducir movimiento*. |

## Archivos modificados

- **Nuevos:**
  - `assets/www/running.js`: GPS, voz, parciales, récords, GPX e historial.
  - `assets/www/runplan.js`: planes, predicción, misiones y coordinación.
  - `assets/www/missions.js`: misiones de hoy, regreso, niveles y resumen mensual.
- **Modificados:**
  - `assets/www/app.js`: guardado, compactación, selector Fuerza | Running, accesibilidad, integración y consentimiento heredado.
  - `assets/www/cycle.js`: consentimiento, permisos, borrado y etiquetas.
  - `assets/www/coach.js`: nota de coordinación y ciclo con permiso.
  - `assets/www/journey.js`: carreras en días activos, niveles y resumen.
  - `assets/www/export.js`: hoja de Carreras y ciclo con permiso.
  - `assets/www/styles.css`
  - `assets/www/index.html`
- **Nativo:**
  - `src/.../MainActivity.java`: permiso de ubicación para la geolocalización del WebView y `TextToSpeech` mediante un puente.
  - `AndroidManifest.xml`: ubicación precisa y aproximada.

## Limitaciones conocidas

- **Sin prueba en dispositivo:** nada de esto se ha probado en un teléfono real. El GPS y la voz se verificaron en el navegador y con datos simulados, y la parte nativa compila y declara sus permisos (comprobado con `aapt2 dump permissions`).
- **GPS con pantalla apagada:** no funciona, porque el WebView deja de recibir ubicación. La app mantiene la pantalla encendida durante la carrera. La solución es un servicio nativo en primer plano (P2).
- **Relojes y Health Connect:** la integración disponible es el GPX. La conexión directa requiere SDK, credenciales y revisión de permisos (P2).
- **Predicción de carrera:** es una estimación con fórmula (Riegel) a partir de tus mejores tramos recientes. Sin carreras con GPS o GPX no se muestra.
- **Límite de almacenamiento:** sigue existiendo, aunque se redujo y se vigila. La migración a IndexedDB es P2.

---

## 13.0 · Modo Ella 🎀 y corrección de desbordes (verificado)

### Bug: pantallas que se salían por los lados
- **Causa:** con letra grande o "tamaño de pantalla" aumentado en Android, la tira de resumen de Inicio (peso "88.0 kg · media 7 d") medía unos px más que la pantalla. El WebView ensanchaba la página y todo, incluida la hoja "¿Cómo llegas hoy?", quedaba corrido y cortado. Además, las rejillas `repeat(n, 1fr)` se estiraban con palabras largas ("Excelente").
- **Solución (styles.css):**
  - Las 40 rejillas pasan a `minmax(0, 1fr)`.
  - Los hijos de grid y flex llevan `min-width: 0`, y los textos cortos tienen elipsis.
  - Tablas y palabras largas hacen salto de línea.
  - La hoja (`.modal`) nunca supera `100vw`.
  - `html, body` llevan `overflow-x: clip`.
- **Prueba (ovf.mjs):** recorre las 5 pestañas, las 8 vistas de Progreso, Running, la sesión y 5 hojas (chequeo, acciones rápidas, técnica, consentimiento, plan de running), y comprueba que ningún elemento pase del borde.
  - Anchos de 300, 320, 360 y 393 px, con letra al 130 %, 140 % y 150 %, en modo clásico y rosa.
  - Antes: 13 px de desborde en Inicio a 300 px. Ahora: 0 en todos los casos.

### Modo Ella
Un botón en Más → Apariencia y en el paso 1 de la bienvenida, con vista previa al instante.
- **Colores (`look: 'rosa'`):**
  - Paleta rosa y blanco y una variante "rosa noche" para el tema oscuro.
  - Logo rosa/lila (`img/logo-rosa.png`, generado del original), con la barra de estado del mismo color.
  - Hero con corazones en lugar del triángulo naranja, botones redondeados y confeti con corazones.
  - Mapa muscular, gráficas e insignia de récord usan la paleta del tema (antes los colores estaban fijos en el código).
- **Perfil de mujer (`sex: 'f'`):**
  - Textos en femenino ("Agotada", "Estás lista", "descansa tranquila"...).
  - Emojis de persona en versión mujer (🏋️‍♀️ 🏃‍♀️ 🧘‍♀️), y 💪 → 💖, 🏆 → 👑, 🔥 → ✨.
  - Niveles de fuerza con referencias para mujer: banca 0.5/0.75/1.0×, sentadilla 0.75/1.25/1.75×, peso muerto 1.0/1.5/2.0×, press militar 0.35/0.55/0.75×.
  - Puntaje de fuerza ajustado: ~60 % de la referencia de hombre en tren superior, 75–80 % en inferior.
  - El Excel "para IA" dice "mujer".
  - Invitación suave y descartable al módulo del ciclo, que nunca se activa sin consentimiento.
- **Nueva rutina "Glúteo y tonificación · 4 días":** se sugiere al activar el modo si aún no hay entrenos.
- **Ajustes independientes:** colores (Rosa/Logo), claro/oscuro, y textos y referencias (Mujer/Hombre). Apagar el botón vuelve al modo clásico.

### Archivos
- Nuevo `ella.js`.
- Modificados: `app.js` (tema, Apariencia, bienvenida, niveles, observador de textos, confeti, colores), `data.js` (cutsF, rutina gluteo), `strength.js` (STR_FEM, colores), `export.js`, `index.html`, `styles.css`, `AndroidManifest.xml` (13.0 / 17).
- Nueva imagen `img/logo-rosa.png`.

### Verificación
- `v20.mjs`: bienvenida, Inicio, chequeo, Progreso, Apariencia, rosa noche y apagado, sin errores.
- Regresión v9–v19, persist, quota y audit: sin errores.
- Rendimiento con 2 años de datos en modo rosa: pestañas en 12–117 ms, guardar una serie en 19 ms.

### Limitaciones
- El ícono del lanzador de Android sigue siendo el del logo original. Cambiarlo al vuelo requiere un `activity-alias` nativo y reiniciar el lanzador.
- Las fotos y animaciones de técnica de los ejercicios vienen de una base pública y no se cambiaron.
- No probado en un teléfono real.

---

## 14.0 · Planet Fitness México y caminadora (verificado)

Fuente: informe "Planet Fitness México: caminadoras y catálogo completo de máquinas". Solo se usó lo que el informe respalda, con su nivel de confianza.

### Caminadora (sin GPS) — `treadmill.js`
- **Selector en Running:** "📡 Calle (GPS) | 🏃 Caminadora". Lo respetan todas las formas de empezar: libre, sesión del plan y recomendación.
- **Entrenamientos guiados:**
  - Caminadora libre.
  - Intervalos 6 × 1 min.
  - Colinas 6 × 2 min (solo cambia la inclinación).
  - Caminata inclinada 12-3-30.
  - Caminata activa.
  - Las velocidades se escalan con tu trote cómodo: el que sale de tus carreras recientes (zonas de ritmo) o uno que fijas tú.
  - Las sesiones del plan se traducen a km/h, incluido el ritmo tempo y el de intervalos.
- **Pantalla en vivo:**
  - Velocidad e inclinación con botones de 44 px, limitadas a los rangos de la Matrix Endurance (0.8–20 km/h, 0–15 %; modelo probable, marca confirmada).
  - Distancia = velocidad × tiempo, más parciales por km, metros subidos y aviso por voz en cada cambio ("Pon 10.4 km/h y 1 % de inclinación").
- **Al terminar:** "¿Qué marca la consola?" para corregir distancia y minutos con la medida real de la banda. Si la corrección pasa del 2 %, se descartan los parciales calculados.
- **Recuperación:** la sesión se recupera si se cierra la app, sin inventar minutos (máximo 5 s por intervalo).
- **Récords:** las sesiones de caminadora no cuentan, porque cada banda mide distinto. Tampoco exportan GPX.

### Tu Planet Fitness — `pf.js`
- **Ubicación:** Más → Dónde entrenas → "Tu Planet Fitness" (si tu gimnasio es Planet Fitness).
- **Contenido de la hoja:**
  - Sucursal y membresía Classic / Black Card.
  - 33 equipos en 4 secciones: fuerza, peso libre/poleas/circuito, cardio y spa Black Card.
  - Cada equipo lleva su etiqueta: Confirmado en México, Probable o No verificado en MX.
- **Marcar "No hay":**
  - En una máquina, sus ejercicios quedan fuera y las rutinas usan sustitutos con la lógica existente. Ejemplo: sin prensa, la Prensa 45° se cambia por Sentadilla en Smith.
  - En Smith, poleas o mancuernas, se actualiza el equipo.
  - Solo aplica cuando entrenas en Planet Fitness.
- **Black Card:** con el chequeo bajo, la misión de recuperación y la recomendación sugieren HydroMassage o sillón de masaje, aclarando que no sustituye el sueño.
- **Nuevas actividades:** Elíptica, Escaladora, Remo (con distancia) y Circuito 30 min.

### Archivos
- Nuevos: `treadmill.js`, `pf.js`.
- Modificados: `running.js` (ganchos de caminadora, selector, historial), `app.js` (hasEquip, Más), `coach.js`, `missions.js`, `data.js` (actividades), `index.html`, `styles.css`, `AndroidManifest.xml` (14.0 / 18).

### Verificación
- **v21.mjs, con reloj simulado:**
  - En intervalos, la distancia calculada coincide con la teórica (3,206.7 m) y salen 3 parciales.
  - Los segmentos cambian la velocidad (6.8 → 10.4 → 6.4 km/h) y la pausa no suma distancia.
  - La sesión se recupera tras recargar y la corrección con la consola funciona (6.10 km guardados).
  - No afecta los récords; el tempo del plan sale a 9.2 km/h y el modo calle sigue usando GPS.
  - Prensa marcada "No hay" deja fuera sus 2 ejercicios con sustitutos, sin afectar otros gimnasios. Smith "No hay" quita y devuelve el equipo.
  - Black Card sugiere spa y aparecen las 4 actividades nuevas.
- **Desborde con letra al 140–150 %** (incluidas la hoja PF, la caminadora y el formulario de actividades): 0 px.
- **Regresión v9–v20 y persist:** sin errores.

### Limitaciones
- El modelo exacto de caminadora en PF México no está confirmado (el informe lo marca como "probable").
- La app no se conecta a la consola Matrix: no hay API pública, y el Bluetooth o Apple Watch depende de la consola. La distancia se confirma a mano.
- El catálogo es del informe; la disponibilidad real se marca por sucursal.

---

## 15.0 · Retos de peso corporal y rutina "Héroe ágil" (verificado)

Fuente: informe "El entrenamiento de Tom Holland para Spider-Man (2016–2026): qué está confirmado y qué no". Solo se usó lo que el informe da por confirmado, y se aplicaron sus propias recomendaciones: copiar la estructura y no el volumen, mantener el cardio, no seguir dietas extremas y no hacer acrobacia sin supervisión.

### Retos (`retos.js`)
- **Ubicación:** Entreno → Fuerza → "Retos de peso corporal".
- **Cindy:** AMRAP de 5 dominadas, 10 flexiones y 15 sentadillas.
  - Duración de 10, 12, 15 o 20 min; por defecto 12, como recomienda el informe.
  - Botón grande "+1 ronda" con deshacer, cuenta regresiva y avisos por voz (mitad del tiempo, último minuto, "¡Tiempo!").
  - Al final pregunta las repeticiones extra de la ronda incompleta (0–29).
- **Escalera (Duffy Gaver):** la ronda n son n dominadas, 2n fondos, 3n flexiones, 4n abdominales y 5n sentadillas, subiendo hasta el tope y bajando a 1.
  - Topes de 3, 5, 8 o 10; por defecto 5 (375 repeticiones). La versión de 10 son 1,500 repeticiones en 19 rondas, igual que en el informe.
  - Se marca "✓ Ronda lista" y cuenta el tiempo. Si la terminas antes, se guarda como intento parcial y no cuenta como marca.
- **Variantes de dominada:** estrictas, asistidas o remo invertido.
- **Marcas personales:** solo se comparan entre el mismo reto, duración/tope y variante. Una marca nueva genera un evento en el historial y confeti.
- **Referencia de Tom Holland:** sus 27 rondas se muestran como contexto, no como meta.
- **Pantalla bloqueada:** tocar fuera no cierra el reto, y la pantalla se queda encendida.
- **Registro:** cada reto cuenta como actividad ("Reto peso corporal") y hay una hoja "Retos" en el Excel.

### Rutina "Héroe ágil · inspirada en Tom Holland"
- **Circuito de fuerza de Ashwell, 2 veces por semana:** peso muerto ×8, press inclinado ×10, elevaciones de piernas ×15 y fondos lastrados ×12, en 5 rondas con 30 s de descanso.
- **Un día de peso corporal con lastre opcional.**
- **Cardio de 20–30 min.**
- **Reto semanal.**
- **Pesos:** la descripción aclara que su peso muerto era a 2× su peso corporal y que tú empiezas con el peso que te permita 8 repeticiones limpias. El coach de cargas hace el resto.

### Ficha "Cómo entrena Tom Holland: lo confirmado"
- **Fases** de 2008 a 2026.
- **Qué copiar:** estructura, cardio, porciones con la mano (2 puños de cada grupo) y creatina.
- **Qué no:** 500 kcal al día con 16 km de carrera, mortales sin progresión y macros inventados.
- **Aviso** de que no hay afiliación con Marvel, Sony ni el actor.

### No incluido (y por qué)
- **Circuito HIIT con mancuernas (bear crawl, thrusters, remo renegado):** el informe dice que su atribución por película es contradictoria, y esos ejercicios no existen en el catálogo con foto y técnica.
- **EMS y máscara de altitud:** requieren equipo, y el informe no aporta evidencia de beneficio.
- **Acrobacia:** el informe la desaconseja sin entrenador.

### Verificación
- **v22.mjs, con reloj simulado:**
  - Cindy de 10 min con 12 rondas + 7 se guarda como marca, genera su actividad y su evento, y el deshacer funciona.
  - Un segundo intento peor no cuenta como marca, y otra variante cuenta por separado.
  - La escalera hasta 3 hace las rondas 1-2-3-2-1 y se completa.
  - Una escalera parcial no cuenta como marca, y tocar fuera no cierra el reto.
  - Los 6 ejercicios de la rutina existen y la ficha no desborda.
- **Desborde** a 320 y 393 px con letra al 140 %: 0 px.
- **Regresión v9–v21 y persist:** sin errores.

---

## 16.0 · Salir (⬅️) y reiniciar (↺) una sesión sin descartar ejercicio por ejercicio (verificado)

**Problema:** al empezar un entreno de rutina (p. ej. "Héroe ágil · inspirada en Tom Holland"), los ejercicios ya vienen cargados. Para cancelar, había que bajar hasta el final y tocar "Descartar sesión" con confirmación. Para empezar de nuevo, había que reiniciar ejercicio por ejercicio.

**Solución (`app.js`, `styles.css`):**
- **⬅️ en la cabecera de la sesión:** sale y borra la sesión al instante, sin diálogo. Borra sus series y los récords que generaron.
- **↺ en la cabecera:** reinicia la misma rutina desde cero. Borra las series, quita los ejercicios añadidos, deshace las metas de series cambiadas y los cambios de ejercicio, y reinicia el reloj. Las adaptaciones automáticas a tu equipo y molestias se recalculan. Se conservan el plan del chequeo, la versión corta y el lugar (gym/casa/hotel).
- **Red de seguridad:** ambos muestran el aviso "Sesión borrada (N series) · Deshacer" o "Sesión reiniciada · Deshacer" durante 6 s. Deshacer restaura la sesión exacta: series, récords, extras y metas.
- **"Descartar sesión" al final:** ahora hace lo mismo que ⬅️.
- **Botón Atrás de Android:** sigue llevando a Inicio sin borrar nada, para poder consultar algo a mitad del entreno.

**Verificación (`v23.mjs`):**
- Rutina "Héroe ágil", día 1, con 2 series: ⬅️ deja 0 sesiones, 0 series y ningún diálogo.
- Deshacer devuelve las 2 series y la sesión activa.
- Con un ejercicio extra y una meta de series cambiada, ↺ deja 0 series, 4 ejercicios, meta original (5) y reloj nuevo. Deshacer lo devuelve todo (2 series, extra, meta 3).
- ⬅️ sin series muestra "Sesión cancelada".
- Al vencer el aviso y recargar, la sesión ya no existe.
- La cabecera cabe a 320 px con letra al 140 %.
- Regresión v9–v22, persist y desborde: sin errores.

---

## 17.0 · Notificaciones: recordatorios locales inteligentes

**Problema:** la app solo avisaba el fin del descanso. No recordaba el entreno, el chequeo, el peso, el agua, la proteína ni el running.

**Diseño:**
- **Local y privado:** la página arma una agenda de 7 días con tus datos (`notif.js`) y Android la dispara con AlarmManager aunque la app esté cerrada (`ReminderReceiver.java`). No hay servidor, cuenta ni datos que salgan del teléfono.
- **Solo cuando hace falta:** la agenda se recalcula cada vez que sales de la app (visibilitychange/pagehide), al abrirla y al cambiar ajustes. Si ya entrenaste, te pesaste, hiciste el chequeo o llegaste a tu meta de agua o proteína, ese aviso desaparece.
- **Tipos de aviso** (cada uno se activa por separado y con hora propia):

  | Aviso | Hora por defecto | Cuándo |
  |---|---|---|
  | Entreno del día | 18:00 | Días de tu agenda, con el nombre del día de la rutina |
  | Sesión de running | 07:00 | Días con sesión del plan; reemplaza al de fuerza |
  | Chequeo | 08:00 | Días de entreno |
  | Peso | 07:30 | Cada mañana |
  | Agua | 11:00, 15:00 y 19:00 | Solo si vas por debajo del 30/60/85 % de tu meta |
  | Proteína | 20:30 | Solo si te falta más del 30 % |
  | Compromisos | 20:00 | Si tienes uno pendiente |
  | Regreso amable | 18:00 | Uno solo por pausa, con 4+ días sin actividad |
  | Resumen semanal | Domingo 19:00 | Cada semana |
  | Ciclo | 09:00 | Apagado por defecto. Texto discreto ("Recordatorio de tu calendario"), porque se ve en la pantalla bloqueada |

- **Reglas:**
  - Nada entre 22:00 y 7:00. La hora se elige en una lista de 24 h, de 07:00 a 21:45 cada 15 min (el selector nativo del navegador cortaba el "p. m." y 18:00 se veía como "06:00").
  - Máximo 4 avisos al día, por prioridad: running/entreno > chequeo > peso > proteína > agua > compromisos.
  - Tono sin culpas ni rachas.
- **Permisos:**
  - Tarjeta única en Inicio: "Activar notificaciones" o "Ahora no". Al activarlas se pide el permiso de Android 13+.
  - En Más → Notificaciones: estado real del sistema (`areNotificationsEnabled`), botón "Abrir ajustes" si están bloqueadas, "Enviar una de prueba" y lista de los próximos 4 avisos.
- **Al tocar un aviso** se abre la pestaña que corresponde: Entreno, Nutrición, Progreso o Inicio.
- **Reinicio del teléfono o actualización de la app:** `BootReceiver` vuelve a programar la agenda guardada. Es el único receptor expuesto y solo atiende BOOT_COMPLETED y MY_PACKAGE_REPLACED. El receptor que muestra los avisos no está expuesto, así que otra app no puede hacer que Mi Progreso muestre notificaciones falsas.
- **Batería:** alarmas con ventana de 10 min (`setWindow`), sin alarmas exactas.

**Archivos:**
- Nuevos: `notif.js`, `ReminderReceiver.java`, `BootReceiver.java`.
- Modificados: `MainActivity.java` (setReminders, notifStatus, openNotifSettings, notifyNow, takeLaunchTab, onNewIntent, permiso), `AndroidManifest.xml` (RECEIVE_BOOT_COMPLETED, receptores, singleTop, 17.0 / 21), `app.js`, `index.html`, `styles.css`.

**Limitaciones:**
- Probado con un bridge de Android simulado y el reloj fijado. Falta comprobarlo en un teléfono real.
- Algunas capas de Android (MIUI/HyperOS de Xiaomi, por ejemplo) bloquean las alarmas de apps en segundo plano. Si no llegan, en Ajustes → Apps → Mi Progreso → Ahorro de batería hay que elegir "Sin restricciones" y activar el inicio automático.

**Verificación (`v24.mjs`, bridge de Android simulado, reloj fijado el miércoles 14/10 a las 06:00):**
- La tarjeta de Inicio activa los avisos y pide el permiso.
- 28 avisos programados en 7 días, 0 en horario nocturno y máximo 4 por día.
- Hoy: 7:30 peso, 8:00 chequeo, 18:00 "Hoy toca: Pierna" y 20:30 proteína.
- Tras pesarse, beber 3.5 L, comer la proteína, hacer el chequeo y entrenar, no queda ningún aviso de hoy.
- Con una sesión de running hoy, solo queda "🏃 Hoy: 5 km suaves".
- El regreso amable sale una sola vez, se conserva entre recálculos y no se repite cuando ya pasó.
- Al apagar el agua, desaparecen sus avisos; con el peso a las 09:15, el aviso se mueve a esa hora; las horas van de 07:00 a 21:45.
- "Enviar una de prueba" funciona y "Abrir ajustes" aparece cuando están bloqueadas.
- Al salir de la app se recalcula la agenda, y al tocar un aviso se abre la pestaña correcta, también si la app estaba cerrada.
- Al apagar el interruptor general, la agenda queda vacía.
- Sin errores de consola.

---

## 17.0.1 · Fácil de usar (respuesta al primer feedback de usuarios)

**Feedback recibido:** "no se siente fácil de usar", "es un laberinto", "no motiva".

**Diagnóstico (medido con una usuaria nueva, 393 px):**
- **Inicio:** 16 bloques y 1,779 px de alto. El chequeo aparecía 3 veces y había dos cosas llamadas "Retos".
- **Entreno:** para cambiar de rutina había que abrir un desplegable con nombres poco claros ("Pro Split · Get The Pump"). Para armar la propia había que elegir "Mi semana (personalizada)" en ese desplegable.
- **Selector de ejercicios:** un ejercicio a la vez, filtro en menú desplegable.

**Cambios:**
1. **Modo Ella desde Inicio.**
   - Botón 🎀 en la cabecera de Inicio: un toque activa o desactiva.
   - Al apagarlo vuelve el tema (claro u oscuro) que tenías antes.
2. **Inicio enfocado.**
   - Arriba, lo que toca hoy, con los puntos de tu semana y un mensaje de ánimo dentro de la tarjeta principal ("¡Te falta 1 para cumplir tu semana! 🔥").
   - Debajo, solo "Para hoy": comida y agua, misiones y, si aplica, tu ciclo.
   - Todo lo demás va en una sola sección plegada, "Más para ti".
   - Se quitó la tarjeta de chequeo duplicada y "Retos de la semana" pasó a llamarse "Metas de la semana".
   - Alto de 1,779 a 1,046 px.
3. **Rutinas fáciles.**
   - **Tarjeta "Tu rutina" siempre visible en Entreno:** tus días como fichas. Tocas un día y ves sus ejercicios, empiezas o editas.
   - **🔄 Cambiar rutina:** galería con nivel, días y vista previa de cada rutina, con "Usar" o "Usar y personalizar".
   - **✨ Crear mi rutina en 3 pasos:**
     - Días → enfoque de cada día (con un reparto sugerido según cuántos días eliges; en Modo Ella prioriza glúteo) → lista.
     - La app elige ejercicios que puedes hacer con tu equipo y sin cargar tus molestias.
     - Prioriza los que tienen foto y evita los de nivel avanzado.
   - **✏️ Personalizar** convierte cualquier rutina de la app en "Mi rutina" editable, asignada a tus días.
   - **Editor de la semana en una sola hoja:** cambiar el entreno de cada día, crear uno nuevo desde ahí y editar sus ejercicios.
   - **Series con botones −/+.**
4. **Ejercicios del Excel** (`ejercicios_pecho_peso_libre.xlsx`, 24 ejercicios PEC-001…PEC-024, en `pecho.js`).
   - Los 7 que ya existían conservan su nombre, para no romper el historial, y reciben la ficha del archivo. Son: press banca con barra, inclinado con barra, banca con mancuernas, inclinado con mancuernas, press de piso con mancuernas, aperturas y fondos con lastre.
   - Los 17 nuevos se suman al catálogo.
   - 15 tienen foto de inicio y final (Free Exercise DB, dominio público, recortadas a 420×280). Los otros usan pictograma: landmine, aperturas en el suelo y pullover transversal.
   - **Ficha de cada ejercicio:** zona del pecho, banco o ángulo, nivel, series × repeticiones · descanso, descripción y 💡 consejo clave. Los de nivel avanzado llevan aviso de spotter.
   - Al añadir un ejercicio se usan las series, repeticiones y descanso del archivo.
5. **Selector de ejercicios nuevo.**
   - Fichas de músculo (incluida "🆕 Pecho peso libre") y "Mi equipo" de un toque.
   - Búsqueda también en inglés.
   - Selección múltiple ("Añadir 2 ejercicios") y botón ⓘ para ver la técnica sin perder lo elegido.
6. **Guía de 4 pasos** la primera vez (también a quien ya usaba la app): Inicio, tu rutina, registrar y deshacer, y Modo Ella.
7. **Entreno:** lo secundario (series de la semana, mapa muscular, balance, técnicas) va en una sección plegada, "Tu semana y más".

**Verificación (`v25.mjs`):**
- La guía aparece y se marca como vista.
- **Inicio:**
  - 2 secciones visibles más "Más para ti" plegada con 8 dentro, 0 chequeos duplicados y 3 puntos de semana.
  - 🎀 activa rosa y femenino (con rutina de glúteo si no hay entrenos), se oculta fuera de Inicio y al desactivar vuelve el modo clásico.
- **Entreno:**
  - Tarjeta de rutina con 7 fichas y sin el desplegable viejo.
  - Tocar un día → Empezar inicia "Día 1 · Pierna".
- **Selector:** muestra los 24 de pecho con peso libre. "Añadir 2 ejercicios" añade Svend 3×10–15/60 s y aperturas inclinadas 3×10–15/75 s.
- **Ficha:** el press declinado con barra muestra 4 datos, consejo clave y foto.
- **Rutinas:**
  - La galería → glúteo → Usar funciona.
  - Personalizar crea 4 entrenos asignados a 4 días.
  - En 3 pasos con L, X y V sugiere Empuje, Jalón y Pierna, y crea 5, 5 y 6 ejercicios: todos hacibles y ninguno avanzado.
- **Editor de la semana:** lunes a descanso y martes con un entreno nuevo "Abdomen exprés" de 2 ejercicios; el botón + sube las series a 4.
- **Pie de Más:** "Mi Progreso 17.0.1".
- Desborde a 320, 360 y 393 px con letra al 130–140 %: 0 px (las tiras de días y de enfoques se desplazan de lado a propósito).
- Regresión v9–v24 y persist: sin errores de la app.
  - A esas pruebas se les agregó un paso que cierra la guía nueva tras el registro inicial. v11 y v13 ahora abren "Más para ti" antes de buscar la agenda.
  - v14 muestra un aviso de Chrome ("navigator.vibrate bloqueado sin un toque previo"). Lo provoca la vibración de un logro al dibujar Inicio justo después de recargar, sin que la prueba haya tocado la pantalla. En Android la vibración pasa por el puente nativo y no tiene esa restricción.

---

## 18.0 · Diseño de alto rendimiento

**Objetivo:** que se sienta como un entrenador personal de alto rendimiento, no como un juego infantil. Sigue la maqueta y los 5 cambios del brief del usuario.

**Paleta** (tokens en `styles.css`, capa 18.0):

| Token | Valor | Uso |
|---|---|---|
| Midnight | `#111C23` | Fondo del modo oscuro, la identidad principal y el tema por defecto |
| Performance | `#25D8D0` | Botón principal, datos y semana |
| Ivory | `#FAF7F5` | Fondo del modo claro |
| Ella | `#E94F83` | Acento del modo claro (navegación activa, línea de "Tu misión de hoy", botón Modo Ella) y color principal del Modo Ella |

**Los 5 cambios:**
1. **Menos emojis.**
   - Iconos lineales coherentes: 72 iconos de Lucide (licencia ISC, `fonts/LICENSE-Lucide.txt`) en `icons.js`.
   - `iconify()` cambia los emojis de la interfaz (títulos de sección, barras de herramientas, botones, fichas de rutina, selectores) por su icono. Lo hace al dibujar cada pantalla y en todas las pestañas.
   - Los emojis quedan en mensajes y celebraciones (avisos breves, récords).
2. **Jerarquía clara en Inicio:**
   - Una misión principal, tres indicadores (puntos, días activos, peso medio) y accesos rápidos (Peso, Agua, Comida, Registro).
   - Debajo, "Para hoy" y "Más para ti" plegado.
   - El botón flotante (+) no aparece en Inicio porque los accesos rápidos ya cubren eso.
3. **Tipografía:**
   - Inter (variable, `fonts/InterVariable.woff2`, licencia OFL) incluida en la app, así que funciona sin internet.
   - Títulos en semibold. Saludo en dos líneas: "Buenas tardes," normal y el nombre en negrita.
4. **Gamificación sobria:**
   - Sin decoraciones de corazones ni el triángulo naranja en la tarjeta principal.
   - Sin confeti al activar Modo Ella ni al crear una rutina (queda para récords y entrenos terminados).
   - Barras de un solo color y mensajes en gris.
5. **El entreno como protagonista:**
   - Tarjeta "Tu misión de hoy" con la foto del primer ejercicio del día fundida a la derecha.
   - Botón "▶ Empezar entrenamiento" en píldora turquesa.
   - Semana L–D con puntos rellenos para los días entrenados y "3 de 5 sesiones esta semana".

**Se conserva:** el turquesa, la identidad de Modo Ella (ahora ivory + rosa), la navegación inferior y el registro de la semana.

**Archivos:**
- Nuevos: `icons.js`, `fonts/InterVariable.woff2`, `fonts/LICENSE-Inter.txt`, `fonts/LICENSE-Lucide.txt`.
- Modificados: `styles.css` (capa 18.0), `app.js` (misión, indicadores, accesos, saludo, iconos al dibujar), `facil.js` (semana de 7 días, indicadores, botón Ella con icono), `index.html`, `AndroidManifest.xml` (18.0 / 23).

**Verificación (`v26.mjs`):**
- Inicio en oscuro, claro y Modo Ella, Entreno y Más.
- Inter cargada.
- Ningún emoji en la interfaz de las 5 pestañas, según el recorrido de `v26c`.
- Sin errores de consola.
- **Desborde:** a 320, 360 y 393 px con letra al 130–150 %, en clásico y rosa, da 0 px. El botón de la misión y el texto de la semana bajan de línea solo cuando no caben.
- **Regresión v9–v26 y persist:** sin errores de la app.
  - v11 y v15 abrían "Registrar" con el botón + de Inicio, que ahora está oculto; usan la misma hoja de Registro.
  - v13 abría el chequeo desde el recuadro de Inicio, que ya no existe; el chequeo sigue en Entreno ("Chequeo de hoy") y en las misiones.
  - v14 conserva el aviso de Chrome sobre `navigator.vibrate` explicado en la 17.0.1.

---

## 19.0 · Arquitectura de producto: un camino claro

**Problema (del usuario):** la app tenía muchas funciones que competían por la atención. Alguien nuevo no entendía en cinco segundos qué puede hacer, qué debería hacer ahora ni qué consigue si lo hace.

**Tres niveles:**

| Nivel | Dónde | Contenido |
|---|---|---|
| 1 · Lo que debo hacer ahora | **Hoy** | Tu objetivo en una línea ("Objetivo: bajar a 81 kg · te faltan 7 kg"), una sola misión con un solo botón y **qué vas a conseguir** al hacerla ("Al terminar: completas 3 entrenos y desbloqueas tus récords"). Debajo, la semana. Todo lo demás va en "Más de hoy", plegado. |
| 2 · Lo que necesito para avanzar | **Plan** | Tu plan del día, tu rutina (días, cambiar, personalizar, crear en 3 pasos) y el registro de la sesión. |
| 3 · Lo que quiero explorar | **Explorar** | Nutrición, estadísticas, running, retos, ejercicios, otras actividades y ajustes. |

**Qué salió de la primera vista de Hoy:** los tres indicadores, los cuatro accesos rápidos (el registro rápido queda en el botón +) y el aviso de notificaciones (ahora se ofrece después del primer entreno: "¿Te aviso para el siguiente entreno?").

**Navegación:** Hoy · Plan · (Nutrición) · Progreso · Explorar.
- **Principiante:** 4 pestañas. Nutrición vive en Explorar porque no es lo primero que necesita para empezar.
- **Avanzado:** 5 pestañas, porque ahí nutrición es una necesidad propia y diaria.

**Dos experiencias.** Se eligen en la bienvenida ("¿Cuánta guía quieres?") y se cambian en Explorar → "Tu experiencia".

- **Principiante:**
  - **Rutina adecuada:** no se le pide elegir entre rutinas que no conoce. La app arma cuerpo completo para sus días (torso/pierna o glúteo con 4 o más), con su equipo y sus molestias, a 3 series. Si empieza desde cero (etapa 1), le da "Primeros pasos".
  - **Primer día:** si aún no tiene entrenos, Hoy nunca muestra "Descanso". La misión es **"Tu primer entreno"**, sea el día que sea.
  - **Tu camino:** primer entreno → 3 entrenos → semana cumplida → primer récord → 10 entrenos. Cada hito dice qué desbloquea, y el último propone el modo avanzado.
  - **Plan:** solo el plan del día, la rutina y el chequeo, sin barra de herramientas, retos ni análisis semanales.
  - **Progreso:** "Resumen" con entrenos totales, semana, kg desde el inicio y tus mejores marcas (se desbloquean con 3 entrenos), más Peso y Fotos. Logros aparece al desbloquear el hito de 3 entrenos.
  - **Estadísticas completas:** se piden desde Explorar o Progreso y ofrecen pasar a avanzado.
- **Avanzado:** todo lo anterior a la vista: personalizar rutinas, progresión por ejercicio, tendencias, récords, variables (series, RIR, técnicas) y las 8 vistas de Progreso.
- **Quien ya usaba la app:** se le asigna avanzado si tiene 5 o más entrenos, rutina propia o etapa 3 o más; si no, principiante. Lo puede cambiar en un toque.

**Corrección incluida:** desde la 18.0 el `<body>` lleva `data-tab`. El código que ocultaba la pestaña Nutrición tomaba "el primer elemento con data-tab=food", que en Nutrición era el propio `<body>`, y dejaba la página en blanco. Ahora se busca solo dentro de la barra de navegación.

**Archivos:**
- Nuevo: `ruta.js` (niveles, hitos, objetivo, resultado de la misión, Explorar, Progreso de principiante, rutina de inicio).
- Modificados: `app.js` (Hoy, Plan, Progreso, Explorar, navegación, bienvenida), `facil.js` (guía nueva), `notif.js`, `icons.js`, `index.html` (Hoy, Plan, Explorar), `styles.css` (capa 19.0), `AndroidManifest.xml` (19.0 / 24).

**Verificación:**
- **`v27.mjs`:**
  - La bienvenida propone principiante.
  - **Hoy:** 4 pestañas; la primera vista es objetivo + misión + Tu camino; sin indicadores ni accesos rápidos; "Más de hoy" plegado.
  - **Plan:** sin barra de herramientas ni análisis.
  - **Progreso:** Resumen, Peso y Fotos, con marcas bloqueadas.
  - **Explorar:** Nutrición abre su pestaña y Estadísticas ofrece pasar a avanzado.
  - **Con 3 entrenos:** se cumplen 3 hitos, aparecen las mejores marcas y la pestaña Logros.
  - **En avanzado:** 5 pestañas, Plan completo y las 8 vistas de Progreso.
- **`v27b`:**
  - Una principiante recibe cuerpo completo L/X/V con 6 ejercicios a 3 series.
  - El aviso de notificaciones no aparece antes del primer entreno.
  - Quien elige avanzado ve 4 rutinas para elegir y se le guarda la elegida (tp4).
- **`v27c`:** un jueves sin entrenos, Hoy muestra "Tu primer entreno · Cuerpo completo", y Empezar abre la sesión de 6 ejercicios.

---

## 20.0 · Los datos se convierten en decisiones

**Objetivo:** pasar de un diario de gimnasio a un entrenador. Cada dato que la persona registra se usa para responder tres preguntas: *esto hiciste, esto has mejorado y este es tu siguiente objetivo*.

**1. Datos → decisiones (`decide.js`):**
- `exStory(ejercicio)` agrupa el historial por sesión y devuelve:
  - **Esto hiciste:** la última sesión (series y mejor serie).
  - **Has mejorado:** el cambio desde la primera sesión, en % de fuerza estimada (1RM) o en reps si es con peso corporal. Distingue "estable" y "día bajo" sin culpa.
  - **Siguiente objetivo:** la sobrecarga progresiva que ya existía (`suggestion`, con RIR y rango de reps), con una alternativa y el porqué. Si hay estancamiento, propone cambiar el estímulo.
- **Dónde se ve:**
  - **Hoy:** debajo del botón, "Objetivo clave: Sentadilla en Smith 22.5 kg × 10 (la última vez 20 kg × 12)".
  - **Sesión:** cada ejercicio muestra su objetivo y lo deja precargado en peso y reps.
  - **Pantalla final:** comparación con la vez anterior y los objetivos del siguiente entreno.
  - **Progreso (principiante):** "Tus ejercicios" con la historia completa de cada uno. Ya no hay que esperar 3 entrenos para verlo.

**2. Tu camino con significado:** son 4 etapas en orden, cada una desbloquea la siguiente y la recompensa es la prueba con tus números.

| Etapa | Meta | Prueba que se muestra |
|---|---|---|
| Primer entreno | Completar la primera sesión | "Punto de partida medido en N ejercicios" |
| Dominar tu rutina | Entre 3 y 6 sesiones (2 por cada tipo de entreno) con ≥ 80 % de las series | "N sesiones completas · haces el X % de tus series" |
| Superar un récord | Superar la marca de inicio en cualquier ejercicio | "Sentadilla en Smith: 20 kg × 12 → 25 kg × 10 (+19 %)" |
| Construir consistencia | Cumplir la meta semanal 4 semanas seguidas | "4 semanas seguidas cumpliendo tu plan" |

- Al completar las 4 se ofrece (sin presionar) el modo avanzado.
- Sustituye a los 5 hitos de la 19.0, que eran conteos.

**3. Primer entreno guiado (principiante):**
- Ejercicios numerados y en orden; solo uno abierto a la vez.
- Foto animada (inicio/final), "Cómo se hace" en 3 pasos y el error a evitar, sin tener que abrir otra pantalla.
- **Primera vez:** "Elige un peso con el que hagas 12 reps y te sobren 2–3. Si dudas, empieza ligero."
- **Después:** "Tu objetivo: 22.5 kg × 10", precargado.
- **Registro mínimo:** peso, reps y "¿Cómo se sintió?" con tres opciones (Fácil / Bien / Al límite), que se guardan como RIR 4 / 2 / 0. Desaparecen el contador de series iguales, la meta ±, la barra "contra tu última vez", el chequeo previo y el selector de lugar.
- "Serie 1 de 2: hazla y anota lo que lograste"; al guardar empieza el descanso con su duración explicada.
- **Cuándo terminaste:** aparece una tarjeta "Terminaste todos los ejercicios" y el botón cambia a "Terminar y ver mi resultado".

**4. Pantalla final:**
- Título según lo que pasó: "Primer entreno completado", "Superaste tu marca", "Mejoraste respecto a la última vez" o "Entrenaste con inteligencia".
- Tiempo, series y ejercicios.
- Si se completó una etapa, su prueba y la meta de la siguiente.
- "Esto hiciste y esto cambió" ejercicio por ejercicio.
- "Tu siguiente objetivo": cuándo (p. ej. "Lunes · Cuerpo completo") y los pesos de los 3 primeros ejercicios.

**5. Los cuatro riesgos señalados:**
- **Misión en día de descanso:**
  - Se quitó la regla de la 19.0 que forzaba a entrenar.
  - Ahora la misión es "Descanso activo": caminar, movilidad y dormir, más cuándo es el próximo entreno.
  - Si aún no ha entrenado nunca, la misión es "Prepárate", con "Mira tus ejercicios" para ver cómo se hacen.
  - "Entrenar hoy de todos modos" queda como enlace secundario.
- **Rutinas automáticas:** además de los días, ahora usan:
  - **Tiempo por sesión:** de 3 a 6 ejercicios, y se recorta si la estimación pasa del tiempo.
  - **Experiencia:** 3 series en básicos y 2 en accesorios al empezar.
  - **Objetivo:** reps y descansos según definición, volumen o mantenimiento.
  - **Recuperación:** pregunta nueva en la bienvenida, "¿Cómo duermes y te recuperas?"; si es "Mal", una serie menos.
  - **Equipo y molestias.**
  - En Plan se ve **"Por qué esta rutina"** con cada variable aplicada, y el botón "Ajustar a mi tiempo y recuperación" rehace la rutina (con Deshacer).
- **Exceso de recompensas:**
  - Mensajes de la sesión sobrios: "Serie 2 de 3 hecha", "Completado".
  - Sin confeti al completar un ejercicio, solo un pulso discreto; el confeti queda solo para récords reales.
  - Los logros ya no lanzan avisos al terminar la sesión (la pantalla final lo explica).
  - Los textos ya no usan "¡Al 1000%!".
- **Pruebas técnicas ≠ validación:**
  - La app no envía nada por internet, así que se agregó medición local: días de uso, entrenos empezados, terminados y cancelados, descansos hechos y horas hasta el primer entreno.
  - Tras los 3 primeros entrenos pregunta "¿Supiste qué hacer en cada paso?" (Sí / Más o menos / No, con comentario opcional).
  - En Explorar, "Ayúdanos a mejorar" comparte un **reporte anónimo** en JSON, sin nombre, peso, medidas, fotos ni ciclo.
  - El protocolo para probar con personas está en `docs/VALIDACION.md`.

**Archivos:**
- Nuevo: `decide.js`.
- Modificados:
  - `ruta.js`: etapas, objetivo clave, Progreso y rutina con variables.
  - `app.js`: misión de descanso, sesión guiada, mensajes, medición, bienvenida y Explorar.
  - `coach.js`: se retiró el resumen anterior.
  - `facil.js`: "Por qué esta rutina".
  - `index.html`.
  - `styles.css`: capa 20.0.
  - `AndroidManifest.xml`: 20.0 / 25.

**Verificación (`v28.mjs`), con reloj fijo:**
- **Bienvenida:** 30 min, recuperación "Mal" y definición dan cuerpo completo L/X/V con 4 ejercicios a 2 series de 10–12 y 5 razones visibles.
- **Jueves:** "Prepárate", sin botón de entrenar; se marca la recuperación.
- **Viernes:**
  - Sesión guiada: 4 tarjetas, una abierta, con "Cómo se hace" y las 3 opciones de esfuerzo, sin chequeo ni selector de lugar.
  - Al registrar todo aparece "Terminaste todos los ejercicios".
  - Pantalla final con la etapa 1 completada y objetivos para el lunes; se responde la pregunta de claridad.
- **Lunes:** "Objetivo clave: Sentadilla en Smith 22.5 kg × 10 (la última vez 20 kg × 12)", y la sesión precarga ese objetivo.
- **Progreso:** muestra la historia por ejercicio.
- **Reporte:** no contiene el nombre.
- **Ajustar a 4 días / 60 min / Bien:** da torso y pierna con 6 ejercicios a 3 series.
- **Con sesiones simuladas:** "Dominar tu rutina" exige 4 sesiones con 2 tipos de entreno, y "Superar un récord" muestra "20 kg × 12 → 25 kg × 10 (+19 %)".

---

## 21.0 · Fisicoculturismo para competir, adaptado a Planet Fitness

**Objetivo:** programas de competencia ya armados, para que la persona solo elija uno y empiece, y que se adapten solos a lo que tiene su Planet Fitness.

**Programas (`compite.js`):** cuatro, cada uno con su fuente.

| Programa | Días | Nivel | Contenido |
|---|---|---|---|
| Golden Six · inspirado en Arnold | 3 | Principiante–intermedio | Cuerpo completo |
| Arnold split · nivel I | 6 | Intermedio | Pecho+espalda / hombro+brazo / pierna ×2, 3–4 × 10 |
| Era dorada · volumen de competencia | 6 | Avanzado | Pirámides 10/8/6/4; súper series de antagonistas; condensa la doble sesión de los 70 |
| Classic Physique · inspirado en Chris Bumstead | 6 de 8 | Avanzado | Rotación 3-1-3-1 de su preparación 2023 |

**Dónde están:**
- Explorar → **Competir**.
- Plan → Cambiar rutina, en la sección "Fisicoculturismo · para competir".

**Cómo se usan:**
- La vista previa muestra el ejercicio que harás y, tachado, el original.
- **"Empezar hoy"** elige el programa y abre la sesión del día 1 en un toque.

**Planet Fitness revisado (`pf.js`):**
- **Catálogo:** 34 máquinas y equipos de fuerza (antes 21), en 3 secciones:
  - Placas.
  - Discos Matrix Magnum: hack squat, press supino, pantorrilla sentado, Glute Trainer, prensa 45° y remo en T.
  - Peso libre: half rack, bancos, barras fijas, zona PF 360 y paralelas.
- **Cuatro niveles de confianza:** confirmado en México, estándar de la cadena, varía por club y no verificado. Lo que varía o no está verificado solo entra a las rutinas si marcas "Sí".
- **Half rack:** anunciado en 2026 para 7 clubes. Si lo marcas, la app deja la sentadilla, el press y el peso muerto con barra.

**Adaptación curada:**
- `PF_SWAP` define, para cada ejercicio, el sustituto más fiel en orden de preferencia. Ejemplos:
  - Sentadilla con barra → hack squat → Smith.
  - Peso muerto → rumano en Smith.
  - Press banca → press Magnum → Smith.
  - Remo en T → remo con pecho apoyado.
- En la sesión el cambio se explica, por ejemplo: "adaptado a Planet Fitness: press plano de discos, lo más parecido a la barra".
- Fuera de PF se usa el sustituto genérico de siempre.

**Ejercicios nuevos (14):**
- Press Arnold, curl concentrado, encogimientos, curl de muñeca.
- Curl y press francés con barra EZ: equipo nuevo "barra de peso fijo"; se agrega solo a PF y a gimnasio completo.
- Press Magnum, press inclinado en máquina, elevaciones laterales en máquina.
- Remo en T Magnum, remo con pecho apoyado, pullover en polea.
- Glute drive Magnum, sit-ups.
- Llevan foto de Free Exercise DB (dominio público) y ficha "Cómo se hace".

**Preparación para competir:** tarjeta en Plan con la fecha del show y la categoría (Classic, Bodybuilding, Men's Physique, Bikini, Wellness, Figura).

| Fase | Cuándo | Cardio | Poses | Nutrición |
|---|---|---|---|---|
| Fuera de temporada | Más de 20 semanas antes del show | 20 min, 3–5 días | 2 veces por semana | Volumen |
| Preparación | De 20 semanas a 8 días antes | 30 min diarios, que suben hasta ~45 si la pérdida de peso se estanca | 10–15 min diarios | Definición |
| Semana del show | Últimos 7 días | Suave, sin experimentos | Ensayo diario de poses y entrada | Sin cambios drásticos; la guía el coach |
| Después del show | — | Suave | Descanso de poses | Regreso gradual al mantenimiento |

- En todas las fases: foto semanal de frente, lado y espalda.
- **Límite de seguridad:** la app no da protocolos de deshidratación, diuréticos ni sustancias, y lo dice.

**Fuentes y límites:** `docs/FUENTES-v21.md`. Las cifras vienen de fuentes secundarias que difieren entre sí.

**Riesgo de marca:** "CBUM" es marca registrada y él tiene una app que compite con esta. Los nombres visibles están en `COMP_NAMES`, en un solo lugar, para renombrarlos antes de vender o publicar.

**Verificación (`tests/e2e/v29.mjs`):**
- Usuario de Planet Fitness avanzado:
  - Competir muestra 4 programas con sus cambios: Golden Six 12, nivel I 20, era dorada 24, Classic 6.
  - La vista previa de nivel I muestra press Magnum, press inclinado en Smith, remo en Smith y rumano en Smith en vez de los de barra.
  - "Empezar hoy" abre el día 1 con 4 adaptaciones explicadas.
- **Con half rack marcado:** la sentadilla, el peso muerto y el press banca con barra se quedan.
- **Hoja de máquinas:** 42 elementos (34 de fuerza y peso libre, más 8 de cardio) en 4 secciones. El spa solo aparece con Black Card.
- **Preparación:** con show el 8 ene 2027 y Classic Physique, la fase sale "Preparación · 12 sem".
- **Gimnasio completo (no PF):** 0 cambios en era dorada.
- **Corrección antes de entregar:** al agregar la tarjeta de preparación se perdió por error el enlace de los botones de la tarjeta de rutina (Cambiar rutina, Editar, días). La prueba `v25` lo detectó y se restauró.

---

## 22.0 · CBUM a fondo y kit del competidor

**Mi rutina sin ganas de armarla:**
- El editor de la semana (Plan → Editar) empieza con **"¿Sin ganas de armarla? Entrena como…"**. Hay seis tarjetas:
  - CBUM · prep Olympia
  - CBUM · off-season 2024
  - Tom Holland · Spider-Man
  - Arnold split
  - Golden Six
  - Arnold · era dorada
- Cada tarjeta abre la vista previa con sus ejercicios, adaptados a tu gimnasio. Desde ahí hay tres opciones:
  - **Empezar hoy**
  - **Usar esta rutina tal cual**
  - **Ponerla en mi semana y editarla**: respeta su orden y sus descansos de lunes a domingo; CBUM queda Cuádriceps, Pecho, Espalda, Descanso, Hombro, Femoral, Brazo.
- Las filas usan días abreviados (Lun…Dom) y un lápiz lineal, para que no se corten con letra grande. Era el problema de tus capturas.

**CBUM a fondo (`kit.js`):**
- **15 sesiones documentadas** (2022–2025) con el orden real de ejercicios y sus técnicas (tempo 3-1-1, volumen alemán, tri-sets, isométricos, rest-pause, drop sets). Cada una dice:
  - de qué video o newsletter viene,
  - su nivel de confianza,
  - si las series son del video o aproximadas.
- **"Entrena como CBUM hoy"** empieza una sesión suelta sin cambiar tu rutina.
- La rotación de preparación ahora usa sus sesiones reales. Hay una rotación nueva: **off-season 2024 de 9 días**.
- **14 ejercicios nuevos:**
  - Pendulum y belt squat, sentadilla sissy, curl femoral de pie
  - Fondos en máquina, press JM, remo alto, press declinado en máquina
  - Pullover en máquina, extensión sobre la cabeza en polea, curl araña
  - Aperturas inclinadas en polea, pájaro en polea, elevación tibial
- **Corrección para Planet Fitness:** las máquinas que PF no tiene en su catálogo ahora se cambian por un sustituto (antes se daban por disponibles). Ejemplos:
  - Pendulum → hack squat
  - Belt squat → Smith
  - Hammer Strength → press Magnum
  - Remo alto → remo sentado

**Kit del competidor (Explorar → Competir), 9 herramientas:**
1. Programas completos.
2. Entrena como CBUM hoy.
3. **Mi show:** fecha, categoría (se suma Women's Physique) y fase.
4. **Poses obligatorias** por categoría y federación (NPC/Pro League o IFBB/FMFF), con cómo hacer cada una. Incluye práctica cronometrada: cada pose 20–60 s, 10 s para cambiar, 2 vueltas, vibración y minutos acumulados.
5. **Nutrición del competidor** (Helms 2014 en preparación, Iraki 2019 en off-season):
   - Calorías y macros con explicación, suplementos con evidencia y aviso de salud mental.
   - "Usar estas metas en la app" fija calorías, proteína y grasa (nuevo `fatG` en `targets()`).
6. **Check-in semanal:** peso promedio, cintura, energía, hambre, sueño, minutos de poses y notas, con historial y ritmo en %/semana.
7. **Competir en México:** FMFF/IFBB, NPC Worldwide/Pro League, WNBF México y Naturalmanía, con inscripción, cuotas reportadas y eventos 2026.
8. **Tope de Classic Physique** para tu estatura (Pro League 2023, NPC amateur y fórmula aproximada de la IFBB).
9. **Semana y día del show:** qué no hacer (agua, sodio, diuréticos), carga de carbohidratos con evidencia y qué llevar.

**Otras correcciones:**
- "Tu plan de hoy" y la sesión guiada ya no agregan "reps" a indicaciones de texto.

**Fuentes:** `docs/FUENTES-v22.md`.

**Verificación (`v30.mjs`):**
- **Editor:** 6 rutinas famosas y días "Lun…Dom". La vista previa de CBUM prep muestra su día de cuádriceps 2022. "Ponerla en mi semana" deja Cuádriceps, Pecho, Espalda, Descanso, Hombro, Femoral, Brazo.
- **Kit y sesiones:** el kit tiene 9 herramientas y las sesiones de CBUM son 15. En Planet Fitness, cuádriceps 2024 cambia belt squat por Smith y pendulum por sentadilla goblet, sin repetir máquina; la vista previa y la sesión coinciden.
- **Poses:** Classic (NPC) da 6 elementos; la práctica corre y registra minutos.
- **Nutrición:** con show en febrero de 2027 da 2,180 kcal, 202 g de proteína, 224 g de carbohidratos y 53 g de grasa, y se aplican a las metas.
- **Check-in:** se guarda.
- **México, topes y día del show:** abren.
- **Rotaciones:** prep `5,5,7,R,6,6,7,R` y off-season `7,7,7,R,6,7,6,5,R`.
- **`v29`:** actualizada porque Competir ahora abre el kit.

---

## 23.0 · Tu semana a tu manera y modo coach

**"Tu plan de hoy" desplazable (`coach.js`):**
- Los ejercicios del día se ven como tarjetas con foto en una tira horizontal que se desliza, con todos los ejercicios.
- Antes eran 3 filas más "Ver los N ejercicios", y la tarjeta se hacía muy larga.

**Mi rutina, día por día (`facil.js`, `kit.js`):**
- El selector de cada día tiene grupos:
  - **Crear mi propio entreno…**
  - **Mis entrenos**
  - **Entrena como CBUM**: 15 sesiones.
  - **Entrena como Tom Holland**: circuito de fuerza y día de peso corporal.
  - **Entrena como Arnold**: Golden Six, días del nivel I y de la era dorada.
  - **Descanso**
- Al elegir uno famoso se crea una vez como entreno (con sus ejercicios, series y orden) y se reutiliza si lo pones en otro día.
- Ejemplo verificado: Lun Pierna (propio) · Mar CBUM · Mié Tom Holland · Jue Descanso · Vie Arnold.

**Modo coach:** si entrenas una rutina, un día o una sesión de CBUM, Tom Holland o Arnold:
- **En Hoy:** la misión dice "Entrenas como CBUM" (o Tom Holland o Arnold).
- **En "Tu plan de hoy":** aparece el mismo aviso con su ícono.
- **En la sesión:**
  - Una tarjeta con la nota de esa sesión (por ejemplo, "Belt squat primero para cuidar las rodillas…").
  - Un **tip del día** de su forma de entrenar, que cambia cada día.
- **En cada ejercicio:** su **tip** propio. Si en tu gimnasio se cambió por un sustituto sin tip propio, se usa el del original. Ejemplos:
  - "Él hace las laterales sentado porque de pie le molesta el hombro"
  - "Codos altos y junta los omóplatos (indicación de Justin King)"
- Los tips vienen de la misma investigación de la 22.0. **No se usan fotos ni la imagen de ellos**, porque sus derechos de imagen están protegidos.

**Barra inferior:** las etiquetas van en su propio elemento con recorte ("…"), para que no se junten con letra grande. En tu captura se veía "NutriciónProgreso".

**Verificación (`v31.mjs`):**
- **Plan:** la tira tiene 8 ejercicios y se desliza.
- **Selector de días:** muestra los grupos Mis entrenos (5), CBUM (15), Tom Holland (2) y Arnold (7). La semana armada queda como se eligió, y poner CBUM otra vez el sábado reutiliza el mismo entreno.
- **Martes:** Hoy dice "Entrenas como CBUM". La sesión muestra la tarjeta con la nota y el tip, y el tip del ejercicio.
- **Miércoles:** "Entrenas como Tom Holland".
- **Sesión suelta del kit:** también entra en modo CBUM.
- **Con zoom de 130 %:** ninguna etiqueta de la barra inferior se desborda.

---

## 24.0 · Principios aplicados a tus datos: protección del rendimiento y calentamiento adaptativo

**Idea de producto:** el valor de las entrevistas y rutinas de atletas no está en copiarlas, sino en aplicar sus principios. La app convierte datos en la siguiente decisión correcta para cada persona. Ver `venta/01-RESUMEN-PRODUCTO.md`.

**Protección del rendimiento en definición (`protect.js`):** se activa con el objetivo de definición o en la preparación para un show.

*Qué observa:*
- **Rendimiento:** las 3 últimas sesiones de cada ejercicio contra su mejor marca de las 6 semanas previas (fuerza estimada, o reps si es con peso corporal). Una caída cuenta si es de más del 5 %, y se necesitan al menos 4 sesiones por ejercicio.
- **Recuperación:** últimos 7 días contra los 7 anteriores en sueño, calidad del sueño, energía, dolor muscular y estrés del chequeo diario, más los check-ins semanales.
- **Ritmo de pérdida:** si pasa del 1 % del peso por semana.

*Qué concluye:*

| Situación | Resultado | Qué hace la app |
|---|---|---|
| Menos de 2 ejercicios con datos | Juntando datos | Nada |
| Sin caídas | Estable | No cambiar nada |
| Una caída aislada | A vigilar | Recuerda que no es pérdida muscular y no cambia nada |
| Caídas repetidas en 2 o más ejercicios, con buena recuperación | Bajó en varios ejercicios | Revisar técnica, sueño y comida; observar una semana más |
| Caídas repetidas en 2 o más ejercicios, con peor recuperación o pérdida de más de 1 %/sem | Tendencia a revisar | Propone las acciones de abajo |

*Acciones que propone cuando la tendencia es a revisar:*
- **Semana de menos fatiga:** mismos pesos, una serie menos y 2–3 reps en reserva. Se activa con un toque y se aplica sola a las sesiones.
- **Subir 150 kcal:** solo si bajas más de 1 % por semana.
- **Priorizar el sueño.**
- **Si sigue 2 semanas más, buscar orientación profesional.**

**Nunca baja pesos ni suma cardio automáticamente.** La tarjeta aparece en Plan y en el kit del competidor.

**Calentamiento adaptativo:** aparece en cada ejercicio compuesto con carga, antes de la primera serie, y no cuenta como serie.

| Caso | Calentamiento |
|---|---|
| Pesado (≥ 60 kg o ≤ 6 reps) | 3 series: 40 % × 8, 60 % × 5, 80 % × 2 del objetivo de hoy |
| Moderado | 2 series: 50 % × 8, 75 % × 4 |
| Ese músculo ya trabajó en la sesión | 1 serie de ajuste |
| Primera vez (sin historial) | 1–2 series ligeras |
| Aislamiento o peso corporal | Nada |

- Las series se marcan con un toque.
- No hay rutina larga de bandas: el calentamiento prepara para el trabajo que viene.

**Molestias:** al empezar, la pregunta "¿Alguna molestia hoy?" se responde con un toque ("No, todo bien" o la zona).
- Si eliges una zona, los ejercicios que la cargan muestran "Hoy cuidas tu rodilla: empieza ligero y en un rango sin dolor".
- Un botón cambia esos ejercicios por compuestos que no la cargan. Por ejemplo, con la rodilla: sentadilla → peso muerto rumano.
- Sigue disponible "Me duele" en cada ejercicio.

**Verificación (`v32.mjs`, con historial simulado):**
- **Los cuatro diagnósticos salen bien:** caídas con mal sueño y energía da "tendencia a revisar"; caídas con buena recuperación, "bajó en varios"; una caída, "a vigilar"; sin caídas, "estable".
- **El detalle** muestra los 3 ejercicios con −12 % y el sueño de 7.5 → 5.5 h.
- **La semana de menos fatiga** hace que la sesión siguiente empiece en "reducir".
- **Calentamiento:** con la sentadilla a 70 kg da 27.5 × 8, 42.5 × 5 y 55 × 2; el curl, nada; la prensa después de la sentadilla, 1 serie.
- **Molestia en la rodilla:** marca 2 ejercicios y los cambia por compuestos sin carga en la rodilla.

## 25.0 · HYROX Lab dentro de Mi Progreso

Módulo nuevo (`assets/www/hyrox.js`, datos en `DB.hyrox`), integrado a la app existente: entrada en Explorar ("HYROX Lab") y tarjeta en Plan cuando el atleta configura su carrera.

- **Perfil de carrera:** categoría (Open, Pro, Doubles, Relay), división, fecha, tiempo objetivo, experiencia, equipo (gimnasio HYROX, convencional, casa, solo running, limitado), días por semana y restricciones.
- **Evaluación por partes:** 1 km fresco, 8 estaciones y running bajo fatiga, en días distintos. La tarjeta de Plan pide la siguiente prueba que falta. Sin datos suficientes muestra "Evaluación incompleta".
- **Estaciones:** técnica, errores frecuentes, carga de referencia por categoría (temporada 2024/25, a confirmar en reglamento), historial y récords. Una prueba en condiciones distintas a competencia se marca "no comparable" y no cuenta como récord.
- **RDI** = ((ritmo fatigado − ritmo fresco) / ritmo fresco) × 100, en s/km, con aviso de que compara condiciones parecidas.
- **HPI (modelo interno, no oficial):** pilares ponderados 25/25/15/15/10/10 (configurables en `profile.weights`). Cada pilar muestra fuente, puntaje y lo que falta. No se calcula con menos del 60 % de los datos o sin 1 km y 4 estaciones. Confianza baja/media/alta según cobertura.
- **Cuello de botella:** cada parte se compara contra el nivel general del propio atleta (mediana de sus puntajes) y se ordena por segundos perdidos. Principal, secundario y áreas de mantenimiento, con el dato que lo explica.
- **Predictor:** 8 km × ritmo fresco × (1 + RDI) + estaciones × 1.08 + Roxzone. Rango según cuántas partes son estimadas. Etiquetas MEDIDO / ESTIMADO / SIMULADO. Requiere 1 km y 6 estaciones. "¿Y si…?" con controles para 1 km, RDI, Wall balls, Sled push, SkiErg y transiciones.
- **Fases** según semanas a la carrera (Base, Desarrollo, Preparación específica, Rendimiento, Taper, Recuperación), sin plan fijo de 16 semanas.
- **Misión de hoy:** recuperación si el chequeo diario sale bajo; taper en semana de carrera; si no, la sesión que ataca el cuello de botella. Ajuste por la última sesión del mismo tipo (no completada o RPE ≥ 9 → bajar; RPE ≤ 6 → subir una sola variable; si no, mantener), con "Por qué cambió".
- **Ejecución persistente:** cronómetro con pausa, bloques hecho/omitir, se guarda en cada paso y se recupera tras cerrar la app. Resumen: qué hiciste, qué mejoraste, qué aprendimos y siguiente objetivo.
- **Estrategia de carrera** con los datos del atleta (ritmo, sets de wall balls, sled, agarre, transiciones, primera carrera, combustible).
- Prueba e2e `v33`: flujo completo, HPI nulo con datos insuficientes, RDI = 10 % para 240→264 s/km, predicción con rango, simulación, sesión recuperada tras recargar y ajuste de la siguiente sesión.

**Pendiente (requiere servicios externos, no simulado):** Health Connect / relojes, GPS dentro de la sesión HYROX, nube y Coach con IA. La versión Kotlin/Compose nativa no se hizo por decisión del usuario: el módulo vive en la app WebView existente.

## 26.0 · Design system HYROX LAB ("el laboratorio personal del atleta")

Capa final de `styles.css` (26.0), aplicada a toda la app sin tocar la lógica:

- **Tokens:** fondo #0A0D0F / #10161A, superficies #151D22 · #1B262D · #23343C, texto #F3F6F7 · #9AAAB3 · #657780, verde #31D6A0 (acciones, progreso, misión), cian #27D3D0 (running y telemetría), estados warning #E7B75E, error #F16B70 y éxito #39D69B. El modo claro premium usa los mismos acentos con más contraste. El modo Ella conserva su paleta.
- **Tipografía Inter (incluida offline)** con escala `t-display-l/m`, `t-h-l/m/s`, `t-body-l/m/s`, `t-label`, `t-metric` y `t-caption`. Números tabulares con tracking cerrado; las etiquetas en mayúsculas espaciadas.
- **Componentes:**
  - Navegación inferior flotante tipo cápsula, con blur.
  - Tarjetas sin bordes duros.
  - Misión del día con brillo radial sutil, en vez del triángulo naranja.
  - Botones en cápsula y FAB verde.
  - Hojas modales con fondo #10161A y título display.
  - Campos con foco verde y segmentos en cápsula.
- **HYROX Lab:**
  - Fila de telemetría en Plan (HPI, predicción y días); un guion cuando no hay dato.
  - Cuenta regresiva display en el laboratorio.
  - Cuello de botella con acento lateral.
  - Cronómetro de 72 px.
- **Movimiento:** las tarjetas entran escalonadas y las hojas con curva suave. Todo se desactiva con `prefers-reduced-motion`.


## 27.0 · HYROX Lab en la rutina, competiciones y resultados

- **HYROX Lab como día de "Mi rutina":**
  - Opción nueva en cada día de la semana.
  - Ese día, Hoy muestra la misión del laboratorio (prueba o sesión) y "empezar" abre la sesión HYROX persistente.
  - Si no hay perfil de carrera, lo pide.
- **Competiciones (`events.js` y `events.css`)** — búsqueda y vistas:
  - Búsqueda en lenguaje natural, en español e inglés: disciplina con sinónimos y plurales, distancia, país, ciudad con alias, mes, año, "cerca de mí", "este fin de semana", "inscripción abierta", campeonatos, clasificatorios e internacional.
  - Siempre muestra qué entendió.
  - Filtros en chips y recomendaciones solo de tus disciplinas, con el motivo.
  - Vistas de lista por mes, calendario, mapa offline agrupado por región y "Mi temporada".
- **Detalle del evento:**
  - Cuenta regresiva y badges de verificación, estado e inscripción.
  - Solo muestra los datos que tienen fuente, junto con la lista de fuentes y la confianza.
  - Acciones: guardar, agregar al calendario (.ics), compartir, inscribirme (solo con URL oficial) y seguir.
- **Hacerlo mi objetivo:**
  - Periodización según disciplina y semanas disponibles: evaluación, base, desarrollo, específica, simulación, taper y recuperación.
  - Se integra con HYROX Lab (fecha de carrera) y con el kit del competidor (fecha del show).
  - Si el catálogo cambia la fecha, el plan se ajusta y te avisa.
- **Inteligencia y seguimiento:**
  - Análisis entre eventos: prueba de preparación, demasiado cerca del objetivo, choque de recuperación, viaje, poco tiempo y "confírmalo antes de pagar".
  - Calendario personal (mes, semana y agenda) con entrenos, sesiones hechas, eventos, objetivo, fases y cierres de inscripción.
  - Novedades al actualizar el catálogo.
  - Notificación local "Competiciones".
- **Resultados y control de calidad:**
  - Resultado con 16 parciales que alimenta HYROX Lab, con PR detectado.
  - Resultados y rankings (`hxranks.js`): mis carreras, comparación de parciales contra un atleta de referencia y rankings solo si se conecta un proveedor autorizado.
  - Panel de control de calidad con pendientes e historial de cambios.
- **Motor (`events/`):** fetch responsable, extractores, dedup conservador, verificación por evidencia, agenda de revisión, historial de cambios, cola de control de calidad y job diario. Ver `events/README.md` y `docs/HYROX-RESULTADOS-APIS.md`.
- **Mapa:** Natural Earth 1:110m (dominio público) precalculado como trazo SVG (`worldmap.js`); funciona sin internet.
- **Privacidad:** se agregó el permiso INTERNET solo para descargar el catálogo público (GET sin datos ni cookies). La ubicación para "cerca de mí" se pide al tocar el chip y se guarda redondeada en el teléfono.
- **Pruebas:**
  - e2e `v34`: rutina HYROX, búsquedas, filtros, vistas, detalle, objetivo, análisis, calendario, resultados con parciales, rankings, sincronización con cambios y novedades, control de calidad y recordatorios.
  - Unitarias del motor: 10/10.
  - Regresión v9–v34: sin fallas.


## 28.0 · Mi reloj (Mi Fitness), temporizador HYROX integrado y control remoto

Xiaomi no permite apps de terceros en el Mi Watch (XMWTCL02) ni dentro de Mi Fitness. La integración va por las vías que Android sí abre.

**Temporizador HYROX (`hxtimer.js`)**
- **Modos:** simulación completa (8 × 1 km + estación, 16 parciales), una estación, 1 km fresco, y estación + 1 km bajo fatiga.
- **Sin escribir tiempos:**
  - "Cronometrar la prueba" en Plan y en Hoy abre el temporizador de la prueba que toca.
  - Al terminar, registra solo las pruebas en HYROX Lab: estaciones, 1 km, RDI y simulación. En simulación los parciales de estación se dividen entre 1.08.
  - El esfuerzo (RPE) es opcional con un toque.
  - Escribir el tiempo a mano queda como alternativa.
- **Exactitud:** cada comando guarda su hora real. Las pausas se descuentan, "deshacer" reabre el tramo anterior, y el estado sobrevive a cierres de la app.

**Control desde el reloj (`WatchService.java`)**
- **Cómo funciona:** el reloj controla la música del teléfono, y un servicio en primer plano se presenta como reproductor (sesión multimedia con audio silencioso).
- **Botones:** ▶/⏸ inicia o pausa, ⏭ siguiente tramo, ⏮ deshace.
- **Pantalla de música del reloj:** muestra el tramo, el tiempo, el total y el pulso.
- **Notificación:** trae los mismos tres botones.
- **App cerrada:** los toques que llegan sin la página quedan en una cola con su hora y se aplican al volver.
- **La sesión del día:** también responde al reloj (siguiente = bloque hecho, ⏮ = deshacer, ▶/⏸ = pausa).

**Pulso en vivo (`HrLink.java`)**
- Usa el perfil Bluetooth estándar Heart Rate (0x180D / 0x2A37): pulso de 8 o 16 bits, contacto e intervalos R-R.
- Reconexión automática, y el sensor guardado se conecta solo al iniciar el temporizador.
- Pulso y zona en vivo, pulso medio y máximo por tramo, tiempo en zonas y RMSSD por tramo si el sensor manda R-R.
- Pulso máximo editable; por defecto se estima con Tanaka (208 − 0.7 × edad).

**Mi Fitness → Health Connect (`HcLink.java`, Android 14+, API del sistema sin librerías)**
- **Solo lectura:** pulso, pulso en reposo, HRV, sueño, pasos y entrenos.
- **Recuperación:** el sueño, el pulso en reposo y la HRV llenan el chequeo de recuperación sin sobrescribir lo escrito a mano (`rec.src` marca lo que vino del reloj).
- **Sesiones sin sensor en vivo:** reciben el pulso de Mi Fitness al sincronizar.
- **Fuente visible:** detecta si los datos vienen de Mi Fitness (`com.mi.health`).
- **Privacidad:** pantalla de privacidad requerida por Health Connect (activity-alias `VIEW_PERMISSION_USAGE`).

**Pantalla "Mi reloj"**
- **Conexión:** pasos para conectar Mi Fitness, permiso de Health Connect, prueba del control remoto ("toca ▶ en tu reloj"), búsqueda de sensores y pulso en vivo.
- **Dónde aparece:** en Explorar, en HYROX Lab y en el temporizador.

**Permisos nuevos:** FOREGROUND_SERVICE(_MEDIA_PLAYBACK), BLUETOOTH_SCAN (neverForLocation) / CONNECT, BLUETOOTH y BLUETOOTH_ADMIN (≤ API 30), y health.READ_* (6).

**Pruebas**
- **e2e `v35` con puente Android simulado:**
  - Health Connect (no sobrescribe lo manual), prueba del control remoto y sensor con pulso en vivo.
  - Temporizador de 1 km controlado por el reloj, con resultado automático y pulso por tramo.
  - Simulación de 16 tramos con pausa (descontada), deshacer y un toque recibido con la app cerrada (hora real).
  - Pulso llenado después desde Mi Fitness y sesión del día controlada por el reloj.
- **Unitaria del decodificador de pulso Bluetooth:** 6/6 en JVM.
- **Regresión v9–v35:** sin fallas.

**Sin probar en dispositivo real:** el lado nativo (MediaSession con el Mi Watch, Bluetooth y Health Connect) compila y está escrito sobre las APIs verificadas del SDK 34. Falta comprobar en el teléfono que:
- el control de música del Mi Watch llega a la sesión multimedia;
- Mi Fitness escribe en Health Connect para este modelo;
- el Mi Watch transmite pulso (probablemente no; sí funciona con bandas de pecho).


## 29.0 · Compilación con Gradle y Health Connect para Android 8–13

- **Por qué:** en Android 13 y anteriores, Health Connect es una app de Google Play y solo se habla con ella mediante la librería oficial `androidx.health.connect:connect-client`. El pipeline anterior (aapt2 + javac + dx) no podía incluir librerías de Kotlin/AndroidX.
- **Compilación:**
  - Gradle 8.14.3, AGP 8.11.1 y Kotlin 2.0.21; compileSdk 36 (lo exige connect-client 1.1.0).
  - targetSdk 34 y minSdk 26 sin cambios.
  - Misma estructura de carpetas: el manifiesto, `src/`, `res/` y `assets/` se usan donde estaban.
  - El paquete y la versión pasan a `build.gradle.kts`.
  - `build.sh` ahora llama a Gradle, y se agrega el wrapper `./gradlew`.
- **Firma:** la misma llave (`keystore/miprogreso.p12`, SHA-256 61d0c10a…). Se verificó que el certificado es idéntico al de la 28.0, así que actualiza sin perder datos. Los 282 assets son idénticos.
- **`HcLink.kt` (reemplaza `HcLink.java`):** API de Jetpack para todas las versiones.
  - Estados: `unavailable`, `install`, `checking`, `none`, `partial` y `granted`.
  - Pantalla de permisos de Health Connect con `startActivityForResult`.
  - Botón para instalar Health Connect desde Google Play.
  - Al volver a la app, el estado se refresca.
  - Las lecturas usan el mismo JSON que antes, así que la página no cambió su lógica de importación.
- **Manifiesto:** `<queries>` para `com.google.android.apps.healthdata`, alias para `ACTION_SHOW_PERMISSIONS_RATIONALE` sin permiso de sistema (Android 8–13) y Bluetooth no obligatorio.
- **Página:** "Mi reloj" muestra "Instalar Health Connect" cuando falta. Solo sincroniza con aviso cuando vienes de dar permisos; al regresar a la app no repite avisos.
- **Pruebas:**
  - e2e `v36` (Android 13): falta Health Connect → instalar → permisos → datos de Mi Fitness → no resincroniza en cada regreso.
  - Regresión v9–v36: sin fallas.
- **Sin probar en dispositivo real:** la pantalla de permisos de Health Connect y la lectura real en Android 13.


## 30.0 · Tu cuerpo hoy y entrenamientos iniciados en el reloj

- **Health Connect:** se agregan presión arterial (`READ_BLOOD_PRESSURE`) y oxígeno en sangre (`READ_OXYGEN_SATURATION`); el sueño ahora trae fases (ligero, profundo, REM, despierto). De los entrenamientos se leen también las vueltas, los segmentos y la app de origen.
- **Por día (`DB.days[d]`):** `sleepStages`, `bp` (última lectura y app de origen), `spo2` (media y mínimo) y `hrDay` (pulso medio del día fuera de entrenamientos). No se pisa lo escrito a mano.
- **Energía y Estrés:** Xiaomi no los publica en Health Connect, que no tiene esos tipos de dato. Mi Progreso calcula los suyos y los etiqueta como "estimado":
  - **Energía:** sueño y proporción profundo + REM, HRV y pulso en reposo contra tu media de 7 días, y una sesión dura el día anterior.
  - **Estrés:** caída de HRV, alza del pulso en reposo y pulso del día por encima del reposo.
  - El detalle explica qué datos se usaron.
- **Tarjeta "Tu cuerpo hoy" en Hoy:** seis indicadores, cada uno con su tendencia de 7 días. La presión y el oxígeno se presentan como informativos, no como diagnóstico.
- **Entrenamientos iniciados en el reloj:** el cronómetro del Mi Watch no se comunica con ninguna app, así que se usa el modo Entrenamiento del reloj.
  - Al sincronizar, cada entrenamiento nuevo aparece en una bandeja: "¿Qué fue?" (1 km fresco, estación, 1 km bajo fatiga, simulación o solo guardar).
  - Se registra en HYROX Lab con su pulso; con 16 vueltas, la simulación guarda las 8 estaciones.
  - No se vuelve a preguntar por el mismo entrenamiento.
- **Pruebas:**
  - e2e `v37`: datos del día, estimaciones con su porqué, fuente de la presión, bandeja de entrenamientos (1 km y simulación de 16 vueltas) y que no se repita.
  - Regresión v9–v37: sin fallas.
- **Sin probar en dispositivo real:** qué tipos escribe realmente Mi Fitness para el XMWTCL02. Probablemente no escribe presión, porque el reloj no la mide; tampoco sabemos si escribe oxígeno, fases del sueño o vueltas.


## 31.0 · Pestaña HYROX Lab, negro + verde limón, método de campeones y logo nuevo

- **Pestaña HYROX en la barra (6 pestañas):** la barra se rediseñó.
  - Las pestañas inactivas muestran solo el ícono; la activa se expande con su nombre sobre fondo limón. Así no se cortan "Nutrición", "Progreso" ni "Explorar" (comprobado en v38).
  - `hxtab.js` reúne todo HYROX en la pestaña: encabezado con cuenta regresiva, HPI, predicción y evaluación; misión del día; accesos rápidos (Temporizador, Mi reloj, Carreras, Resultado); método de campeón; cuello de botella; y estaciones, rendimiento, predictor, estrategia, rankings, metodología y perfil.
  - HYROX sale de Plan y de Explorar. `openHyrox()` ahora navega a la pestaña.
- **Tema negro + limón (`theme.css`):**
  - Fondo #000, superficies #121212, #1B1B1B y #262626, y un solo acento: limón #C6F432 con texto #0A0A0A encima.
  - Se reemplazaron los verdes fijos en las hojas de estilo. El modo claro usa un verde oliva legible, y el modo Ella conserva su paleta.
  - La ventana nativa, la barra del sistema y el fondo del ícono pasan a negro.
- **Entrena como los campeones (`champs.js`; fuentes en `docs/FUENTES-v31.md`):**
  - **Métodos:** Rončević (volumen de carrera y durabilidad), Wenisch (días altos y bajos), McIntyre (bloques de 8 semanas: 3 de resistencia, 1 de descarga, 3 de fuerza, 1 de descarga) y Wietrzyk (carrera en la mañana y HYROX dos veces por semana).
  - **Sesiones nuevas en la biblioteca:** tempo, umbral sobre piernas cansadas, durabilidad, fuerza para estaciones, tirada larga, ergómetro suave y aeróbico cruzado.
  - **Misión del día:** sigue el orden de la semana del método. La estación la decide el cuello de botella; el chequeo bajo manda a recuperación; en la fase de rendimiento el tempo pasa a simulación.
  - **Regla de los mejores:** con 3 sesiones duras en 7 días, la siguiente dura se cambia por aeróbico suave.
- **Logo nuevo (`brand/`):**
  - "M" cuya pierna derecha se vuelve flecha ascendente, de contorno limón con nodos y brillo, según la propuesta del usuario.
  - Vector `logo.svg` (y variantes rosa y sin brillo), `logo.png` y `logo-rosa.png` de 256 px, y el ícono adaptable de 432 px sobre fondo negro.
- **Pruebas:**
  - e2e `v38`: barra de 6 pestañas sin cortes, acento limón, pestaña vacía y configurada, 4 métodos con fuentes, orden semanal, regla de 3 duras, ciclo McIntyre, fase de rendimiento y quitar método.
  - v33 y v35 se actualizaron a la navegación nueva.
  - Regresión v9–v38: sin fallas.


## 32.0 · Mi escalera: ranking personal de la app

- **Evaluación de hyresult.com:** no se extraen datos.
  - En octubre de 2026 HYROX envió cartas de cese y desista a sitios de resultados (HYRESULT incluido): no otorga licencia para que terceros usen esos datos y señala que no hay consentimiento de los atletas ([the5krunner](https://the5krunner.com/2026/10/15/hyrox-cease-and-desist-scrapers/)).
  - HYRESULT se declara independiente y no publica una API.
  - Para una app comercial, extraer nombres y tiempos de atletas sería un riesgo legal y de datos personales.
- **Cómo funciona `hxladder.js`:**
  - **Tu tiempo:** tu mejor carrera oficial registrada o simulación completa (temporizador o reloj). Sin ninguna de las dos, la app muestra tu predicción marcada como tal.
  - **Rivales:** los agregas tú (nombre, país México u otro, categoría, tiempo y parciales opcionales). Se guardan solo en el teléfono, y los "atletas de referencia" de la 27.0 se migran como rivales.
  - **Metas fijas de la app:** sub 1:00, 1:10, 1:20, 1:30, 1:45 y 2:00.
  - **Vista:** escalera ordenada con tu posición en limón, filtros Todos / México / Mundo, y el siguiente objetivo con cuánto te falta. Con parciales, se ve en qué tramos ganas o pierdes contra ese rival.
  - **Celebración:** al guardar una simulación del temporizador, una carrera oficial en Competiciones o un entrenamiento del reloj marcado como simulación, la app detecta a quién superaste o qué meta rompiste y lo celebra con confeti.
- **Pruebas:**
  - e2e `v39`: migración, alta de rivales, primera simulación (rompe sub 1:30), segunda (supera a un rival y sube de #5 a #4), filtros, siguiente objetivo, eliminar rival, carrera oficial que supera a dos rivales y persistencia.
  - Regresión v9–v39: sin fallas.


## 33.0 · Resistencia: ¿más peso o más repeticiones?

- **La evidencia** (detalle en `docs/FUENTES-v33.md`):
  - Cargas ligeras con muchas repeticiones (20–28 RM) mejoran más la resistencia muscular local: +94 % en Campos et al. 2002.
  - Las cargas pesadas mejoran más la fuerza máxima.
  - La fuerza pesada combinada con resistencia mejora la economía de carrera (Rønnestad y Mujika 2014).
  - Respuesta de la app: las dos, cada una con su función.
- **Programa `resist.js`:**
  - Tres sesiones: A local (ligera, muchas repeticiones), B fuerza (4–6 repeticiones, 1 por semana) y C densidad (circuito con descansos cortos).
  - Fases de 6 semanas: Base 2×15–20 / 60 s, Desarrollo 3×20–25 / 45 s, Densidad 3×20–30 / 30 s (20 s en C), y Prueba y descarga.
  - Carga sugerida al 60 % del máximo estimado de cada ejercicio (con historial).
  - Las sesiones corren en el motor de entrenos existente (series, pesos, sugerencias y récords).
  - "Ponerlo en mi semana" crea A, B y C en Mis entrenos y los asigna a 3 días. Las series se actualizan solas al cambiar de fase.
  - La siguiente sesión se calcula según lo ya hecho en la semana.
- **Pruebas medibles:**
  - Repeticiones al 60 % (la medida de Campos 2002), lagartijas máximas, plancha cronometrada en la app y wall balls sin parar (si tienes HYROX).
  - Cada una muestra su historial y el % de mejora desde la primera vez.
- **Dónde aparece:**
  - Explorar → Resistencia.
  - Pestaña HYROX → Resistencia (también antes de configurar la carrera).
  - Tarjeta en Plan con la semana, la fase y la sesión que toca.
- **Pruebas:**
  - e2e `v40`: carga al 60 % (62.5 kg de un máximo de ~102), plancha cronometrada, fases por semana, sesión A en el motor y siguiente sesión B, plan semanal L/X/V, actualización a Desarrollo, Densidad y descarga, y mejora de la prueba (+71 %).
  - Regresión v9–v40: sin fallas.


## 34.0 · HYROX adaptado a Planet Fitness

- **Equipo** (catálogo `pf.js`):
  - Hay caminadora Matrix 0–15 %, remo, ergómetro de brazos, mancuernas de 2–34 kg, prensa y hack squat; las poleas son probables.
  - No hay trineos, SkiErg, sandbags ni balones de wall ball.
- **Sustitutos de trabajo fijo, contra reloj** (`pfhyrox.js`):

  | Estación | Sustituto | ¿Comparable? |
  |---|---|---|
  | SkiErg | Ski en polea: 100 jalones con brazos rectos y bisagra (sin poleas: ergómetro de brazos) | No |
  | Sled push | Empuje en caminadora: 200 m a 15 % con las manos en el tablero y el cuerpo a 45° | No |
  | Sled pull | 150 m caminando hacia atrás a 15 % + 40 remos sentados pesados | No |
  | Wall balls | 100 thrusters con mancuernas | No |
  | Burpee broad jumps | Igual | Sí |
  | Remo | Igual | Sí |
  | Farmers carry | 2 × 50 / 35 lb | Sí |
  | Sandbag lunges | Zancadas goblet 45 / 25 lb | Sí |

- **Honestidad del modelo:**
  - Los resultados de sustitutos no comparables llevan `pf: true`: tienen sus propios récords y no entran al HPI, al predictor, a las simulaciones estándar ni a Mi escalera.
  - El predictor en modo PF funciona con 4 estaciones comparables; las otras 4 se estiman con tu nivel, el rango es más ancho y lo dice.
- **Integración:**
  - "Planet Fitness" como opción de equipo (se elige sola si tu gimnasio en la app es PF).
  - La biblioteca de sesiones se adapta sola (`hxSessionLib` envuelve la base con `pfAdaptLib`): textos traducidos, sesiones de estación con ejercicios PF, y running bajo fatiga y simulación con estaciones PF.
  - La misión del día cuenta las pruebas PF para completar la evaluación. El temporizador usa los nombres y dosis PF.
  - Si marcaste que tu club no tiene una máquina, se usa la alternativa.
  - Reglas del club: horas valle y límite de cardio, Lunk Alarm, armar la estación junto a las caminadoras y cargas en libras.
- **Pruebas:**
  - e2e `v41`: equipo PF por defecto, 8 estaciones (4 comparables), misión con nombre PF, ski en polea cronometrada y mejora contra marca PF, predicción con 4 comparables y su aviso, sesiones traducidas, club sin poleas, simulación PF fuera de la escalera, y usuario no PF sin cambios.
  - Regresión v9–v41: sin fallas.


## 35.0 · Proyecto Atleta: la transformación en atleta de alto rendimiento como eje de la app

- **Primera tarjeta de Hoy:** antes de activarlo, invita al proyecto. Ya activo, muestra los años que faltan para los 40, el bloque actual con su semana (de 6), la fase, el año del plan y un anillo con tu perfil (0–100).
- **Perfil de 9 capacidades contra rangos orientativos** (los del usuario; no son requisitos oficiales). Cada una dice su fuente, y si falta el dato dice qué medir:

  | Capacidad | Cómo se obtiene |
  |---|---|
  | VO₂máx | Estimado con VDOT de Daniels (fórmula exacta: 5 km en 20:00 = 49.8) a partir del mejor 5 o 10 km con GPS; si no hay, del 1 km fresco (menos preciso) |
  | 5 km y 10 km | Mejores tramos con GPS |
  | Umbral | Ritmo de 10 km × 1.04 o de 5 km × 1.08 |
  | Fuerza relativa | Máximo estimado ÷ peso; meta 1.5× sentadilla y 2× peso muerto |
  | Resistencia muscular | % de mejora en las pruebas de Resistencia |
  | Grasa corporal | Estimada con RFM (Woolcott y Bergman 2018) con cintura y estatura; meta 8–12 % |
  | Pulso en reposo y HRV | Media de 7 días; meta 40–55 lpm |
  | Repetir esfuerzos | RDI de HYROX; meta ≤ 5 % |

  Para mujeres, los rangos se ajustan de forma orientativa.
- **Las 7 áreas** (semáforo y siguiente acción):
  - **Entrenamiento:** sesiones en 4 semanas.
  - **Alimentación:** días registrados y días que llegas a tu proteína.
  - **Sueño:** media de 7 días; meta 7.5 h.
  - **Recuperación:** energía o chequeo.
  - **Medicina deportiva:** chequeo, ECG, análisis de sangre y fisioterapeuta, con su periodicidad; se marcan con fecha.
  - **Psicología:** 4 prácticas semanales (visualizar, plan de carrera, ritual, revisión).
  - **Tecnología:** Health Connect, sensor de pulso y control remoto.
- **Periodización hasta los 40, sin mejorar todo a la vez:**
  - Los años se reparten en Fundamentos, Construcción, Especialización y Rendimiento; el último año siempre es Rendimiento.
  - Cada año tiene bloques de 6 semanas con 1 foco y lo demás en mantenimiento: motor aeróbico, fuerza, umbral, resistencia muscular, específico, pico y transición.
  - En Fundamentos y Construcción, el bloque se ajusta a tu brecha más grande si está por debajo de 40.
- **"Activar este bloque":**
  - Motor aeróbico → método Rončević; fuerza → McIntyre; umbral → Wenisch; específico → Wietrzyk (todos en HYROX Lab).
  - Resistencia muscular → programa de Resistencia.
  - Pico → Competiciones.
  - Transición → medicina.
- **Dónde aparece:** Hoy (primera tarjeta), pestaña HYROX y Explorar.
- **Pruebas:**
  - e2e `v42`: invitación, configuración (edad 32 → 8 años), capacidades sin datos, fórmulas VDOT y RFM, capacidades con datos reales (GPS, fuerza, cintura, pruebas, reloj), 7 áreas, plan por años, avance a año 2 bloque 3, tarjeta en Hoy, medicina, psicología, activar bloque (Rončević) y persistencia.
  - Regresión v9–v42: sin fallas.

## 36.0 · Rediseño "Centro de preparación"

**Auditoría (antes):** WebView + JS global, datos en localStorage (`miprogreso.v1`), 6 pestañas. Problemas: Hoy sin recuperación ni rendimiento visibles (la semana iba dentro de la misión y el resto escondido en "Más de hoy"); HYROX era un muro de 10 filas con iconos limón; el limón pintaba agua, proteína, gráficas e iconos (`--blue`, `--cyan`, `--orange` = limón); Nutrición ocupaba una pestaña; Progreso empezaba directo en pestañas sin resumen; el inicio de sesión ponía 2 tarjetas grandes antes del primer ejercicio; `limitsFor` fallaba con dolor guardado en formato antiguo (error en v11).

**Cambios:**
- Navegación de 5: Hoy · Plan · Competir · Progreso · Perfil (los `data-tab` internos no cambian: `hyrox`, `more`). Nutrición vive en Perfil y en Hoy; la vista `food` sigue existiendo.
- `today.js`: Hoy = objetivo principal con barra → misión → recuperación (solo métricas registradas; estado vacío útil) → semana (X de Y + próxima) → rendimiento (máx. 3 indicadores según objetivo, solo con dato) → nutrición en una línea → "Más de hoy".
- `hxtab.js`: Competir = Preparación → Sesión de hoy → Diagnóstico (evidencia, impacto, recomendación) → Predictor (estimación, rango, reparto) → 8 estaciones en cuadrícula → Herramientas. Sin datos: "no invento puntuaciones".
- `today.js` · Progreso: "Tu transformación" + Análisis basado en reglas (fuerza 4 sem, sesiones 3 vs 3 sem, volumen de carrera); calla con datos insuficientes.
- `perfil.js`: cabecera de atleta, objetivo, Nutrición, Salud y reloj; "Explorar" pasa a "Herramientas y laboratorios".
- `ds.css`: tokens (espaciado, radios, tipografía, duraciones), colores de datos neutros, iconos neutros, microinteracciones (presión, entrada de vista, barras animadas) y `prefers-reduced-motion`.
- Sesión: chequeo compacto en una línea; chips neutros salvo el seleccionado.
- `data.js`: `limitsFor` acepta datos antiguos.

**Pruebas:** e2e v9–v42 + persist en verde; v9/v10/v13/v27/v37/v38/v42 ajustadas a la nueva navegación. Overflow 320/360/393 sin errores. Build Gradle OK (versionCode 41).

## 37.0 · Tu objetivo en vivo, Evolución, reloj como herramienta y fluidez

- **Disciplinas** (`trend.js`): HYROX, Running, Triatlón, Spartan/OCR, Ciclismo, Fisicoculturismo, Fuerza. `DB.profile.sport` (y `runKm`) decide la métrica principal; si no se elige se infiere (HYROX activo → hyrox; modo running → run; volumen/definición → fisico).
- **Métricas calculables a cualquier fecha** (para graficar hacia atrás sin guardar copias): predicción HYROX (filtrando resultados ≤ fecha), tiempo previsto de carrera (Riegel sobre el mejor esfuerzo de 120 días), VO₂máx (VDOT), fuerza, peso 7 d, % grasa RFM, forma (CTL), minutos de cardio, pulso en reposo y HRV (medias 7 d). Sin datos → la métrica no aparece.
- **En vivo**: `liveCheck()` compara la métrica principal con la última vista (`DB.live`) y, si mejoró, avisa con el delta ("Predicción 1:23:38 → 1:22:55, −0:43"). Hoy muestra valor y cambio en 7 días.
- **Evolución** (primera pestaña de Progreso): selector de métrica, gráfica semanal de 16 semanas (si menos es mejor el eje se invierte: mejorar siempre sube), mejor marca, lectura de 4 semanas y **Cómo sostenerlo** con estado (al día / pronto / perdiendo) y fuente: Bickel 2011 (fuerza), Hickson 1985 y Mujika y Padilla 2000 (aeróbico), Morton 2018 (proteína), Gabbett 2016 (relación de carga), Seiler 2010 (80/20), Bellenger 2016 y Plews 2013 (pulso/HRV).
- **Forma y fatiga**: carga sRPE = minutos × esfuerzo (Foster 2001); gimnasio usa 10 − RIR medio; sin dato se supone y se dice cuántas sesiones. CTL 42 d / ATL 7 d (Banister), frescura y relación aguda/crónica.
- **Reloj** (`watchgoal.js`): los botones de música del Mi Watch controlan lo que estés haciendo: HYROX (igual que antes), gimnasio (▶ descanso con el tiempo planeado, ⏭ saltar, ⏮ +15 s) y carrera (▶ pausa, ⏭ ritmo y distancia hablados). La pantalla de música del reloj muestra descanso, serie, ritmo y pulso. **Descanso guiado por pulso**: “listo” al bajar del 40 % de tu reserva cardiaca (guía práctica) con vibración. Panel “Tu reloj para tu objetivo” por disciplina. Se puede apagar para gimnasio y carrera.
- **Fantasma** en el temporizador HYROX: tu mejor intento del mismo tramo (o tu récord) en pantalla y en el reloj.
- **Fluidez** (`flow.js`): barra “en curso” (entreno, carrera, temporizador o sesión HYROX) siempre a un toque; el atrás de Android usa el “← Volver” de cada hoja antes de cerrar; ✕ fijo arriba en todas las hojas.
- Prueba nueva v43; suite completa en verde; build versionCode 42.
- **Sin probar en dispositivo real:** controles de música del Mi Watch en gimnasio y carrera, vibración del descanso guiado.

## 38.0 · Nutrición inteligente

Detalle completo, fuentes y métodos en `docs/NUTRICION-v38.md`.

- **Mi estrategia:** volumen, definición, recomposición, mantenimiento y rendimiento.
- **Motor:** Mifflin-St Jeor con factor de actividad, calibrado con tus registros. Macros por evidencia: ISSN, ACSM 2016, Helms 2014, Iraki 2019, Morton 2018.
- **Pisos de seguridad:** nunca por debajo del basal ni de 1500 (H) / 1200 (M), y grasa ≥0.6 g/kg.
- **Registro:**
  - 80 alimentos (USDA/SMAE) con estado crudo o cocido y unidades familiares.
  - Búsqueda, recientes con un toque, favoritos, comidas guardadas, platos con varios ingredientes y horarios (desayuno, comida, cena, snack).
- **Plan de alimentación:**
  - Ajusta gramos a tus macros y elige 3, 4 o 5 comidas.
  - Filtros: económico, vegetariano, sin lácteos, sin cerdo.
  - Puedes cambiar ingredientes y cantidades, y registrar con un toque.
- **Motor de adaptación:** mínimo 14 días, siempre por tendencia. Propone y explica; nunca aplica solo y no baja del mínimo seguro.
- **Fases:** periodización con revisión por resultados, nunca por fecha.
- **Conexiones:**
  - Entrenamiento: consejo del día según fuerza, resistencia o descanso. No suma calorías del ejercicio.
  - `NutriAPI.snapshot()` para Campamento, más una misión diaria de nutrición.
- **Biblioteca:** cada recomendación marcada como evidencia científica, práctica de atletas o estimación.
- **Correcciones de texto:** "ventana anabólica de 30 minutos" y "3.3 g/kg de proteína" corregidos con la evidencia actual.
- **Pruebas:** 29 unitarias del motor y e2e v44. Suite completa en verde; build versionCode 43.

## 39.0 · Protocolo de medallas, récords y estadísticas

- **Catálogo** (`medals.js`): 1,070 medallas con id estable, en 14 categorías.
  - Fuerza máxima: 12 grupos de ejercicio × 19 cargas.
  - Repeticiones con un peso: 14 pesos × hasta 10 reps.
  - Peso corporal, fuerza relativa, progresión (+% de 1RM y sesiones por ejercicio), récords, constancia y volumen.
  - Running: total, más larga, número de carreras y tiempos "sub" en 1 km, 5 km, 10 km, 21 km y 42 km.
  - HYROX: puntaje y pruebas por estación, simulación, HPI, 1 km fresco.
  - Nutrición, cuerpo, bienestar y exploración.
- **Niveles:** Bronce → Plata → Oro → Platino → Diamante → Leyenda.
  - Se asignan por dificultad dentro de cada familia.
  - En repeticiones con peso dependen de la fuerza equivalente (Epley).
- **Diseño:** SVG generado por medalla, con forma por categoría, degradado metálico por nivel, icono, cifra y unidad. Listón desde Oro, facetas desde Diamante y destellos en Leyenda. Las bloqueadas se ven en gris con barra de progreso.
- **Detección:**
  - Al guardar cada serie (envuelve `checkSetRecords`) y al pintar cualquier pantalla (`render`).
  - Una medalla ganada no se pierde.
  - La primera revisión con historial previo otorga en silencio (`retro`).
  - Aviso animado con la medalla más difícil del momento.
- **Pantalla "Logros, estadísticas y medallas"** (Progreso → 🏅 Logros, y una fila en Perfil):
  - Medallas: total, conteo por nivel, "Muy cerca", últimas ganadas, colección por categoría con filtro y detalle con su familia.
  - Récords: por ejercicio (peso máximo, 1RM estimado, tabla de récords de repeticiones por peso), running, HYROX y récords recientes.
  - Estadísticas: totales, sesiones por mes, toneladas por semana y ejercicios más entrenados.
- **Catálogo completo:** `docs/MEDALLAS-v39.md` e imagen `dist/medallas-catalogo.png`.
- **Pruebas:** e2e v45 (140 kg → medalla al guardar; 50 × 50 kg → "50 reps con 50 kg"). Suite completa en verde; build versionCode 44.

## 40.0 · Pestaña Logros con estante de medallas

- Nueva pestaña **Logros** en la barra (6 secciones: Hoy, Plan, Competir, Progreso, Logros, Perfil).
- **Estante:** tu vitrina (total y tus 3 medallas más difíciles) y 6 repisas: Gimnasio, HYROX, Running, Constancia, Cuerpo y nutrición, Bienestar. Cada repisa muestra sus medallas ganadas (de la más difícil a la más fácil) y las siguientes por ganar en gris.
- **Vitrina por disciplina:** todas sus medallas agrupadas por categoría, con progreso y "Mostrar todas".
- Récords y Estadísticas se movieron a la misma pestaña. Perfil y "Logros recientes" de Hoy llevan ahí.
- Prueba v45 actualizada; suite completa en verde; build versionCode 45.

## 41.0 · Estaciones con ilustración, estaciones individuales, LOGRO DESBLOQUEADO y Apollo Creed

- **Ilustraciones** (`hxart.js`): figuras SVG originales y animadas (dos poses en bucle) de las 8 estaciones y del 1 km, en versión competencia (SkiErg, trineos, kettlebells, saco, balón y diana) y Planet Fitness (polea alta, caminadora al 15 %, mancuernas, goblet, thrusters). Sin fotos ni marcas de terceros; se pausan si el sistema pide reducir movimiento.
- **Cada estación es un ejercicio individual** (`hxstation.js`):
  - En Competir hay una rejilla con ilustraciones, incluso sin una carrera configurada.
  - La ficha de cada estación tiene: selector Competencia / Planet Fitness, récord, última marca, intentos y puntaje.
  - Botones "Entrenar esta estación sola" (temporizador, también desde el reloj), "Estación + 1 km" y "Escribir un tiempo".
  - Incluye técnica, errores, por qué funciona la adaptación e historial. El temporizador respeta la versión elegida.
- **Reacciones** (`hype.js`):
  - Récord roto → aviso estilo consola "LOGRO DESBLOQUEADO" (insignia, cápsula que se abre y sonido propio generado con WebAudio).
  - Sin récord → «¡Demonios, Rocky! ¿Qué te pasa?» — Apollo Creed, con la marca de hoy y cuánto faltó.
  - Aplica en HYROX (temporizador y registro manual), en el gimnasio (Apollo solo al terminar las series planeadas de un ejercicio, no en cada serie) y en carreras.
  - Las dos se pueden apagar en Logros.
- **Pruebas:** e2e v46. La suite completa se corre en segundo plano porque ya pasa de 10 minutos. Build versionCode 46.

## 42.0 · Laboratorio de rendimiento y rankings reales de HYROX México 2026

- **Rankings reales** (`hxfields.js`): top 100 de CDMX 2026 (Open 2,949 y Pro 405 atletas) y Guadalajara 2026 (Open 1,361 y Pro 203), división varonil, tomados de los PDF que guardó el usuario (hyresult.com, 23/11/2026). Solo se guardan **tiempos y tamaño del campo, sin nombres**. Extracción validada: 100 tiempos por campo, en orden.
- **Laboratorio de rendimiento** (`perflab.js`, `perflab.css`), desde Competir, Progreso → Evolución y Mis carreras:
  - **HYROX:**
    - Tu mejor carrera o simulación (o tu predicción, marcada "estimado") contra cada campo: lugar #, percentil y curva de distribución del top 100 con tu punto y la línea del lugar 100.
    - "Récords por romper": podio, top 10, 25, 50 y 100 con lo que te falta.
    - "Cómo llegar": ritmo de 1 km y tiempo por estación para la siguiente meta.
    - Radar de rendimiento: running y 8 estaciones, actual vs hace 8 semanas.
    - "Carrera contra tu récord": diferencia acumulada por segmento entre tu última carrera o simulación con parciales y la mejor.
  - **Running:** récord por distancia, lugar entre tus intentos y radar por distancia (VDOT).
  - **Gimnasio:** 1RM estimado por sesión, "para romper tu récord: X × reps", radar de fuerza relativa (escala orientativa).
  - **Bici, natación y remo:** velocidad o ritmo por sesión.
  - Con menos de 8 intentos se muestran barras por fecha en lugar de curva.
- **Aviso al entrar a un top real:** "LOGRO DESBLOQUEADO · Entraste al Top 50 · Guadalajara 2026 Open", al guardar una simulación o una carrera.
- **Límites honestos:**
  - Solo hay top 100 (no el campo completo), así que fuera del top 100 se muestra cuánto falta para entrar.
  - Por ahora solo hay divisiones varoniles; para mujeres es una referencia.
  - En running, gimnasio y bici no hay rankings con licencia: la comparación es contra tu propio historial.
- **Pendiente de decisión:** HYROX envió cartas a sitios de resultados por el uso de datos sin licencia. Para una versión pública conviene confirmar el permiso o reemplazar estos datos por una fuente con licencia.
- **Pruebas:** e2e v47. Build versionCode 47.

## 43.0 · Plan minimalista, HYROX dividido, Progreso por disciplina y escena de medalla

- **Plan en 3–4 pasos** (`plan.js`, `plan.css`):
  - Disciplina: Gimnasio, Running, HYROX, Spartan, CrossFit, Cardio, Yoga o Pilates.
  - Cómo competir: **Por tiempo** (sesión contra el reloj) o **Por ejercicio** (récord por ejercicio).
  - Gimnasio: objetivo (bajar de peso, masa muscular, fuerza o resistencia), luego días, minutos, lugar y nivel.
  - Quien ya usaba la app entra directo a su disciplina, sin repetir el asistente.
- **Coach IA de gimnasio:**
  - Arma la rutina de cuerpo completo, torso/pierna, torso/pierna + empuje/jalón/pierna, o empuje/jalón/pierna según los días.
  - Aplica las reps, series y descansos del objetivo (Schoenfeld 2016 y 2017; ACSM 2009).
  - Usa el equipo del lugar, las molestias y el tiempo disponible.
  - Con tus datos: suma una serie a grupos rezagados y cambia ejercicios estancados (3 semanas sin subir el 1RM estimado).
  - Se recalcula cada 4 semanas con 6+ entrenos nuevos, o con "Recalcular".
  - Corre en el teléfono, sin internet ni servidores. No es un modelo de lenguaje.
- **Programas guiados:**
  - 6 de CrossFit (por tiempo, AMRAP y EMOM), 5 de Spartan, 5 de cardio (zona 2, 4×4 de Helgerud 2007, 20/10, contrarreloj de 5 km y pirámide), 4 de yoga y 4 de pilates.
  - Se escalan por nivel.
  - Reproductor con cuenta regresiva, rondas y EMOM real (terminas las reps y descansas hasta el siguiente minuto).
  - Posturas de "lo más que aguantes", pausa y resumen con esfuerzo percibido (RPE).
  - Récord por sesión y por ejercicio, con "LOGRO DESBLOQUEADO" o Apollo Creed.
  - Cada sesión se guarda también como actividad.
  - Gimnasio "por tiempo": cada entreno completo guarda su mejor duración.
- **HYROX dividido:**
  - Plan → HYROX: preparación, sesión de hoy, temporizador, diagnóstico, estaciones para entrenar, Planet Fitness, metodología y herramientas.
  - Pestaña **HYROX**: resultados, rankings, HYROX Lab (diagnóstico, predictor y perfil de rendimiento) y tus tiempos por estación.
- **Progreso por disciplina** (`progsec.js`):
  - Gimnasio, HYROX, CrossFit, Spartan, Yoga, Pilates, Running, Cardio, Cuerpo y Evolución general.
  - Todo minimizado: abres una sección a la vez.
- **Perfil:** ahora incluye "Chequeo de hoy" y "Retos de peso corporal" (ya no aparecen en Plan).
- **Escena de medalla** (`zelda.js`):
  - Pantalla oscura, cofre que se abre, rayos de luz y medalla que sube y flota con destellos.
  - Cuadro de diálogo de aventura con el texto letra por letra.
  - Melodía y diseño originales; respeta "reducir movimiento".
- **Pruebas:**
  - e2e v48.
  - Las pruebas anteriores usan `MP_DEFAULT_PLAN` para entrar directo al Plan de gimnasio.
  - Build versionCode 48.
- **Versión personal con nombres** (`hxnames.js`): nombres del top 100 de los 4 rankings, validados uno a uno contra sus tiempos. Solo para el uso del dueño como referencia de entrenamiento.
  - En el laboratorio aparecen "Tus rivales de referencia": los atletas justo arriba y abajo de tu marca, con su diferencia. También el top 100 completo y un botón + para agregar a cualquiera a "Mi escalera".
  - Los avisos dicen a quién superaste.
  - **Antes de distribuir la app a otras personas, borra `hxnames.js`** (y su `<script>` en `index.html`). Sin ese archivo la app solo muestra tiempos.

## 43.1 · Temporizador HYROX rediseñado

- Mismo diseño que el reproductor de sesiones:
  - Arriba, la modalidad, "Tramo X de 16" y el tiempo total; debajo, una barra de avance.
  - Una tarjeta con el tramo actual (nombre, distancia y reloj grande en limón, gris en pausa).
  - Un botón grande "Empezar", "Siguiente tramo" o "Terminar y guardar", y debajo Pausa/Seguir y Deshacer.
- Fuera los textos de instrucciones y las etiquetas de reloj y pulso. El pulso solo aparece cuando llega en vivo.
- "Minimizar" se reemplaza por **Guardar**: cierra el tramo en curso y guarda lo que llevas.
  - Una simulación a medias no se registra como simulación completa; solo cuentan las estaciones terminadas.
  - El resumen la marca como "parcial".
- La sesión de HYROX también cambia "Minimizar" por "Guardar sesión".
- Pruebas: e2e v49. Build versionCode 49.

## 43.2 · Km y estación, secciones plegables y tiempos imposibles

- **"Km y estación"** (antes "Estación antes del km") muestra los 8 km de la carrera, cada uno con su estación y sus récords. Hay dos órdenes:
  - **Km → estación**, como en la carrera: temporizador de 2 tramos. El km se guarda como "Km N" y la estación como prueba normal.
  - **Estación → km**: mide tu ritmo bajo fatiga, como antes.
  - El récord de cada Km sale de estos bloques y de los parciales de simulaciones y carreras.
- **Diagnóstico** y **Entrena por estación** (en Plan → HYROX), y **Diagnóstico** y **Tus tiempos** (en la pestaña HYROX), son secciones plegables. Empiezan cerradas, se recuerdan y muestran un resumen ("Por mejorar: …").
- **Tiempos imposibles fuera de los cálculos:** una estación por debajo del 55 % del tiempo élite o por encima de 3 veces el de principiante, o un km fuera de 2:20–15:00 (temporizador olvidado o dedazo), no cuenta en récords, diagnóstico ni predicción.
  - La ficha de la estación lo avisa y deja borrarlo.
- Pruebas: e2e v50. Build versionCode 50.

## 43.3 · Laboratorio limpio con letra grande

- "Récords por romper" pasa de 5 columnas apretadas a una escalera vertical: Top 100 → Podio.
  - Cada fila tiene un círculo (palomita en limón si ya lo tienes), el nombre, el lugar, el tiempo y "lo tienes" o "faltan X".
  - La siguiente meta va resaltada en limón.
- "Cómo llegar" usa columnas **Hoy / Meta** que no se parten (la meta va en limón). Si tu predicción ya alcanza la meta, lo dice en vez de "−1 % más rápido".
- "Tus rivales" muestra en cada fila el nombre arriba y el tiempo con la diferencia abajo: roja si va adelante de ti, limón si va detrás. Tu fila va resaltada.
- Revisado con la letra al 130 % (`tests/e2e/big.mjs`): sin desbordes ni números partidos. Build versionCode 51.

## 43.4 · Versión personal con logotipos de HYROX

- `assets/www/personal/` contiene `hyrox-mark.png`, `hyrox-word.png`, `personal.js` y `personal.css`. Los logos los aportó el dueño y se recortaron a blanco sobre transparente.
- Dónde aparecen:
  - **Barra de navegación:** el símbolo reemplaza al cronómetro de la pestaña HYROX. Seleccionada, muestra símbolo y palabra en negro sobre la píldora limón; sin seleccionar, solo el símbolo atenuado.
  - **Título de la pestaña HYROX:** la palabra HYROX.
  - **Encabezado de Plan → HYROX:** símbolo y palabra.
- Tema claro: se invierten a negro.
- **HYROX es una marca registrada de terceros: uso exclusivo del dueño. Antes de distribuir la app, borra la carpeta `personal/` y sus dos líneas en `index.html`** (el `<link>` de `personal.css` y el `<script>` de `personal.js`). La app vuelve al cronómetro y al texto.
- Build versionCode 52.

## 43.5 · Proyecto HYROX (sub-47) con el método de un atleta

Se integra el método que compartió un atleta con experiencia en HYROX: "sé el atleta que menos velocidad pierde cuando está fatigado" (`hxproject.js`). Se abre desde Plan → HYROX y desde HYROX Lab.

- **Metas:** 46:59, 49:59, 54:59, 59:59, 1:09:59 y 1:19:59.
- **Presupuesto:** reparto del método (29:45 de running, 16:30 de estaciones y 0:44 de transiciones para 46:59, escalado a cada meta).
  - Se compara con tu predicción en columnas Hoy/Meta y dice dónde está tu mayor tiempo por ganar.
  - Nota honesta: el Roxzone real suele ser mayor que el del ejemplo.
- **Km por km:** la estrategia Control (km 1–2), Ritmo (3–4), Sostener (5–6), Resistir (7) y Vaciar (8). Los km suman exactamente el tiempo de running de la meta.
- **Pérdida de velocidad:**
  - Tus 8 km de la última simulación o carrera con parciales.
  - Promedio de los km 1–2 contra los km 6–8 (≤ 5 % muy bien, 5–10 % hay tiempo por ganar, > 10 % la gran oportunidad).
  - Primer contra octavo km, el km más lento, y tu running bajo fatiga (RDI).
- **Semana tipo** con botones que arrancan cada sesión, y el día de hoy resaltado:
  - Lunes: sled push. Martes: 6 × 1 km. Miércoles: zona 2. Jueves: estaciones. Viernes: umbral 3 × 2 km. Sábado: compromised running o simulaciones parciales de 2, 4 y 6 bloques (o completa). Domingo: descanso.
- **Nuevas sesiones guiadas:** hx1 (6 × 1 km), hx2 (3 × 2 km) y hx3 (compromised running, por tiempo).
- **Simulación parcial** (modo `part`): guarda cada km como "Km N" y las estaciones como parciales (÷1.08). Nunca cuenta como simulación completa.
- **"Rompí la serie"** en el temporizador: solo aparece en estaciones, cuenta los cortes por tramo y se ve en el resumen.
- **Ficha de estación:** agrega "Lo que necesitas" (la clave del método) y "no intentes ganar la estación: no pierdas tiempo".
- **Secciones plegables** de estaciones (qué evitar) y de fuerza (4 capacidades), más la frase final del método.
- No se miden todavía: el tiempo exacto de cada transición y la recuperación de la respiración. Requieren más toques o un sensor.
- Pruebas: e2e v51. Build versionCode 53.

## 43.6 · Rutina HYROX por pesos (Gimnasio y Planet Fitness)

- **Pesos oficiales por categoría** (`hxroutine.js`); los trineos incluyen su peso:
  - Men Open: 152, 103, 2 × 24, 20 y 6. Men Pro: 202, 153, 2 × 32, 30 y 9.
  - Women Open: 102, 78, 2 × 16, 10 y 4. Women Pro: 152, 103, 2 × 24, 20 y 6.
- **Bloque de 8 semanas:**
  - Base al 80, 85 y 90 %.
  - Sobrecarga al 100, 110 y 120 % (en sobrecarga sube el balón al siguiente tamaño).
  - Específica al 100 %, con distancias de carrera.
  - Descarga al 70 %, con 2 series menos.
  - Arranca hoy y se puede reiniciar.
- **Lunes, pierna + trineos:** sentadilla 5 × 5, sled push y sled pull 6 × 25 m, sandbag lunges 3 × 25 m y peso muerto rumano.
- **Jueves, torso + estaciones:** SkiErg 5 × 250 m, press militar, dominadas, farmers 4 × 50 m, wall balls 5 × 20 y remo 4 × 250 m.
- **Planet Fitness:**
  - Caminadora a 15 % para empuje y jalón (más velocidad en sobrecarga).
  - Mancuernas en libras reales del club (pasos de 5 lb, tope de 75 lb) con su equivalencia en kg.
  - Zancadas goblet, thrusters con mancuernas en lugar de wall balls, y ski en polea.
- **Reproductor guiado:** cada sesión se hace ahí. "Por ejercicio" pide los kilos usados en cada ejercicio (también en series o metros) y guarda el récord de peso con "LOGRO DESBLOQUEADO".
- **Accesos:** Plan → HYROX ("Rutina por pesos", con semana, fase y versión) y los botones de lunes y jueves de la semana tipo del Proyecto.
- **Corrección:** una constante `LB` repetida rompía la carga de la app; se renombró a `HR_LB`.
- Pruebas: e2e v52. Build versionCode 54.

## 44.0 · Aprende de los mejores: enseñanzas de Chris Bumstead

Fuente: el resumen con marcas de tiempo que el usuario sacó de dos videos de CBum. No se descargaron videos: desde la nube YouTube bloquea las descargas ("confirma que no eres un robot") y su servidor de video no está permitido en la red de la sesión.

- **Nuevos ejercicios:** Press JM con barra, Fondos en máquina sentado, Press francés con cuerda en polea, Extensión a un brazo en polea alta, Extensión de tríceps declinada, Curl predicador semipronado y Curl inverso con barra.
- **Nuevas técnicas:** 10 × 10, Drop set mecánico, Pausa en ¼ de recorrido y Triserie.
- **"Pecho y tríceps · pesado + 10×10":**
  - Press inclinado con mancuernas 4 × 8 (180 s), chest press 10 × 10 (60 s).
  - Triserie de tríceps: JM press → fondos en máquina → press francés con cuerda.
  - Superserie final: extensión a un brazo + face pull.
- **"Brazos · día de bombeo":** superseries bíceps/tríceps de 2 series y cierre con drop sets hasta 30 reps.
- **10 × 10:** el peso sugerido es el 1RM estimado ÷ 1.4 (~12 reps en la primera serie y ~8 en la última). Si no hay historial del ejercicio, usa tu press de banca con −10 %.
- **Termómetro de fuerza:**
  - Compara tus 3 ejercicios más frecuentes: mejor 1RM estimado de los últimos 10 días contra los 25 anteriores.
  - Si cae 6 % o más, avisa en Plan → Gimnasio.
  - En definición con el peso estancado propone un día de recarga (más carbohidratos, mismas proteínas) o un descanso extra.
- **Agarre neutro alterno** en el press inclinado: una sesión sí, otra no.
- **En la sesión:** "Indicaciones de CBum para hoy", plegable. En definición añade "mantener tu fuerza ya es ganar".
- **Ficha de cada video:** resumen, entreno con indicaciones, criterios y momentos con su minuto. Los momentos y "Ver el video" abren YouTube en ese segundo. El video de brazos queda sin link hasta que el usuario lo pase.
- Pruebas: e2e v53. Build versionCode 55.

## 45.0 · FIERRO: nuevo nombre, logo, entrada animada y más de CBum

- **Estudio de nombre (diciembre de 2026):**
  - El espacio de apps de HYROX está saturado de "Rox" e "Hybrid": RoxFit, TrainRox, Roxya, ROX AI, Hybrid Flow, HYBRD, HybridWod, Hybrid Rockstar y Repz (socio oficial de HYROX).
  - "Temple" ya existe ("Temple: Hybrid Training AI", competidor directo, y "Temple - AI Fitness"). "Forja" choca con "La Forja", app de un gimnasio de Guadalajara, y con ForgeX, FORGE y FitForge.
  - **FIERRO** no apareció en las tiendas: la más parecida es "Fierce". Además es jerga del gym mexicano ("darle al fierro").
  - **Pendiente antes de publicar:** buscar la marca en el IMPI (clases 9 y 41) y registrarla.
- **Logo** (`brand/fierro_gen.py`, letras dibujadas a mano, sin fuentes de terceros):
  - Hexágono con degradado limón y brillo, F en cursiva de acero cepillado y una chispa.
  - Palabra FIERRO en bloques con chaflanes y cursiva de 12°.
  - Archivos: `fierro-logo.svg/png`, `fierro-mark*.svg`, `fierro-palabra*.svg`, `fierro-1024.png` y `preview-icono.png`.
  - Ícono adaptativo de Android dentro de la zona segura, logo del encabezado y versión rosa para el Modo Ella.
- **Nombre:** se cambió "Mi Progreso" por **FIERRO** en todos los textos visibles, en el nombre de la app, en el reloj y en el portapapeles.
  - Se conservan las claves internas (`miprogreso.v1`, el paquete `com.zoidan.progreso` y las copias de seguridad): los datos siguen al actualizar.
- **Entrada animada** (`brand.css`):
  - El hexágono se dibuja, la F entra de golpe, brilla la chispa y suben "FIERRO" y "DALE FIERRO".
  - Dura 1.5 s, no bloquea toques y se omite con "reducir movimiento".
- **Más de CBum** (`cbum.js`):
  - "Sus 10 mejores ejercicios" en dos entrenos (tren superior y pierna).
  - "Lo esencial para un físico estético" (hombro, brazo y femoral) con caminata inclinada como cardio (`cd6`).
  - "Su día de espalda": activación escapular, jalón neutro cerrado, remo moderado, remo con pecho apoyado, máquina y curl en polea apretando.
  - Indicaciones por ejercicio y por entreno, y principios: longevidad, rango con contexto, no todo al fallo, simplicidad y tempo.
  - Nueva técnica: "Negativa lenta (tempo)".
  - Nuevos ejercicios: "Remo con pecho apoyado (mancuernas)" y "Colgado en barra con retracción escapular".
- Pruebas: e2e v54. Build versionCode 56.

## 45.1 · Pecho con apretón y Brazo superserie
- Dos videos de CBum subidos por el usuario, vistos cuadro por cuadro. El de pecho trae subtítulos en español en pantalla; el de brazo no trae subtítulos y el audio no se pudo transcribir en este entorno (el modelo de transcripción está bloqueado por la red), así que esa ficha se armó solo con lo que se ve.
- Fichas nuevas `cb-pecho2` / `cb-w7` y `cb-brazo2` / `cb-w8`; 4 ejercicios nuevos en el catálogo; técnica `squeeze` (apretón 2 s + bajada en 4 s).
- Contador dentro de la sesión (`cbTempo`): APRIETA 2-1 → BAJA 4-3-2-1 por rep, con vibración y conteo de reps. No guarda nada.
- Prueba v55. Regresión corrida: v9 v10 v22 v50 v53 v54 persist, nutrición y ovf 320/393, todo OK. La batería completa no se corrió.

## 45.2 · Versión navideña
- `navidad.js` / `navidad.css`. Se prende sola del 1 de diciembre al 6 de enero; Perfil → "Modo navideño" cambia entre Automático, Siempre y Apagado (`DB.profile.xmas`).
- Nieve ligera (22 copos, sin animación si el sistema pide menos movimiento), gorro sobre el logo, entrada con "FELIZ NAVIDAD" y acento rojo.
- Inicio: tarjeta "12 días de FIERRO" con cuenta regresiva a Nochebuena y 12 esferas; cuenta días activos (entreno, actividad o carrera) del 1 dic al 6 ene. Al llegar a 12 sale el logro una sola vez por temporada (`DB.profile.xmasDone`).
- WOD navideño `xm1` (escalera 12 → 1) en CrossFit.
- Prueba v56. Regresión: v9 v10 v22 v41 v50 v53 v55 persist y ovf 320/393/360 OK con el modo encendido. La batería completa no se corrió.

## 46.0 · Nutrición: pestaña Aprende
- Material de nutrición que compartió el usuario (20 puntos de salud, 15 de culturismo y consejos prácticos) y tres videos: CBum sobre comidas libres, CBum sobre alimentos para definir y Chuyst (pasta y aguacate). Los videos se leyeron por los subtítulos en pantalla; el audio no se pudo transcribir aquí.
- `nutriplus.js` / `nutriplus.css`. Pestaña nueva **Aprende** (antes de Ajustes):
  - "Tu semana": alimentos distintos (meta 35), % de comidas con 3 grupos, plantas y % de calorías de caprichos (meta 10–15 %).
  - ¿Hambre o antojo? (5 preguntas, solo orienta y remite a un profesional).
  - Comida libre (la prueba de CBum): eliges el día, la app pregunta al día siguiente cómo te fue y con 3 registros da un veredicto. Se guarda en `DB.nutri.free`.
  - Tasa de sudor (Sawka 2007 / ACSM), guardada en `DB.nutri.sweat`.
  - Cómo leer etiquetas (NOM-051).
  - Conocimiento: unas 35 entradas nuevas en `NUTRI_KB`. Cada una dice de dónde viene: evidencia citada, guía de salud pública o "material educativo / material que compartiste". La nutrigenética (LEPR, FTO, DRD2…) se marca como campo en desarrollo, sin recomendaciones por gen.
- Hoy (solo en definición): tarjeta "Volumen casi gratis" con lechuga, pico de gallo y licuado de proteína en un toque.
- Plan: se separan "Sin lácteos (alergia)" de "Intolerancia a la lactosa" y se agrega "Sin gluten (celiaquía)".
- Alimentos nuevos: pico de gallo (estimado de receta) y kéfir (USDA).
- El conocimiento sale de Ajustes; ahí queda un botón a Aprende.
- Nada de esto es consejo médico. La app lo dice en Aprende y en la herramienta de hambre.
- Prueba v57.

## 46.1 · Nutrición en la barra de abajo
- Nutrición tiene su propio botón en la barra (antes estaba escondido y se entraba por Perfil o por Hoy; esas entradas siguen).
- Con 7 botones, el activo crece más y la letra de su nombre baja un poco para que "Nutrición" y "Progreso" quepan completos desde 320 px (`nutriplus.css`).
- Prueba v58 (320/360/393, las 7 pestañas). Regresión: v57 v9 v10 v22 v41 v50 v55 v56 persist, nutrición y ovf 300/320/360.

## 46.2 · Restaurantes con tabla oficial
- FatSecret Platform API descartada: sus condiciones (punto 1.5) obligan a borrar o volver a pedir los datos antes de 24 h, prohíben la extracción automática en masa (1.7.iv) y piden atribución en cada pantalla (1.3). Además, los planes gratis solo traen datos de EE. UU. y la llave exige registrar IPs fijas.
- En su lugar, `restaurantes.js` con 161 productos tomados de tablas oficiales mexicanas:
  - **Subway México:** PDF "Información nutrimental", noviembre de 2025 (sándwiches y series de 15 cm, ensaladas, panes, aderezos, quesos, carnes extra y postres).
  - **Panda Express México:** PDF "Información nutricional y alergénica" en pandaexpress.com.mx. Es de 2017; las porciones venían en onzas y se pasaron a gramos. Sin bebidas.
  - **Carl's Jr. México:** fichas del menú en carlsjr.com.mx (30 productos). 16 fichas del sitio no traen datos y no se incluyeron. A Teriyaki Burger le falta la grasa total y se calculó con "calorías de la grasa ÷ 9".
  - Se guardan por 100 g a partir de la porción publicada; al elegir el platillo, la unidad "porción" da los valores originales. También se guarda el sodio de cada porción y se muestra con la fuente.
  - Revisión: en los 161, las kcal cuadran con 4P + 4C + 9G (tolerancia 25 %).
- No se incluyeron por falta de tabla mexicana descargable:
  - McDonald's y Dairy Queen: su sitio rechaza descargas automáticas (403).
  - Burger King México: solo publica alérgenos.
  - Domino's y Chili's: no hay tabla de México.
  - Casa de Toño, Monkeys Papas, Mr Sushi y Sushi Roll: no publican información nutricional; el sitio de Sushi Roll no respondió.
  - Para esas sigue el botón "Escribir macros a mano o restaurante".
- Registro de comidas: nueva lista "Restaurantes" con botones por cadena. "Todos" ya no mezcla los restaurantes. La búsqueda sí los encuentra ("subway pollo").
- Prueba v59.

## 46.3 · Las otras 9 cadenas
- Se quitaron platform.fatsecret.com y oauth.fatsecret.com de la red del entorno.
- Fuentes descargables y libres que sí se usaron (ambas son de dominio público):
  - **USDA FoodData Central, SR Legacy (abril de 2018).** Trae productos de marca analizados en laboratorio:
    - McDonald's: 45
    - Burger King: 18
    - Domino's: 10
    - Son recetas de EE. UU. y se marcan "(EE. UU.)". Ejemplo: Big Mac 563 kcal en el USDA contra 541 kcal en mcdonalds.com.mx.
  - **USDA FNDDS 2021–2023 (FoodData Central, octubre de 2024).** Se usan platillos genéricos parecidos, marcados "(genérico)", para las cadenas sin datos. La fuente aclara que no son la receta del restaurante.
    - Casa de Toño (18): pozole, sopes y gorditas, flautas, enchiladas, quesadillas, tacos, tamales, chilaquiles.
    - Mr Sushi y Sushi Roll (11): rollos y nigiris. Se advierte que los rollos con queso crema o empanizados suelen tener más.
    - Monkeys Papas (3).
    - Dairy Queen (7): helado suave, sundaes y malteadas, sin Blizzard.
    - Chili's (7): fajitas, nachos y hamburguesas.
- Descartadas:
  - Sitios oficiales de Dairy Queen (www y static) y McDonald's México: rechazan descargas automáticas (403) y no se intentó brincar el bloqueo.
  - PDF de Burger King en bbbprograms.org: solo trae combos infantiles, sin macros.
  - Open Food Facts: no tiene productos de McDonald's México.
- Porciones en unidades reales: rebanada o pizza entera, rollo de 8 piezas, plato de pozole de 2 tazas, orden de papas, etc. El sodio se muestra por porción.
- Las cadenas quedan en una fila que se desliza de lado.
- 280 productos en total; las kcal cuadran con los macros en todos.
- Prueba v59 ampliada.

## 46.4 · Cocina de CBum
- Nutrición → Aprende → "Cocina de CBum" (`cbcocina.js`): 15 recetas de comidas que Chris Bumstead mostró en sus videos de "full day of eating", agrupadas por fase:
  - Definición: prep del Olympia 2022, 5 semanas antes (BarBend).
  - Regreso: feb. 2023 (Fitness Volt).
  - Volumen: off-season 2023 (Fitness Volt, Generation Iron).
  - De tus videos: lechuga, pico de gallo y licuado.
- Cada receta indica su momento respecto al entreno: después del cardio en ayunas, pre, post, a media jornada, última comida o entre comidas. También explica por qué él la come así e incluye ingredientes en gramos, pasos, cambios para México y la fuente.
- "Su porción" muestra las cantidades que él dijo. "Tu porción" escala la receta a tu proteína por comida (metas ÷ comidas del plan), con un factor limitado a 0.35–1.5 y redondeo a 5 g.
- Los macros salen de la base de la app. Cuando él dio los de su app, se muestran aparte y se explica la diferencia (marcas, crudo/cocido).
- "Registrar en hoy" abre el registro con los ingredientes ya cargados, en la comida que corresponde a su momento.
- Bloque "Cómo come alrededor del entreno" con 6 reglas.
- Ingredientes nuevos tomados de USDA SR Legacy: puré de calabaza, crema de almendra, pavo molido 93/7, bacalao, bisonte, mostaza, cátsup, sriracha y harina.
- Supuestos:
  - Los pesos son los que él dijo (la papa, en crudo).
  - El pavo 95/5 se aproxima con 93/7.
  - Pan Ezekiel → pan integral; mezcla Birch Benders → harina; proteína vegana → whey.
  - Cuando él no dio cantidades (brócoli, lechuga, arroz de la cena, recetas de tus videos), se marca en la receta.
- Prueba v60: lista, fases, reglas, su/tu porción, registro y overflow a 320/360.

## 46.5 · Código de barras por capas
- **Dónde:** en Registrar comida, un botón con el ícono de código de barras junto al buscador. Hay una lista nueva, "Mis productos".
- **Capa 1 · Escanear:** abre la cámara trasera.
  - Si el sistema ofrece `BarcodeDetector`, la app lo usa. Si no, usa ZXing (`vendor/zxing-0.21.3.min.js`, Apache-2.0, licencia en `vendor/zxing-LICENSE.txt`), que se carga solo al escanear y funciona sin internet.
  - Lee EAN-13, EAN-8, UPC-A y UPC-E, y revisa el dígito verificador.
  - Para evitar errores con mala luz, pide la misma lectura dos veces seguidas.
  - También se puede teclear el número.
- **Capa 2 · Mis productos:** lo escaneado o capturado se guarda en `DB.nutri.prods` (dentro de `miprogreso.v1`, solo en el teléfono). Al volver a escanearlo sale sin internet. También aparece en la búsqueda.
- **Capa 3 · Open Food Facts:** se consulta solo si el interruptor está encendido (lo está de entrada: Nutrición → Ajustes → Código de barras).
  - Solo se envía el número del código. El WebView agrega "FIERRO-Android" al user agent, como pide Open Food Facts.
  - Si faltan datos, se abre la captura con lo que sí trajo.
  - Se cita la fuente: Open Food Facts, licencia ODbL, datos de la comunidad. Cada producto tiene el botón "Corregir datos".
- **Capa 4 · Captura de la etiqueta:**
  - Nombre, marca, porción, kcal, proteínas, carbohidratos, grasas y sodio.
  - Se puede capturar por 100 g o por porción. Al cambiar de una a otra, los valores se convierten.
  - Validaciones: P+C+G ≤ 100 g por 100 g; kcal ≤ 950 por 100 g.
- **Sin conexión o con el interruptor apagado:** se pasa directo a la captura.
- **Android:** solo cambió el user agent. Los permisos de cámara e internet ya existían.
- **Prueba v61:**
  - Cámara falsa con un EAN-13 real dibujado (`ean13.py` + ffmpeg); la lee ZXing.
  - Open Food Facts simulado: encontrado, no encontrado y sin conexión.
  - Mis productos sin red, captura por porción, conversión 100 g ↔ porción, interruptor apagado (0 llamadas), persistencia tras recargar y overflow a 320/360.
- **Sin probar:** la lectura con la cámara de un teléfono real (luz, enfoque) y si el WebView del teléfono trae `BarcodeDetector` o usa ZXing.

## 46.6 · Respaldo en tu nube
- **Dónde:** Más → Copia de seguridad → "Respaldo en tu nube" (`nube.js` y puente `bk*` en `MainActivity`).
- **Cómo funciona:** con el selector de Android eliges o creas un archivo en Google Drive, Dropbox, OneDrive, etc.
  - Se guarda un permiso persistente sobre ese archivo (SharedPreferences "nube"). No hace falta cuenta, proyecto en Google Cloud ni servidor propio.
  - La app de la nube se encarga de subirlo.
- **Cuándo se escribe:** unos 60 s después de cada cambio (con debounce), al pasar la app a segundo plano y a los 5 s de abrirla.
  - Solo si cambió algo: se compara un hash FNV de los datos más el número y la fecha de las fotos.
- **Formato:** el mismo de Exportar, con `auto: true`, en una sola línea JSON seguida de `\n`.
  - Al sobrescribir se prueban los modos "wt", luego "rwt" y al final "w".
  - Si un proveedor no recorta el archivo, al restaurar se lee solo la primera línea. `importBackup` también lee solo la primera línea.
- **Seguridad de los datos:**
  - Al conectar un respaldo que ya existe (teléfono nuevo) no se escribe nada (`hold`) hasta restaurarlo o confirmar que se sobrescribe.
  - No se escribe automáticamente si el teléfono tiene menos de 2 días de datos y el respaldo pesa más de 50 KB.
  - Los datos del ciclo menstrual no se incluyen salvo que se marquen; las fotos sí, con opción para quitarlas.
  - Si el archivo quedó en la memoria del teléfono y no en una nube, aparece un aviso.
- **Errores mostrados:** permiso perdido, archivo borrado y proveedor que no acepta escritura. Se reintenta en el siguiente cambio.
- **Prueba v62 (puente simulado):**
  - Crear, respaldo al minuto, sin cambios no se escribe, ciclo excluido, respaldo al salir, error y recuperación.
  - Teléfono nuevo: pausa, restaurar con basura al final del archivo.
  - Aviso de archivo local; overflow a 320.
- **Sin probar:** el selector y la escritura real en Google Drive o Dropbox de un teléfono. En particular, falta comprobar que Drive conserva el permiso y acepta sobrescribir.

## 46.7 · Pulido de interfaz (primera pasada)
- Causa principal de que "se salgan los títulos" en el teléfono: el WebView agranda el texto según la letra del sistema (`textZoom` = `fontScale`), y las pruebas siempre se habían hecho al 100 %.
  - Ahora se respeta con tope: `setTextZoom` queda entre 85 % y 115 %.
  - Nueva auditoría `tests/e2e/textaudit.mjs <ancho> <zoom> [shots]`. Detecta texto cortado, botones o etiquetas cortos partidos, títulos con una palabra sola en la última línea y texto fuera de su caja.
- `ui.css` (se carga al final):
  - `text-wrap: balance` en títulos y botones, y `pretty` en párrafos.
  - Los encabezados de sección con nota a la derecha mandan la nota al siguiente renglón en lugar de partir el título.
  - Tarjetas de cifras del perfil más parejas.
  - La nieve navideña va detrás del contenido y más tenue (antes parecían manchas sobre el texto).
- Barra inferior:
  - Ícono y nombre siempre visibles (antes solo el activo tenía nombre).
  - 6 secciones: Hoy, Plan, HYROX, Comida, Progreso, Perfil. Logros sale de la barra; sigue en Perfil y en el inicio, y al abrirlo se ilumina Perfil.
- Botón +: se esconde mientras tapa un botón o un campo y vuelve al hacer scroll (`ui.js`).
- El botón del inicio dice "Empezar" (antes "Empezar entrenamiento", que se partía en dos líneas).
- Logo personal de HYROX en la barra: ajustado para el estado activo y para que no se corte a 360 px.

## 46.8 · Imágenes para todos los ejercicios y una app más fácil de entender
### Imágenes
- 34 fotos nuevas de Free Exercise DB (dominio público, The Unlicense), a 420 px como las demás.
  - Cubren los 21 ejercicios de gym que no tenían foto y los pasos de rutinas que sí existen en esa base.
  - Algunas son aproximaciones: el péndulo usa la sentadilla hack, el belt squat la sentadilla con mancuerna y la elevación tibial la elevación inversa en Smith.
- `exfotos.js`: 30 posturas propias animadas de yoga y pilates (figura articulada de `hxart.js`). Esos movimientos no tienen foto libre.
- Sled push, sled pull, burpees y carrera usan las ilustraciones de HYROX. Burpees no tiene fotos en la base libre.
- Fases de cardio (calentamiento, fuerte, descanso…): figura corriendo con barra de intensidad, o icono si es descanso.
- Dónde se ven:
  - Reproductor guiado: la imagen va arriba del número verde y alterna posición inicial y final.
  - Temporizador HYROX, listas de pasos de rutinas y rutinas HYROX, y retos (miniaturas).
- Auditoría (`tests/e2e/xvshot.mjs`): 0 nombres sin imagen entre los 93 pasos de rutinas y los 150 ejercicios.

### Orden (Fases 1–3)
Nada se borró; todo se movió. Los datos no cambian.
- **Barra de 5:** Hoy · Entrenar · Comida · Progreso · Perfil.
  - Entrenar abre el centro HYROX si tu disciplina es HYROX, y se ilumina Entrenar.
  - Si no es tu disciplina, el centro HYROX es una fila dentro de Entrenar.
  - Logros vive en Progreso.
- **Hoy:** lo que toca, "Tu día" y tu semana.
  - "Tu día" son 4 cuadros (entreno, comida, agua, peso) con su palomita. Un toque registra; agua suma 250 ml.
  - Abajo, una sola idea del día. Lo demás (12 piezas) va en "Ver más de hoy".
  - El reto navideño queda como listón.
- **Perfil:** 5 entradas (Tu perfil y objetivo, Ajustes, Herramientas, Tus datos y respaldo, Ayuda). Cada una abre su subpantalla con Volver; el botón atrás de Android también regresa.
- **Botón +:** el único lugar para registrar.
  - Principales: peso, comida (abre el registro con buscador y escáner), agua, entreno, foto y medidas.
  - Secundarios: otra actividad y cómo dormiste. Exportar pasó a Tus datos.
- **Comida:** de 8 pestañas a 4 más un engrane.
  - Hoy: resumen y por comida.
  - Plan: estrategia y plan del día.
  - Avance: gráficas e historial (se llama Avance para no confundirse con la pestaña Progreso de la barra).
  - Aprende: ahora incluye las guías de salud que estaban en Hoy.
  - El engrane abre Ajustes.
- **Entrenar:** tu sesión va primero y el Coach IA después. Las 7 sesiones de atletas quedan en una fila: "Rutinas de atletas".
- **Aprende:** una biblioteca reúne rutinas de atletas, cocina de CBum, nutrición, suplementos, mente y hábitos y HYROX. Se abre desde la idea del día y desde Perfil › Ayuda.
- **Recorrido:** ahora son 3 pasos (Hoy, el +, cada cosa en su lugar) y se puede repetir desde Ayuda.
- **Pantallas vacías:** Comida › Por comida, Historial y Progreso dicen qué hacer y traen un botón.
- **Nombres más simples:**
  - HYROX Lab → Centro HYROX
  - Laboratorio de rendimiento → Análisis de rendimiento
  - Proyecto Atleta → Plan Atleta
  - Herramientas y laboratorios → Herramientas
  - "Cambiar rutina" → "Cambiar"
- **Medición antes → después** (`tests/e2e/antesdespues.mjs`, 393 px; solo cuenta lo visible, sin lo que queda dentro de pliegues cerrados):

| Pantalla | Antes | Después |
|---|---|---|
| Perfil | 4.1 pantallas, 21 botones | 0.7 pantallas, 5 botones |
| Comida | 1.5 pantallas, 8 pestañas | 1.0 pantalla, 4 pestañas |
| Entrenar | 2.1 pantallas | 1.7 pantallas |
| Hoy | 1.7 pantallas | 1.4 pantallas |
| Barra | 6 | 5 |

- **Prueba v63:** barra, bloques de Hoy, agua en un toque, peso y comida abren, Ver más, 5 subpantallas con regreso, nada perdido de Perfil, re-render y botón atrás, Logros en Progreso, botón + y la redirección HYROX solo desde la barra.

## 46.9 · Lo que pidieron los testers (6 teléfonos)

**1. Rutinas a tu antojo** (`misrutinas.js`, `facil.js`, `app.js`)
- "Mis rutinas": una sola pantalla con tu semana (día por día), tus entrenos y tus rutinas guardadas. Se abre con ✏️ Editar en la tarjeta de rutina y desde "Cambiar".
- Todo se guarda al instante. Borrar ya no pregunta: aparece **Deshacer** (entreno, día, rutina guardada, ejercicio dentro del editor).
- Renombrar la semana, duplicar un entreno, borrar los que no usas, vaciar la semana.
- Varias rutinas guardadas (`DB.profile.myRoutines`): "Usar" cambia de una a otra sin perder nada; editar la que está en uso actualiza esa misma.
- Si el asistente de 3 pasos o una rutina de la app reemplaza tu semana, la anterior se guarda sola.
- Editor de entreno: botón ⇄ para cambiar un ejercicio por otro conservando series/reps; guardar o cancelar regresa a "Mis rutinas".

**2. Fotos reales en lugar de dibujos** (`exfotos.js`, `hxtimer.js`, `strength.js`)
- Nuevas fotos (Free Exercise DB, dominio público): Sled push, Sled pull, carrera (todos los km y fases de cardio), torsión supina, estiramiento de una y dos piernas, teaser.
- Cronómetro HYROX: foto real en carrera, sled push, sled pull, remo, farmers y lunges.
- Siguen con ilustración (no hay foto libre): 26 posturas de yoga/pilates, burpees, SkiErg y wall balls. Para esas, la ficha del ejercicio tiene **"Poner foto real"**: el usuario toma o elige su foto; se guarda solo en el teléfono (`fierro.exfotos`, 420 px). No entra en el respaldo en la nube.

**3. Histórico de tiempos HYROX** (`hxhist.js`)
- Progreso → HYROX → "Histórico" (primera vista) y botón en Centro HYROX.
- Por prueba (carrera completa, 1 km fresco, running bajo fatiga, cada estación): gráfica por fecha (más arriba = más rápido), último vs anterior, desde el primero (s y %), contra tu récord, y la lista con ▼ verde más rápido / ▲ rojo más lento.
- Usa solo tiempos reales de `hx().results` (cronómetro, pruebas escritas y carreras oficiales).

Pruebas: v64 nueva (rutinas, deshacer, persistencia, histórico, fotos, foto propia) + v63, v62, v61, v60, v59, v57, v58, v9, v10, v22, v41, persist, ovf 300/320/360/360 oscuro 1.15, 29 unitarias: sin errores. `v64ovf` 320/393 con letra 1.15: sin cortes.
Sin probar en teléfono real: tomar la foto con la cámara desde la ficha (selector de archivos de Android).

## 47.0 · La personalización primero

Feedback de testers: veían una rutina "de la app" y un botón "Crear" del Coach IA, y no entendían que podían armar la suya.
- Al terminar el registro, la rutina recomendada se copia **a tu semana** (lunes a domingo) y queda como tuya y editable (`mrAutoAdopt`, una sola vez, solo si aún no entrenaste con la de la app).
- Tarjeta "Tu rutina · hecha a tu medida" justo después de "Tu plan de hoy": días tocables, botón principal **Editar mi semana**, y como opciones **Que la IA la arme** y **Rutinas listas**. La tarjeta suelta "Coach IA · Crear" se oculta.
- Día de descanso → "Poner un entreno este día" abre directo el editor con ese día marcado.
- Quien elige una rutina de la app "tal cual" la conserva; no se vuelve a convertir.
- `routineToWeek(key)` separa los datos de la pantalla en `personalizeRoutine`.

Pruebas: v65 nueva + v64…v9, v10, v22, v41, persist, ovf: sin errores.
Fotos de Wikimedia Commons: en proceso (el servidor limita la velocidad; script en segundo plano).

## 47.1 · Sistema de recomposición corporal

Idea de Daniel, basada en el documento "Quema de grasa natural efectiva": no son artículos ni otra calculadora, sino un bloque en **Hoy** que interpreta cómo responde el cuerpo en definición.

- **Dónde:** Hoy, justo después de "Tu día". Aparece solo en definición (motor de nutrición en definición, o fase del perfil en definición si el motor está apagado).
- **4 indicadores:** promedio de peso de 7 días (y cambio contra la semana anterior), ritmo de pérdida en % del peso por semana (regresión de 21 días; si hay pocos datos, diferencia de promedios), proteína diaria (7 días con comidas registradas contra el objetivo) y pasos promedio.
- **Interpretación:** ritmo adecuado de 0.4 a 0.75 %, "algo lento pero válido" de 0.25 a 0.4 %, lento por debajo, rápido hasta 1 % y peligroso arriba de 1 %. Proteína: cumplida al 100 %, prácticamente cumplida desde 90 %. Pasos: se sugiere mejorar si no llegan a 10 mil o a tu promedio + 1,500. Sueño: menos de 6.5 h es alerta, menos de 7.5 h se puede mejorar. Fuerza que baja más de 5 puntos es alerta.
- **Tu siguiente objetivo:** una sola prioridad, en este orden: bajar demasiado rápido → proteína → sueño → pausa → pasos → estancamiento → fuerza → faltan datos → mantener.
- **Pausa a mantenimiento (diet break):** se recomienda con 10 o más semanas en déficit, con 4 o más semanas de estancamiento cumpliendo el plan, o con fatiga (la fuerza baja y duermes menos de 7 h). Dura 1 o 2 semanas y suma el déficit real a `nutri.adj`, aunque el piso de seguridad lo haya recortado, para comer en mantenimiento. Termina sola en su fecha (al abrir la app) o con "Terminar la pausa ya". Todo queda registrado en el historial de ajustes. Las semanas en déficit se cuentan desde el fin de la última pausa.
- **Plan para esta semana:** 4 puntos que se adaptan a tus datos.
- **¿Y los quemadores?** Su efecto es pequeño (30–80 kcal al día) y ninguno sustituye el déficit. Cafeína máximo 400 mg. **No usar** clembuterol, yohimbina ni sinefrina. La app nunca los recomienda; hay una prueba que lo verifica.
- **Archivos:** `recomp.js` (función pura `rcAnalyze`, datos, pausa y bloque), CSS `.rc-*` en ui.css, `.rc-card` en `keep()` de orden.js.
- **Pruebas:** `tests/unit/recomp.test.mjs` (13 pruebas), `tests/e2e/v66.mjs` (aparece solo en definición, 4 indicadores, interpretación, objetivo, quemadores, pausa: aplicar, persistir, terminar sola, y desbordamiento a 320 px con letra 1.15). Las pruebas anteriores y las de desbordamiento pasan.

## 47.2 · Press de hombro Hammer Strength en Tu Planet Fitness

- Daniel confirmó que su Planet Fitness tiene un Hammer Strength Shoulder Press.
- **Nuevo ejercicio "Press de hombro Hammer Strength":** hombro, compuesto, patrón empuje vertical, máquina en lb. Tiene foto real de Free Exercise DB (Leverage_Shoulder_Press, dominio público).
- **Nueva máquina `hammersp` en Tu Planet Fitness:** está en la sección de discos, que ahora se llama "Magnum y Hammer Strength". Se marcó como "varía por club" porque no está en todos los clubes, así que solo entra a las rutinas si el usuario marca Sí.
- **Sustitutos:** si la tienes, es el primer sustituto del press militar con barra en PF; si no, sigue el Smith. Se agregó su descripción en PF_WHY.
- **Importar desde Strong/Hevy:** "Shoulder Press (Plate Loaded)" e "Iso-Lateral Shoulder Press" ahora se traducen a este ejercicio.
- **Prueba:** `tests/e2e/v67.mjs`. Además pasan todas las pruebas anteriores.

## 47.3 · Catálogo completo de polea y remo Hammer Strength

- Daniel pidió todos los ejercicios de polea ("no tenemos casi nada de polea") y confirmó que su PF tiene remo Hammer Strength.
- **Nuevo `poleas.js`** (se carga después de data.js) con 73 ejercicios de polea más el remo Hammer Strength. Cada uno trae sus pasos, su error común y sus músculos.
  - Las polea pasaron de **19 a 91**: pecho 13, espalda 17, hombro 17, bíceps 11, tríceps 16, abdomen 11, pierna y glúteo 6.
  - Hay 3 patrones nuevos con pasos y músculos: manguito rotador, encogimiento y antebrazo.
- **Fotos:** 68 con foto real de Free Exercise DB (dominio público), 58 de ellas descargadas en esta versión. Sin foto (se ven con dibujo): elevación en Y, curl bayesiano, patada de tríceps, extensión katana, abducción y curl femoral en polea.
- **"Cruce inverso en polea (deltoide posterior)":** es el ejercicio que le enseñaron a Daniel (manos cruzadas, cada mano en la polea contraria). Sus pasos explican cómo agarrar los cables.
- **Remo Hammer Strength:** foto Leverage_Iso_Row y máquina `hammerrow` en Tu Planet Fitness (varía por club, entra a las rutinas solo si se marca Sí). Si está marcado, es el primer sustituto del remo con barra y del remo en T.
- **Buscador de ejercicios:** nuevo filtro de equipo (Polea, Máquina, Mancuernas…, con conteo). Escribir "polea" o "cable" muestra todos los de polea, aunque el nombre no lo diga.
- **Importar desde Strong/Hevy:** mapeos para iso-lateral row, reverse cable fly, cable crossover, straight arm pulldown, lat pulldown, pushdown, pull-through, kickback y Pallof.
- **Prueba:** `tests/e2e/v68.mjs`. Además pasan todas las pruebas anteriores.

## 47.4 · Dietas de película

- **Petición de Daniel:** qué comieron Tom Holland (Spider-Man), Chris Hemsworth (Thor), Brad Pitt (Aquiles en Troya) y Zac Efron (Baywatch), en Comida y por momento del día: Desayuno, Entretiempo, Comida, Entrenamiento y Cena. Se interpretó "Entretenimiento" como Entrenamiento.
- **Archivo nuevo:** `cinedietas.js`. Son 4 actores × 5 platillos, cada uno con ingredientes en gramos, pasos, por qué lo comía y su fuente.
- **Etiqueta de fuente en cada platillo:**
  - "Lo dijo él o su entrenador"
  - "Reportado por la prensa"
  - "Ejemplo con sus reglas"
- **Qué tan documentado está cada actor:**
  - **Holland:** el mejor documentado, por sus entrevistas con Men's Health.
  - **Hemsworth:** lo contó Luke Zocchi (8 comidas de unas 450 kcal cada 2 horas).
  - **Pitt:** no hay entrevista directa, todo es menú de la prensa.
  - **Efron:** Patrick Murphy nunca publicó el menú, solo las reglas. Se incluye la advertencia de Efron de que no era sostenible (insomnio y depresión). La app no menciona diuréticos como recomendación.
- **Porciones:** "Tu porción" y "Su porción" reusan cbkScale. "Registrar en … de hoy" usa los momentos de la app: entretiempo y entrenamiento quedan como Snack.
- **Ingredientes nuevos:** quinoa, pasas, leche de almendra, pan pita integral, pechuga de pavo y bacalao, este último si no estaba ya.
- **Dónde está:** una tarjeta en Comida › Hoy y en Plan, y una herramienta en Comida › Aprende.
- **Pruebas:** `tests/e2e/v69.mjs` (incluye 320 px con letra 1.15). Además pasan todas las pruebas anteriores.
- **Límite:** de 17 páginas solo se pudieron abrir 3, porque los demás sitios están fuera de la red de la sesión. El resto se tomó de resúmenes de búsqueda con sus fuentes.

## 47.5 · Bebidas (126)

- **Petición de Daniel:** un apartado de bebidas, como batidos y tés, con más de 100 y dividido en uno "para marcar" y otro "para aumento muscular".
- **Archivo nuevo:** `bebidas.js`, con 126 bebidas, 63 por objetivo. Cada una tiene ingredientes en gramos o ml, pasos por categoría, un tip y macros calculados con la base de la app.
  - **Para marcar:** promedia 88 kcal y ninguna pasa de 350.
  - **Aumento muscular:** promedia 393 kcal.
- **Categorías:** batidos de proteína, licuados, tés e infusiones, café, aguas y recuperación.
- **Búsqueda:** hay un buscador. Al abrir, se elige la pestaña según tu fase (volumen o definición).
- **Ingredientes nuevos:** agua, té/infusión, café, matcha, cacao, canela, jengibre, limón, apio, kale, kéfir, dátil, linaza, bebida de coco, agua de coco y caseína.
- **Honestidad:** en "Para marcar" se aclara que ninguna bebida quema grasa; ayudan si sustituyen refrescos y jugos. Los batidos con claras piden claras pasteurizadas.
- **Dónde está:** una tarjeta en Comida › Hoy y en Plan, junto a Dietas de película, y una herramienta en Aprende. "Registrar en hoy" agrega los ingredientes a la comida de la hora actual.
- **Pruebas:** `tests/e2e/v70.mjs` (incluye 320 px con letra 1.15). Además pasan todas las pruebas anteriores.

## 47.6 · Ilustraciones entregadas (solo versión personal)
- `FOTOS_FIERRO.zip`: 22 PNG de 10 ejercicios, sin `creditos.txt`. Estilo de banco comercial 3D; licencia no confirmada.
- Decisión del dueño: usarlas solo en su versión. Van en `assets/www/personal/ex/` (420×280, fondo blanco; carpeta en .gitignore, no se sube al repositorio) y se mapean en `personal/ex/fotos.js` sobre `EX_PHOTO` con la ruta `../../personal/ex/<id>`.
- Burpee: de 4 cuadros se usan el de cuclillas (`-0`) y el de plancha (`-1`); aplica a Burpees y Burpees (penalización).
- **Antes de distribuir:** borrar la carpeta `personal/` completa y su `<script>`; esos 10 ejercicios vuelven a dibujo o foto prestada.
- Pruebas: los 22 archivos cargan sin 404 (`xvFind` → `ph`); v68 v70 v67 v57 v41 v22 sin errores.

## 47.7 · Entrenar sin fricción (comentarios de testers)
Testers: cambiar de disciplina obligaba a pasar por el asistente del Coach IA; el selector de ejercicios se veía chico; crear rutinas se sentía pesado.
- **Disciplina en un toque** (`entrenar.js`): "Cambiar" abre una hoja con las 8 disciplinas; un toque cambia y conserva rutina, récords e historial. El Coach IA queda como opción ("Rehacer mi rutina con el Coach IA"). En el Centro HYROX hay un "Cambiar" arriba para volver al gimnasio.
- **Selector grande**: tarjetas en 2 columnas con foto 3:2, nombre de 15 px, filtros por músculo y por equipo, contador y botón fijo "Añadir N ejercicios". La biblioteca "Ejercicios" y el cambio de un solo ejercicio usan el mismo selector.
- **Entreno rápido**: botón arriba en Entrenar → eliges ejercicios → empiezas. Sin chequeo ni preguntas de molestias (siguen en las sesiones de tu rutina). "Libre" también arranca sin preguntas.
- **Entreno nuevo**: primero eliges ejercicios; el nombre se pone solo por músculos (editable) y los días son opcionales.
- Pruebas: v71 nueva (393 y 320 px). v25, v68 y v48 actualizadas al nuevo selector; v25 y v48 ya fallaban antes de esta versión por pantallas viejas (sin relación).

## 47.8 · Comida sin culpa y en pocos toques
Basado en el reporte "nivel supremo" (Fase 1, puntos 1 y 2): la culpa y la fricción son las razones principales por las que se abandona una app de nutrición.
- **Sin culpa** (`comida.js`): "kcal por encima" pasa a "kcal sobre tu meta", sin color de alerta, con la nota "Un día arriba no cambia tu progreso: la app ajusta con tu promedio de la semana".
- **Repetir lo de ayer**: en Comida → Hoy, bajo los horarios, botones "Desayuno de ayer" / "Comida de ayer" para los horarios vacíos de hoy. **1 toque**, con Deshacer.
- **Registra en 1 toque** (dentro de Registrar comida): "Lo mismo que ayer" y "Tu desayuno de siempre" (combinaciones repetidas 2+ días en 2 semanas, más las comidas guardadas). **2 toques** desde Comida (horario + opción). Antes: 4 o más.
- En Hoy, las tarjetas de Dietas de película y Bebidas bajan al final: lo primero es tu día.
- Pruebas: v72 nueva (393 y 320 px), incluye Deshacer y el caso de comer de más.

## 47.9 · Calistenia en Planet Fitness (desde cero)
- Nueva disciplina **Calistenia** en "¿Qué entrenas hoy?". Prueba de 30 s (días, lagartijas, dominadas, sentadillas) que fija tu escalón en 7 escaleras: dominada, remo, lagartija, fondo, pierna, glúteo y core.
- Todo con equipo de Planet Fitness: máquina asistida, barra del Smith para remo invertido, bancos, zona PF 360 (barra y TRX). Si tu club no tiene el equipo de un escalón, usa el más cercano que sí.
- Plan de 3 días (cuerpo completo A/B/C, lun-mié-vie) o 5 días (tracción, empuje, pierna, día técnico a la mitad de tu máximo, cuerpo completo).
- "Subir" se ilumina cuando haces el tope del rango en 2 sesiones; botones − / + para ajustar a mano.
- 4 reglas del informe "Frecuencia y recuperación en calistenia": 1–3 RIR, volumen semanal, cuidar tendones (36–72 h), descarga 30–50 %.
- El Coach IA no rehace la rutina mientras estás en calistenia; al volver a Gimnasio regresa tu semana de antes.
- 11 ejercicios nuevos con instrucciones (negativas, remo en TRX, remo pies elevados, lagartijas declinadas y arquero, fondos en paralelas, búlgara y a una pierna a banco, hollow, L-sit, rodillas colgado). Sin foto propia todavía: usan el ícono del patrón.
- Pruebas: v73 nueva (393 y 320 px) y regresión completa en verde; v65 falla igual sin estos cambios (depende del día de la semana).

## 48.0 · Carga y descarga (las tres formas)
Basado en el informe "Días de carga y descarga en el gimnasio" (Bell y col. 2023; Coleman y col. 2024; Escalante y col. 2021; Campbell y col. 2020 / Peos y col. 2020). Código: `assets/www/cargadescarga.js`.
- **Entreno · Semana de descarga inteligente.** No por calendario: se propone solo cuando coinciden 2+ señales en tus datos (2+ ejercicios estancados 3 semanas, mismos pesos con 1+ rep menos en reserva, molestias en 2+ días en 14, 3+ días de 7 con poca energía/sueño/mucho estrés, 6+ semanas seguidas sin descarga). Con 1 señal solo avisa. 3 opciones: menos series (mitad de tus series), menos peso (−15 % y 3–4 RIR) o descanso activo. 7 días con fecha de regreso, sin récords, termina sola. No vuelve a proponer en 21 días; "Ahora no" la pospone 7. Funciona en Gimnasio, CBum y Calistenia.
- **Dieta · Descarga = marcar.** Ritmo 0.5–1 %/semana (recomposición ahora acepta hasta 1 %, igual que la estrategia). Días altos opcionales: 2 días (por defecto tus días de pierna) con ~4.5 g/kg de carbohidratos y 5 un poco más bajos, mismo total semanal; nunca por debajo del mínimo seguro. Aviso de día alto/bajo en Comida → Hoy.
- **Dieta · Carga = volumen.** Tarjeta con el superávit y su ritmo (0.25–0.5 %/sem), aviso si subes > 0.7 %/sem con botón para bajar 150 kcal. Al salir de definición, las calorías suben por pasos (+150 a +250 por semana, máximo 4 semanas) en vez de saltar de golpe; se puede ir directo.
- **Competencia / fotos.** Guía en Aprende → "Carga y descarga" con las 3 formas, la carga de carbohidratos en 3 etapas, checklist y riesgos. La app no calcula cortes de agua ni de sodio.
- Pruebas: v74 nueva (393 y 320 px), unitarias nutri 29 y recomp 13.

## 48.1 · Vitrina de gimnasio por músculo
- "Ver toda la vitrina" de Gimnasio abre primero la lista de músculos: pecho, espalda, hombro, bíceps, tríceps, cuádriceps, femoral, glúteo, pantorrilla y cuerpo completo. Cada uno muestra sus medallas, el porcentaje y la que tienes más cerca.
- El estante de cada músculo agrupa por tipo (fuerza máxima, fuerza relativa, progresión, peso corporal) y por ejercicio.
- Volver regresa un nivel: medalla → músculo (en el mismo punto del scroll) → lista de músculos → Logros. Funciona igual con el botón atrás de Android.
- Chips por músculo dentro del estante Gimnasio de la pestaña Logros.
- Nuevas escaleras de fuerza máxima: jalón, press de hombro con mancuernas, elevaciones laterales, curl con mancuernas, extensión de tríceps, press agarre cerrado, extensión de cuádriceps, curl femoral y talones. Cada una trae medallas de sesiones y de % de mejora. Las que ya cumplías con tu historial se guardan sin avisos en cascada.
- Pruebas: v75 (393 y 320 px) y la regresión v57–v74, v9, v22, v41 y persist, todas sin errores. v45, v46 y v48 ya fallaban antes de este cambio (la pestaña Logros ya no está en la barra).

## 48.2 · Cerebro de temporada, potencial natural y método CBum
- **Temporada** (Progreso y Entrenar): físico en volumen → definición → mantenimiento, o HYROX o carrera.
  - Bloques de 4 semanas de carga + 1 de descarga.
  - Volumen: las series por músculo grande suben ~2 por semana. Intermedio va de 12 a 18; principiante tope 14; avanzado tope 20. Cada bloque nuevo empieza 2 series más arriba.
  - Definición: ~80 % del volumen alcanzado, con la intensidad igual. Si duermes poco o la fuerza cae, baja otro 15 %.
  - Mantenimiento: 10 series.
- **Lee el historial:**
  - Fuerza por músculo: 1RM estimado de 3 semanas contra las 4 anteriores.
  - Series de la semana contra la meta, series que trae tu rutina, tendencia de peso, cintura, grasa estimada, pasos y sueño.
- **Ajusta solo:**
  - Al empezar cada sesión suma series (máximo 2 por ejercicio) a los músculos que tu rutina deja debajo de la meta. En definición quita series de más. Nunca en descarga ni con el chequeo en "reducir". Lo explica en la sesión.
  - En la semana 5 programa la descarga (se puede deshacer).
  - El mapa muscular y los avisos usan la meta de la temporada.
- **Propone el cambio de fase** con un botón; nunca lo hace solo:
  - Volumen → definición: 12 semanas o más con grasa ≥ 20 % (H) o ≥ 30 % (M), o cintura +4 cm, o 24 semanas, o un show a 18 semanas o menos.
  - Definición → mantenimiento: peso meta, grasa ≤ 11 % (H) o ≤ 20 % (M), 16 semanas, o fuerza cayendo con mal sueño.
  - Mantenimiento → volumen: después de 3 semanas.
  - El cambio también mueve la fase de nutrición.
- **Ritmo de peso:**
  - Volumen: si subes > 0.7 %/sem, propone −150 kcal; si subes < 0.1 %/sem, +150 kcal.
  - Definición: si bajas > 1 %/sem, +150 kcal. Si te estancas: primero pasos, luego cardio 20 min × 5 y al final −150 kcal (como CBum).
- **Reglas por fase:** series, RIR 1–3 (fallo solo en la última serie), frecuencia, cardio sin interferencia, proteína por comida (0.4–0.55 g/kg), hambre, sueño (Nedeltcheva 2010) y la lección de CBum 2022 → 2023.
- **CBum en definición:** si una serie baja más de 12 % del peso que manejabas a reps parecidas, avisa: "sostén tus cargas".
- **Potencial natural** (Aprende y Temporada):
  - Masa magra máxima con Casey Butt (coincide con la tabla del PDF: 81.0 y 88.8 kg) y FFMI.
  - Brazo estimado 41–45 cm para estructura promedio, contra tu medida, con una explicación honesta sobre los 50 cm.
  - Cambio a tríceps sobre la cabeza (Maeo 2023) y bíceps y tríceps como prioridad (+3 series).
- **Medallas de brazo medido** (32–50 cm) en los estantes de Bíceps y Tríceps.
- **El método de CBum** (en Rutinas de atletas y en Temporada): 3 fases, lo que sí y lo que no copiar, todo como "inspirado en".
- **HYROX y carrera:** fase por semanas a la carrera (base, construcción, específico, afinar) y pesas en mantenimiento (10 → 4 series).
- **Pruebas:**
  - v76 (393 y 320 px) pasa sin errores.
  - Regresión sin errores: v57–v75, v9, v22, v41, persist, ovf 300 y 320, y las unitarias nutri (29) y recomp (13).
  - v75 se ajustó porque las medallas de brazo viven en dos estantes.

## 48.3 · Bloque 3: definir sin perder músculo y entender tu cuerpo
- **Comida → Hoy:**
  - Franja "Proteína por comida": meta de 0.4–0.55 g/kg en cada comida, gramos por desayuno, comida y cena (el snack solo si lo registraste) y cuántas comidas la cumplen hoy.
  - En definición, si duermes menos de 7 h en promedio, aviso con el dato de Nedeltcheva 2010; abre "Qué pasa en tu cuerpo".
- **Suplementos con tu peso:**
  - Creatina 3–5 g, con carga opcional de 0.3 g/kg.
  - Cafeína 3–6 mg/kg, máximo 400 mg y nada después de las 4 pm.
  - Proteína en polvo solo para cubrir lo que te falta: tu meta menos tu promedio de 7 días.
  - Beta-alanina y citrulina; vitamina D y omega-3 solo con deficiencia.
  - Nivel de evidencia A, B o C y la lista "No gastes en".
- **Guía de fotos de progreso:** botón en Progreso → Fotos y en Aprende.
- **Mitos del gimnasio:** 10 mitos, cada uno con la realidad y su fuente.
- **Qué pasa en tu cuerpo:** volumen y definición, cada uno con 5 puntos (agua y glucógeno, ritmo real de músculo, mesetas, hambre, NEAT, variación diaria).
- **Lo que no te dicen:**
  - Definición extrema (Rossow 2013).
  - Diuréticos y cortes de agua: la app nunca los calcula.
  - Esteroides, SARMs e insulina, con sus riesgos.
  - Qué hacer si ya usas: análisis y médico.
  - Ningún protocolo.
- **Dónde está:** en Aprende y en las herramientas de Temporada; el botón ← Volver regresa a donde estabas.
- **Pruebas:**
  - v77 (393 y 320 px) pasa sin errores.
  - Regresión sin errores: v57–v76, v9, v22, v41, persist, ovf 300 y 320, y las unitarias nutri y recomp.

## 48.4 · CBum natural · 5 días (4 etapas)
- **Rutina de 5 días** (L, M, Mi, V, S), inspirada en el estilo de Chris Bumstead y adaptada a naturales:
  - Empuje.
  - Jalón.
  - Pierna (cuádriceps).
  - Torso estético (hombro y brazos).
  - Femoral y glúteo.
- **Frecuencia y FST-7:** cada músculo 2 veces por semana en lugar de su rotación de 8–9 días. FST-7 una vez por músculo, al final y en máquina o polea (7 × 8–12, 30–45 s de descanso).
- **Series por semana en volumen:** pecho 17, espalda 20, hombro 16, cuádriceps 17 y femoral 17. Bíceps y tríceps llevan 8 directas; la Temporada completa lo que falte para tu meta.
- **4 etapas**:
  - Volumen: todo.
  - Definición: básicos igual, accesorios −1 y FST de 5 series.
  - Mantenimiento: 3 / 2 / 4.
  - Semana pico: 2 series sin fallo, FST de 4 series y nada de cortar agua.
- **Recomendación de etapa:** sale de la Temporada, de la fase de comida o de tener un show a 1 semana o menos.
- **Instalación:**
  - Guarda la rutina anterior en Mis rutinas y se puede deshacer.
  - Elige en cada ranura el primer ejercicio disponible en tu gym.
  - Al cambiar de etapa respeta los ejercicios que hayas cambiado.
- **Ajustes automáticos:**
  - Al cambiar de fase en la Temporada, la etapa cambia sola.
  - El Coach IA ya no la reemplaza cada 4 semanas.
- **En la sesión:** aviso plegable "FST-7 de hoy" con cómo hacerlo.
- **Dónde está:** en Rutinas de atletas, en El método de CBum y en las herramientas de Temporada.
- **Pruebas:**
  - v78 (393 y 320 px) pasa sin errores.
  - Regresión sin errores: v57–v77, v9, v22, v41, persist, ovf 300 y 320, y las unitarias.

## 48.5 · Tu semana por etapas (cualquier rutina) y medalla en cada ejercicio
- **"Tu semana por etapas"** es la vista del CBum natural aplicada a cualquier rutina personalizada (Coach IA, Mis rutinas o CBum).
  - **Dónde está:** en Entrenar, en Mis rutinas y en las herramientas de Temporada.
  - **Etapas:**
    - Volumen: series originales.
    - Definición: básicos igual y accesorios −1 (mínimo 2).
    - Mantenimiento: 3 en básicos y 2 en accesorios.
    - Semana pico: 2 series sin fallo.
  - Guarda las series originales de cada ejercicio (`w.stBase`), así que volver a volumen las regresa exactas.
  - La etapa se guarda en cada entreno (`w.stK`), así que "Deshacer" también la regresa.
  - **Ajustes automáticos:** si la rutina ya usa etapas, la Temporada la cambia sola al cambiar de fase. Si el Coach rehace la rutina, conserva la etapa.
- **Medalla siguiente en cada ejercicio:**
  - **Dónde aparece:** en la semana por etapas, en el CBum natural y en cada tarjeta de la sesión (cerrada: 1 medalla; abierta: la más cercana también).
  - **Qué muestra:** primero la medalla de fuerza (máximo en kg), luego la más cercana: × tu peso, % de mejora o sesiones. Peso corporal: reps seguidas.
  - **Ejercicios sin familia propia:** "reps con peso" calculadas con tus mejores series de ese ejercicio. Si es nuevo, la primera medalla de reps con peso que te falta.
  - **Texto:** "faltan 7.5 kg", "falta 1 rep", "faltan 3 sesiones". Borde dorado si vas en 90 % o más.
  - Al tocarla abre la medalla, y el botón ← Volver regresa a la semana.
- **Pruebas:**
  - v79 (393 y 320 px) pasa sin errores; comprueba que press banca a 92.5 kg diga "100 kg · faltan 7.5 kg".
  - Regresión sin errores: v57–v78, v9, v22, v41, persist, ovf 300 y 320, y las unitarias.

## 48.6 · Tu semana real
- **Tira de 7 días (L, Ma, Mi, J, V, S, D)** en Hoy (debajo de tu meta) y en Entrenar. Cada día lleva una clave y un nombre según lo que hiciste:
  - **Gimnasio:** músculos con al menos 18 % de tus series del día.
    - Bíceps + tríceps se nombran "brazo", y 2 o más de cuádriceps, femoral y glúteo, "pierna". Si son 4 grupos o más, "Cuerpo completo".
    - Ejemplos: "Hombro y pecho" (Ho·P), "Pierna" (Pi).
  - **HYROX (H):** sesiones del Centro HYROX, resultados o WOD de HYROX.
  - **Carrera (C)** con km. **Actividades:** Yoga (Y), Pilates (Pl), Bici, Caminata, etc.
  - **Sin actividad: Descanso.** Hoy muestra lo que toca o Descanso.
  - **Días que vienen:** el entreno planeado, nombrado por sus músculos.
  - Varias cosas el mismo día se unen con "+".
- **Detalle de un día:** al tocarlo ves cada ejercicio con sus series, y si el plan decía otra cosa: "Tu plan decía…; hiciste… El cerebro cuenta lo que hiciste". Hoy, con un entreno pendiente, trae el botón "Empezar".
- **Tarjeta de rutina (rutina personalizada):** lo ya hecho aparece con ✓ y su nombre real; lo que viene, con el nombre de sus músculos.
- **Pruebas:**
  - v80 (393 y 320 px, con el reloj fijo en sábado) pasa sin errores.
  - Regresión sin errores: v57–v79, v9, v22, v41, persist, ovf 300 y 320, y las unitarias.

## 48.7 · Foto del plato (sin internet)
- **Reconocimiento dentro del teléfono.**
  - Usa el modelo *AIY Vision Classifier Food V1* de Google, que reconoce 2,023 platillos. Corre con *MediaPipe Tasks Vision 0.10.21* en WebAssembly. Ambos son Apache 2.0; las licencias están en `vendor/mp/LICENSE.txt`.
  - La foto se recorta, se reduce a 384 px y se analiza en el WebView. No se sube a ningún lado ni se guarda.
  - En Chromium tarda unos 0.2 s en cargar y 0.1 s por foto. En un teléfono real aún no está medido.
- **117 platillos con macros**, ligados a más de 200 etiquetas del modelo. Son mexicanos y de comida rápida o internacional, por ejemplo: tacos (asada, pastor, carnitas, barbacoa), chilaquiles, enchiladas, pozole, birria, tamal, torta, hamburguesa, pizza, sushi, ramen y hot cakes.
  - Valores aproximados por 100 g, con una porción típica. El usuario elige ½, 1, 1½, 2 o 3 porciones.
  - Los platillos también aparecen en el buscador, en la categoría *Platillos preparados*.
- **Pantalla:**
  - Cámara en vivo o foto de la galería.
  - Hasta 4 opciones con su confianza (Seguro, Probable o Quizá). Con 35 % o más se preselecciona la primera.
  - Se ven las kcal y los macros, y "Agregar al plato" la manda a la canasta del registro.
- **Arma tu plato:** porciones con la mano (palma = proteína, puño = carbohidrato, dos puños = verdura, pulgar = grasa). Cubre los platos de gym, que el modelo no reconoce bien porque está entrenado con platillos, no con ingredientes sueltos.
- **Entradas:** un botón grande en Comida → Hoy y un botón de cámara junto al buscador del registro.
- **Android:** MIME para `.mjs` y `.wasm` en `MainActivity`.
  - El APK pasa de 12.5 MB a 35 MB por el modelo (21 MB) y el motor (9.5 MB).
- **Pruebas:**
  - v81 (393 y 320 px): cámara simulada, el modelo real corriendo, porción 1½ = 810 kcal, Arma tu plato, guardado, galería y botón atrás.
  - Regresión completa sin errores.
- **Pendiente:** precisión con fotos reales (no se pudieron descargar fotos de prueba) y velocidad en un teléfono real.

## 48.8 · Versión HTML y arreglos
- **Versión HTML:** `python3 tools/html.py` arma `dist/FIERRO-<versión>.html` (≈ 44 MB), un solo archivo con todo adentro: fotos, fuente, lector de códigos, PDF, eventos y modelo de comida.
  - Se abre con doble clic, sin internet ni servidor. Los datos se quedan en ese navegador y se pasan con Perfil → Exportar / Importar.
  - Si el navegador no deja guardar, avisa arriba.
  - No tiene lo que depende de Android: reloj, Health Connect, recordatorios y respaldo automático en la nube.
  - Lleva `personal/` (logotipos) igual que el APK: no publicarla. Nunca incluye `personal/ex`.
- **Arreglos en Tu semana (48.6):**
  - Con una rutina predefinida ponía Descanso aunque Hoy mandara entrenar. Ahora sigue el ciclo de la rutina (`swPlanned`).
  - "Empezar" en el detalle del día no hacía nada si el Coach cambiaba la rutina al abrir Entrenar.
- **Arreglo en Foto del plato (48.7):** el botón de Comida solo salía con una estrategia nutricional elegida. Ahora sale siempre.
- **Pruebas:** `html.mjs` (1280 y 393 px, `file://` sin red), v80 y v81 ampliadas, y regresión completa sin errores.

## 48.9 · Tu Top 10
- **`top10.js`:** los 10 ejercicios favoritos de Chris Bumstead (video de Jesse James West, "Top 10 Exercises To Build Muscle") contra la semana del usuario.
  - Cuenta cuántos de los 10 ya están en la semana (CBum natural = 7, `tp4` = 7, `pro` = 5). *Parecido* no suma, salvo que el equipo o una molestia impidan el original.
  - Cada ejercicio trae su versión según equipo y molestias, el consejo, la mejor serie, la siguiente medalla y el minuto del video. Si no hay una versión buena, dice que se salte.
  - "Poner en mi semana": cambiar uno del mismo movimiento (conserva las series) o agregarlo a un día que ya trabaja esa zona. Siempre con Deshacer y respetando la etapa. Una rutina de la app se copia primero.
- **Entradas:** Entrenar, Rutinas de atletas, el resumen del video y El método de CBum.
- **Video ligado:** `cb-top10` ya abre YouTube y sus minutos se corrigieron con la transcripción. El #3 acepta dominada o jalón supino, porque la traducción no lo deja claro.
- **No se copia:** sus kcal, su proteína ni sus 12 series de femoral.
- **Pruebas:** v82 (393 y 320 px) y regresión completa sin errores. `v54` está obsoleta desde que la biblioteca pasó a Rutinas de atletas; falla igual en 48.8.

## 49.0 · Comida más fácil (comentarios de amigos que usan FITIA)
- **Origen:** tres PDF (transcripciones de tutoriales y una experiencia de uso). Se tomaron ideas de uso; no se copió diseño, texto ni datos de FITIA.
- **`alimentos.js`:** 181 alimentos nuevos, generado con `tools/usda.py` desde USDA FoodData Central, SR Legacy (dominio público). Los macros se copian del archivo; el nombre, los sinónimos y las medidas caseras son nuestros, y las medidas son aproximadas.
- **`micocina.js`:**
  - **Buscador:** sinónimos, plurales, un error de dedo, cantidades ("9 tenders") y plato en una línea separado por comas. Lo básico sale antes que las cadenas.
  - **Crear alimento** sin código de barras (queda en Mis productos con id `mio_`). **Macros a mano** ya no borra el plato ni guarda sin horario.
  - **Mi cocina:** el plan usa solo lo marcado, respetando vegetariano, lácteos y gluten. Un grupo vacío lo resuelve FIERRO.
  - **Plan palomeable** en Plan y en Hoy. Lo palomeado es una comida normal con `pl = horario|papel`: quitar la palomita la borra y "Registrar" solo agrega lo que falta (antes se podía duplicar).
  - **Porciones** en gramos o con la mano, **igual o distinto cada día** y **lista del súper** (3, 7 o 14 días; crudo aproximado con rendimientos típicos).
  - **Calendario:** en rango ±10 % (igual que la adherencia), cerca ±20 %. Compara todos los días con la meta actual.
  - **Aviso de ajuste** (`nid` 112): sale solo cuando `nAdvice()` propone un cambio, una vez cada 14 días. El usuario acepta o rechaza; nunca se aplica solo.
  - **Etiquetas:** alto en sodio desde 300 mg por 100 g, alto en fibra desde 6 g por 100 g, alto en proteína desde 20 % de las kcal.
- **Arreglo:** "2 ⅓ piezas" de aguacate significaba dos tercios; ahora dice "⅔ pieza".
- **Límite:** no hay base compartida de productos como la de FITIA. FIERRO tiene su catálogo, Open Food Facts por código y lo que cada quien crea en su teléfono.
- **Pruebas:** v83 (393 y 320 px) y regresión. `v44`, `v45`, `v53` y `v65` fallan igual en 48.9.
- **Pendiente:** probar el aviso y la lista en un teléfono real.

## 50.0 · Anotar en un toque (videos sobre Hevy)
- **Origen:** dos PDF (transcripciones de un tutorial y una reseña de Hevy). Se tomaron ideas de uso; no se copió diseño, texto ni imágenes.
- **Medición (393×852, press de banca con historial, primera serie):** la tarjeta pasó de 1,282 a 636 px y el botón de guardar de 1,449 a 647 px, así que la serie se anota sin desplazarse.
- **`registro.js`:** sustituye `exerciseCard`; los módulos que la envuelven (etapas, temporada, CBum) siguen igual. Los principiantes conservan `guidedCard`.
  - **Tabla:** serie · antes · peso · reps · RIR · ✓, prellenada con `suggestion()`. Lo que se escribe en una serie se hereda a las de abajo que no se hayan tocado. Quitar la palomita devuelve los números a su renglón y borra su récord.
  - **Tipos:** calentamiento, fallo (RIR 0), drop set y las técnicas de siempre. El calentamiento marcado a mano vive en `sesión.wu`, no en `DB.lifts`: no cuenta en volumen, récords ni recomendaciones.
  - **Superseries:** `sesión.ss = {índice: grupo}` y, en la rutina, 5.º dato de la fila. El descanso empieza al cerrar la vuelta (el mayor del grupo). Las etapas conservan el grupo.
  - **Orden:** `sesión.ord` solo cambia la pantalla; los índices no se mueven, para no romper cambios, metas ni misiones. `sessNext` ahora también regresa a los ejercicios que saltaste.
  - **Notas** en `profile.exNotes`, **discos** en `profile.plates` (el peso incluye la barra; la del Smith se ajusta por máquina) y **sonidos** opcionales en `profile.snd` (apagados de fábrica).
  - **Celebraciones:** el récord y las medallas a pantalla completa esperan al resumen. En la sesión queda un aviso por ejercicio, arriba, y el trofeo en el renglón.
  - **Compartir:** PNG de 1080×1920 (oscura, clara o transparente) dibujado en el teléfono. Los pesos de las comparaciones son aproximados.
  - **Progreso** en la ficha del ejercicio: fuerza estimada, peso o volumen, récords e historial de 12 días.
- **No se hizo:** red social, porque exige servidores y moderación y sacaría datos del teléfono.
- **Pruebas:** v84 (393 y 320 px) y regresión. `v65` falla igual desde 48.9. `v44`, `v45` y `v53` están obsoletas y salieron de la regresión.
- **Pendiente:** probar en un teléfono real el sonido con música de fondo, compartir la imagen y un CSV real de Hevy.

## 50.1 · Lo que comiste hoy, primero

Comentario de testers: en "Registrar comida", "Lo mismo que ayer" y "Registra en 1 toque" tapaban lo importante.

- Se quitaron esos bloques del registro y también "Desayuno de ayer · 1 toque" de la pantalla Comida.
- En su lugar va la lista de lo que comiste ese día, por horario, con kcal, proteína, ✕ y Deshacer (vuelve al mismo lugar). Con más de 8 alimentos solo queda abierto el horario elegido.
- La lista se aparta al buscar o al elegir un alimento.
- Repetir lo de ayer o lo de siempre sigue disponible en la lista "Repetir", junto a Recientes y Favoritos.
- "Desayuno" ya no se corta en las pestañas de horario.
- Pruebas: v85 (393 y 320), v72 actualizada, regresión v57–v84.

## 51.0 · ¿Qué aparato es?

Pedido de 6 testers: tomarle foto a un aparato, en cualquier gym, y que FIERRO diga cuál es.

- **Dónde:** botón de cámara junto a "Entreno rápido" y junto al buscador de ejercicios. Sin bloques nuevos.
- **Qué hace (`aparatos.js`, `vendor/mac/mqcore.mjs`):** compara la foto con 51 tipos de aparato (TinyCLIP 45M a 8 bits, MIT), lee la placa con su nombre en inglés o español (PP-OCRv3, Apache 2.0) y recuerda los que la persona confirma. Todo en el teléfono, con ONNX Runtime Web en un worker que se cierra tras 2 minutos sin uso.
- **Resultado:** nombre, ejercicios, 3 pasos, último peso y "Entrenar aquí ahora" o "Añadir a mi entreno". Si duda, lo dice y pregunta qué movimiento haces.
- **Memoria:** `profile.macMem`, hasta 80 huellas numéricas de unos 0.7 KB; nunca la foto. Un puro letrero no se memoriza.
- **Medición en Chromium con 424 fotos etiquetadas (opción correcta en 1.º / entre 3 / entre 5):** máquinas de fuerza con una persona encima 33 / 52 / 63 % (154 fotos); cardio, barras y mancuernas 91 / 99 / 100 % (90); varios de gym 79 / 98 / 99 % (180). Con la pregunta del movimiento, fuerza sube a 45 / 69 % (medido antes en Python, con el modelo sin comprimir).
- **Memoria medida:** misma máquina en otra foto casi igual, 69 % reconocida; máquina nunca enseñada, 3.4 % confundida con otra (con 60 guardadas). Falta medir la misma máquina desde otro ángulo.
- **Placas:** 30 placas sintéticas giradas, borrosas y con ruido; el nombre se leyó bien en todas. No hay medición con placas reales.
- **Fotos de medición:** Free Exercise DB (dominio público) y dos conjuntos de Kaggle (MIT y CC0). Las de Kaggle no están en el repositorio ni en la app.
- **HTML:** no incluye esta función (el modelo triplicaría el archivo) y los botones no aparecen.
- **Pruebas:** v86 (393 y 320 px) con el modelo real, más la regresión.
- **Pendiente:** probar en teléfonos reales (tiempo, memoria y placas de verdad).

## 51.1 · Quitar series y reabrir un entreno

Comentarios de testers: "se agregan series pero no se quitan" y "terminé por accidente y ya no pude editar".

- **Causa 1:** quitar una serie sí existía, pero escondido en la hoja que abre el número de la serie. Ahora hay un **− Serie +** en la tarjeta. La hoja del número quita esa serie en concreto, guardada o pendiente, y ••• quita el ejercicio completo. Todo con Deshacer y sin tocar la rutina.
- **Causa 2:** un entreno terminado no se podía reabrir. Ahora se abre desde el resumen ("¿Te faltó algo? Seguir o corregir"), desde la fila de hoy en "Tu semana", al tocar un día o en Últimas sesiones.
- **Reabierto (`corregir.js`):** la pausa no cuenta en la duración; la flecha guarda, no borra; "Dejarlo como estaba" regresa series, récords y horas. Si se cierra la app, el entreno sigue abierto con todo.
- **De otro día:** conserva fecha y duración, no arranca el descanso y sus series no pasan a ser "la última vez".
- **Detalle del entreno:** cada serie se corrige con un toque.
- **Pruebas:** v87 (393 y 320), con principiante y rutina predefinida, más la regresión.

## 52.0 · ¿Por qué me estanqué?

Base: PDF "Por qué se estanca el crecimiento muscular en el fisicoculturismo".

- **Una sola regla de estancado (`stallInfo`, coach.js):** 3 semanas entrenando un ejercicio (2+ días) sin superar la mejor marca de las 9 anteriores (2+ días). No cuentan los días de descarga ni volver de una pausa de más de 3 semanas. Sustituye a las tres reglas que había en el coach, el plan y la temporada.
- **Diagnóstico (`freno.js`):** revisa sueño, estrés y cansancio → comida y peso → mismo ejercicio → series y esfuerzo → proteína y alcohol. Muestra la causa más probable, su dato y un cambio. Una causa medida pesa más que una supuesta: por eso "llevas muchas semanas con el mismo ejercicio" solo se propone si nada medido falla, aunque en la tabla del PDF va tercera. Si falta un dato, lo dice.
- **Prueba de 3 semanas, una a la vez:** se aplica sola (serie extra o menos, variante, +150 kcal, pausa, descarga, pista de esfuerzo) sin tocar la rutina. Al final dice si funcionó, si no era eso o si el cambio no se cumplió y no se puede saber. Lo que funcionó en series o variante se queda activo y se puede quitar.
- **Dónde:** una línea en el ejercicio estancado, en su pestaña Progreso, en Análisis, en Temporada y un renglón en Entrenar que se puede ocultar (ocupa el lugar del aviso de "1 señal de cansancio").
- **Descarga:** ya no entra por calendario en la semana 5; solo con 2+ señales y al menos una de cansancio real (pesos más pesados, molestias o poca energía). Sin ellas empieza el siguiente bloque.
- **Definición:** si la fuerza cae y bajas más de 0.7 % por semana, propone +150 kcal para acercarte a 0.5 %.
- **Alcohol:** opcional, en el chequeo ("Ayer tomé alcohol"), en Bebidas y en el diagnóstico. Las bebidas registradas en Comida se detectan por nombre.
- **Aprender:** guía "Si te estancas" y cuatro mitos nuevos (cortisol, vitaminas, descarga y "confundir al músculo").
- **Fuera a propósito:** porcentajes hormonales de un solo caso (como causa), límites genéticos y la pausa de 10 días como método para crecer (el estudio midió señales, no crecimiento).
- **Umbrales propios, no del PDF:** sueño < 6.5 h, estrés ≥ 3.5 de 5, 3+ reps de sobra, 85 % de la meta de series, 4 días con alcohol en 21, 8 semanas con el mismo ejercicio.
- **Pruebas:** v88 (393 y 320). v76 se actualizó porque la descarga ya no es por calendario.
- **Pendiente:** ver con datos reales de testers si la causa que propone les hace sentido.

## 53.0 · Descanso automático y recuperación por músculo

Base: PDF "Hipertrofia acelerada" y la petición de los testers. Todo en `recupera.js`.

- **Historial por músculo:** series, repeticiones, kilos y días de los últimos 7 días, 4 semanas y total. Está en Progreso → Gimnasio → Músculos.
- **Horas de recuperación:** 24 si el músculo solo ayudó; 36 (hasta 3 series), 48 (menos de 10), 60 (menos de 15) o 72. Se suman 24 h si la mitad o más de las series fueron al fallo, 12 h si moviste 25 % más kilos que tu promedio y 12 h si dormiste menos de 6 h. Tope de 96 h (48 en abdomen y pantorrilla). Una carrera de 8 km o más cuenta 24 h de pierna y una sesión de HYROX, 36 h.
- **Sugerencia:** compara el entreno que toca con la recuperación a la hora en que sueles entrenar. Si 35 % o más de sus series caen en músculos cansados, propone otro entreno de la misma rutina, o descansar si ninguno queda. Aparece al terminar un entreno, en Entrenar y en Hoy (solo si hay choque). No cambia la rutina; se puede ocultar una semana.
- **Descanso entre series:** usa el % del máximo estimado (o las repeticiones si no hay historial), si es compuesto, si llegaste al fallo y si se te caen 3 o más repeticiones. Compuestos 1:30, 2:00 o 3:00; aislamiento 1:15, 1:30 o 2:00; +30 s por fallo y +30 s por caída. Se mueve de −30 a +90 s del descanso de la rutina, entre 1 y 4 min. No toca superseries, ejercicios por tiempo ni rutinas con descansos de menos de 1 min.
- **Control:** tocar el cronómetro o el descanso del ejercicio abre "Automático / El de mi rutina / Fijo".
- **Error corregido:** en las rutinas por ciclo, un día de descanso se quedaba fijo hasta elegir otro día a mano. Ahora pasa solo al día siguiente. Si haces otro entreno por sugerencia, el pendiente queda para la próxima.
- **Honestidad:** 48–72 h y +24 h por fallo vienen del PDF. Los escalones por series, los +12 h, el 35 % y los segundos exactos son reglas propias. No se mide la recuperación real.
- **Fuera:** el PDF también trae divisiones, dietas y suplementos ya cubiertos en la app.
- **Pruebas:** v89 (393 y 320) más la regresión. Simulando 4 semanas de las 10 rutinas de la app, la sugerencia contradice el plan en 12 de 196 entrenos.

## 54.0 · ¿Grasa o hinchazón?

Origen: investigación del equipo sobre grasa abdominal e inflamación. Módulo nuevo: `assets/www/panza.js` (prefijo `pz`).

**Qué hace**
- **Señales de alarma primero.** Si se marca una, la app manda al médico (hoy o con cita) y no propone nada. En el embarazo tampoco.
- **Cinco preguntas** (seis en mujeres) separan hinchazón (cambia en horas) de grasa (cambia en semanas). Puede salir "las dos" o "no es claro".
- **Grasa:** revisa comida y peso, cardio, fuerza, sueño y estrés, fibra y alcohol con los datos guardados. Propone un cambio por 4 semanas. El resultado se lee en la cintura: cuenta como cambio desde 1 cm, y si el hábito no se hizo lo dice.
- **Hinchazón:** pasos en orden (estreñimiento, forma de comer, alimento que coincide, respiración), 2 semanas cada uno. Al terminar los pasos manda a un profesional.
- **Un solo cambio activo:** si había una prueba de "¿Por qué me estanqué?", se cierra al empezar esta.
- **Cintura entre estatura** en Medidas y Panza. Cada medida guarda dónde se tomó (`site`: punto medio u ombligo) y solo se comparan medidas del mismo punto. Las anteriores a 54.0 cuentan como ombligo.
- **Fibra del día** con datos de USDA (SR Legacy) para los básicos que no la tenían. Si falta el dato de un alimento, se dice "o más".
- **Molestias:** se anotan desde el botón +. Compara días con y sin cada grupo de alimentos (prueba exacta de Fisher, p < 0.05, mínimo 4 días de cada lado). Se presenta como coincidencia, no como causa. Con trigo no se propone quitarlo, para no estropear un análisis de celiaquía.
- **Respiración guiada** (4 s entra, 6 s sale) de 3, 5 o 10 minutos.
- Cinco mitos nuevos y un aviso para medirse a los 28 y 42 días, solo si ya se mide la cintura.

**Límites de seguridad**
- No propone bajar de peso a menores de 18, con IMC menor a 20 o con cintura/estatura menor a 0.43.
- No propone calorías por debajo del metabolismo basal estimado ni de 1,200 (mujeres) o 1,500 (hombres).
- Si el peso baja más de 1 % por semana, propone comer más y no sugiere más cardio.
- No mide "inflamación", no quema grasa localizada y no toca sodio ni agua para verse más plano.

**Arreglos de paso**
- La cintura del check-in semanal ahora también se guarda en Medidas.
- "Alto en fibra" y la fibra de los productos escaneados (si Open Food Facts la trae) ya se usan. En la captura manual hay un campo de fibra.

**Dónde está:** Progreso → Cuerpo → Panza, Aprende → ¿Grasa o hinchazón?, Comida → Aprende → Panza en paz. No se agregó nada a la pantalla de Comida.

**Sin probar en teléfono real.** Los umbrales de las preguntas son criterio propio basado en la investigación, no un cuestionario validado.

Prueba: `tests/e2e/v90.mjs`.

## 55.0 · Música al empezar y al lograr algo

Petición de Daniel, con dos audios suyos (FL Studio). Módulo: `assets/www/sonido.js` (prefijo `fx`). Audios: `assets/www/data/snd/inicio.mp3` (17 s) y `logro.mp3` (7 s).

- **Inicio:** suena al empezar gimnasio, WOD, sesión HYROX o carrera. La frase «DALO TODO CARAJOOOOOOO» sale en grande 4 segundos; CARAJO entra en el golpe del segundo 1.8. La voz del teléfono dice «¡Dalo todo, carajo!». No bloquea toques. Mientras suena hay un botón "Silenciar" arriba a la derecha. En carrera va sin el grito, porque ahí la voz da indicaciones.
- **Logro:** suena en récords (gimnasio, WOD, HYROX, carrera), medallas y meta de nutrición. Si ya está sonando, no se reinicia ni se encima.
- **Meta de nutrición:** proteína completa y calorías dentro de ±10 % de tu meta. Una vez al día.
- **Frases de Paddy Pimblett:** nueve citas publicadas, traducidas, con original y origen en Logros → Música. Se rotan sin repetir. No se usan las que hablan de atracones ni las que insultan a otros.
- **Mezcla:** Web Audio en vez de `<audio>`, para no pausar la música que la persona ya trae. Desde 55.1 suenan al volumen original de los audios (−9 y −6 LUFS); en 55.0 se habían bajado y no se oían.
- **Ajustes:** Progreso → Logros → Música. Cuatro interruptores y dos botones de prueba.
- El botón "Sonido" de la sesión ahora se llama "Pitidos", porque solo controla el palomeo y el descanso.

**Pendiente antes de Play Store:** permiso para usar el nombre de Paddy Pimblett y confirmar que los audios no traen muestras con derechos.

**Sin probar en teléfono real:** la mezcla con Spotify y la voz del teléfono.

Prueba: `tests/e2e/v91.mjs`.

## 56.0 · Música a todo volumen y Zeus 100% Whey

- **Audios masterizados para celular.** En el de inicio la música entraba a menos de la mitad que la batería: ahora va de −9 a unos −3 LUFS. El de logro va de −6 a unos −4 LUFS. Se reforzaron medios y agudos, que es lo que da la bocina del teléfono.
- **Vía de música normal** (`latencyHint: 'playback'`) en vez de la de baja latencia.
- **Volumen del teléfono:** sube a 90 % mientras suena y regresa solo (`fxBegin`/`fxEnd`). No lo sube con audífonos. En vibrar solo lo sube al empezar a entrenar, no en los logros. Se apaga en Logros → Música.
- **Otras apps:** pide que bajen su música mientras suena la de FIERRO (foco de audio con atenuación) y la suelta al acabar.
- **Vibración al ritmo de la batería.** Error corregido: los patrones de vibración nunca habían llegado a Android, porque la función nativa solo aceptaba un número. Ahora también vibran con ritmo las medallas.
- **Zeus 100% Whey** en la base de alimentos, con los datos de la etiqueta: scoop de 36 g, 139 kcal, 22 g de proteína.

**Sin probar en teléfono real:** el cambio de volumen, la atenuación de otras apps y la vibración. Prueba: `tests/e2e/v91.mjs` con un puente de Android simulado.

## 56.1 · Las repeticiones también cuentan (comentario de testers)

**Qué pasaba:** los récords ya contaban las reps, pero las medallas por ejercicio casi solo miraban los kilos. 60 kg × 20 valía lo mismo que 60 kg × 1.

- **Peso × reps** (`eq-*`, por ejercicio): nivel = peso × (1 + (reps − 1) / 30), con tope de 30 reps. 100 × 1, 82.5 × 8 y 62.5 × 20 ganan la misma medalla. Cada medalla enseña qué series la ganan y cuántas reps faltan con tu último peso. Es una equivalencia para comparar series, no un 1RM.
- **Series con esfuerzo** (`esf-*`, por músculo): series con RIR 0–3 anotado. Al fallo vale igual que con 3 en reserva, para no premiar pasarse.
- **% de mejora:** también con series de más de 12 reps, comparadas solo entre ellas.
- **Récord de reps:** tiene su pantalla en el resumen. En peso corporal nunca salía, porque solo se buscaba el de 1RM.
- **Siguiente medalla:** si tu última serie fue de 8 reps o más, sale primero la de peso × reps.
- Lo ya cumplido con el historial se guarda sin avisos. Las medallas de kilos no cambian.

**Límites:** el RIR es lo que cada quien anota y viene puesto en 2. La masa muscular crece parecido con unas 5 a 30 reps si la serie es exigente; la fuerza máxima sí pide peso alto, por eso siguen las dos escaleras.

Prueba: `tests/e2e/v92.mjs`. `v45` falla igual en 56.0 (prueba vieja).

## 57.0 · Nutrición: dos metas, tu peso y un "+" (comentarios de testers)

- La pestaña **Comida** ahora se llama **Nutrición**. El horario "Comida" (entre desayuno y cena) sigue igual.
- **Dos opciones arriba:** Hipertrofia y Déficit calórico, con las calorías ya calculadas con tu peso. Recomposición, mantenimiento y rendimiento siguen en "Otras metas".
- **¿Cuánto necesito?** Peso + días de ejercicio → calorías, proteína, carbohidratos y grasa antes de aceptar, y con qué alimentos juntar la proteína. Usa el motor que ya existía (`nCalc`, Mifflin-St Jeor); no hay fórmulas nuevas. Nada se guarda hasta "Usar esta meta", y se puede deshacer.
- Si la **Temporada** está encendida, cambiar de meta también cambia su fase, para que entreno y comida digan lo mismo.
- **Seguridad:** no propone déficit a menores de 18, con IMC menor a 20 ni con cintura ya chica; ofrece mantenerse. "Otras metas" pasa por el mismo filtro.
- **+ Alimento nuevo** en Hoy y arriba en el buscador: sin datos (se compara con uno parecido y se marca como estimado), con etiqueta o con código de barras. "Crear alimento" ya existía, pero estaba hasta abajo.

Prueba: `tests/e2e/v93.mjs`. Sin probar en teléfono real.

## 57.1 · Grasa corporal automática y "¿A quién le ganas?"

- **Bienvenida:** con peso, estatura, edad y sexo sale un primer estimado de grasa (Deurenberg, 1991). Si se da la cintura, cambia a RFM (Woolcott y Bergman, 2018).
- **Medidas:** al guardar la cintura aparece el porcentaje con su margen (±5 puntos), los kg de grasa, qué cambió desde la medida anterior y qué meta conviene. Cada fila del historial trae su estimado.
- **¿A quién le ganas?** Brazo, pecho y cintura junto a Tom Holland, Brad Pitt, Zac Efron, Chris Hemsworth, CBum y Arnold; también "con tu estatura".
- **Fuentes:** ninguna medida es oficial. Las de los actores vienen de sitios de famosos que no coinciden, así que se guarda el rango completo. Brazo de Pitt: 14.25–15.5 in; Hemsworth: 15–18 in; Holland: 13–14 in; Efron: 15–16 in; CBum: 20–21 in; Arnold: 22 in. No se encontró cadera de ninguno.
- **Reglas:** solo adultos. La cintura no se "gana". Con CBum y Arnold se avisa que reconocieron usar esteroides y se ofrece el techo natural. Las mujeres se comparan con su primera medida, porque no hay datos publicados con respaldo.
- **Error evitado:** la bienvenida se abre antes de que carguen los últimos scripts; el cálculo en vivo ahora espera a que estén listos.
- **Pendiente antes de Play Store:** permiso para usar nombres de famosos.

Prueba: `tests/e2e/v94.mjs`. Sin probar en teléfono real.

## 58.0 · Entrena con intención y rutina de Aaron Taylor-Johnson

- **Idea:** entrenar con una meta, no solo cumplir. Viene del método de trabajo que describe un libro de Kobe Bryant; aquí se adaptan ideas con palabras propias. No se usa su nombre, "Mamba" ni textos o fotos del libro.
- **Misión del día:** una sola línea en el entreno, sacada de `coachFor` (lo que FIERRO ya recomendaba). Orden: punto débil, lo pendiente de la vez pasada, compuestos. No abre ventanas al empezar.
- **Modo Zeus:** una repetición más que la mejor serie de los últimos 120 días. No se ofrece a principiantes, con cansancio, en descarga ni con dolor.
- **Cierre:** si salió la misión y qué mejorar; se recuerda la siguiente vez que toque ese entreno.
- **Punto débil:** el músculo con menos series contra su meta (`frSets` / `frGoal`) en 4 semanas, con al menos 6 días de entreno. Reto de 28 días: una serie más, o un ejercicio si la semana no trae ese músculo; con Temporada activa se usan sus prioridades. Al final compara fuerza y series. Solo cuenta como vencido si la fuerza subió 2 % o una repetición.
- **Medallas:** misiones (Primera misión → Zeus → Olimpo), Modo Zeus y puntos débiles vencidos.
- **Aaron Taylor-Johnson (Kraven):** torso/pierna, 2–3 × 6–10. Los días de torso son los publicados (Men's Health, Generation Iron); el de pierna no se encontró publicado y lo arma FIERRO, y así lo dice la app. No se copian keto extrema ni 500 kcal.
- **Fuera de esta versión:** estudiar tu video. **Pendiente antes de Play Store:** permiso para usar nombres de famosos.

Prueba: `tests/e2e/v95.mjs`. Sin probar en teléfono real.

## 59.0 · FIERRO en tu computadora por Wi-Fi

- **Qué es:** Perfil → En tu computadora. El teléfono da una dirección y un código; la computadora abre la misma app con los mismos datos. Decisión del usuario: Wi-Fi, no Google Drive ni servidor propio.
- **Piezas:** `WebLink.java` (servidor HTTP sin dependencias de Android, solo mientras está encendido), `enlace.js` (fusión y sincronización), `enlace-web.js` (arranque en la computadora) y `enlace.html` (código).
- **Datos:** viven en el teléfono. En la computadora se usa `sessionStorage`: al cerrar la pestaña no queda nada. Si se recarga con cambios sin enviar, se conservan en esa pestaña.
- **Fusión de tres vías** contra la última copia igual: altas, cambios y borrados de los dos lados. Si ambos cambian el mismo dato, gana el lado que está sincronizando (la computadora). Los objetos se actualizan en su lugar para no romper un entreno abierto, y no se repinta encima de una ventana o un campo en uso.
- **Protecciones:** copia previa y "Deshacer los cambios de la computadora"; el teléfono rechaza de golpe perder más de la mitad de las series o los días.
- **Seguridad:** código de 6 dígitos de un solo uso, cambia tras 5 errores; cookie HttpOnly + SameSite=Strict; revisión de Host y encabezado propio en POST; sin sesión solo se ve la pantalla del código. **Va por HTTP sin cifrar:** la app avisa que no se use en redes públicas. Se cierra sola tras 30 min sin uso.
- **Límites:** misma red, FIERRO abierto en el teléfono; hay redes que no dejan que los aparatos se vean entre sí. Lo que depende de Android (cámara, reloj, avisos) no funciona en la computadora. Las fotos nuevas del teléfono salen al recargar.

Pruebas: `tests/unit/enlace.test.mjs` y `tests/e2e/v96.mjs` (corre el `WebLink.java` real). **Sin probar en un teléfono ni en una red Wi-Fi reales.**

## 59.1 · Nada se pierde al armar un entreno (primer comentario de la versión de computadora)

- **Causa:** la ✕ de la ficha del ejercicio cerraba toda la hoja (en computadora no hay "atrás" de Android); seleccionar texto y soltar fuera contaba como tocar fuera; crear un ejercicio nuevo borraba los ya elegidos. Pasaba también en el teléfono.
- **Ahora (`seguro.js`):** mientras armas algo, ✕, Esc y atrás regresan un paso; tocar fuera no cierra si hay cambios; al cerrar o cancelar hay "Seguir" / "Deshacer"; el borrador sobrevive a recargar (`fierro.borrador`, 2 días, solo si el original no cambió).
- **Con mouse:** músculo, equipo y demás filtros se acomodan en varias filas; las tiras de tarjetas se arrastran; barras de desplazamiento discretas; el selector es más ancho (4 columnas).

Prueba: `tests/e2e/v97.mjs`.

## 60.0 · La página funciona sin el teléfono, y al revés

- **Pedido:** que la página responda aunque FIERRO no esté abierto, que lo hecho en un lado llegue al otro al encontrarse.
- **Copia propia en la computadora:** la página recordada y la versión HTML guardan sus datos y siguen normales sin teléfono. La HTML abre siempre (es un archivo); la dirección `192.168…` solo abre si el teléfono contesta.
- **Versión HTML:** Perfil → Conectar con mi teléfono (también en la bienvenida). Si ya tenía datos, pregunta si juntarlos. Si el teléfono cambia de dirección, lo busca en la misma red.
- **Teléfono en segundo plano:** `LinkService` (servicio en primer plano, tipo `connectedDevice`) mientras hay una computadora activa; termina tras una hora sin señal. El procesador se despierta 2 min por señal. "Atrás" minimiza en vez de cerrar. Al abrir la app se conecta sola si hay computadoras recordadas.
- **Base de comparación:** cada copia guarda contra qué base se comparó (`wl.sv` + IndexedDB, últimas 3). Si falta, se junta sin borrar nada y gana el teléfono en los empates. Si de golpe falta más de la mitad en un lado, pregunta.
- **Seguridad:** el código solo existe con la pantalla de conectar abierta (máx. 10 min) y se cierra tras 20 errores. Las computadoras recordadas entran con un token; el teléfono guarda solo su huella. CORS solo para `Origin: null` (archivo), nunca para otras páginas. Sigue sin cifrar: solo redes de confianza.
- **Límites:** los dos deben coincidir alguna vez en el mismo Wi-Fi. Si Android o la persona cierra FIERRO por completo, el teléfono no contesta hasta abrirlo. Si los dos cambian el mismo dato por separado, queda el de la computadora.

Pruebas: `tests/e2e/v98.mjs html` y `web`, `v96.mjs`. **Sin probar en teléfono real:** el servicio en segundo plano compila, pero cómo lo trata cada marca (Xiaomi, Samsung) solo se ve en el aparato.

## 61.0 · Lo que dice la evidencia

Base: PDF "FIERRO: qué dice la evidencia" (30 dic 2026), que revisó el código de la 60.0. Cada punto se comprobó antes de cambiarlo.

- **Pesos tras la descarga (falla real):** `lastTime` tomaba la descarga como referencia; 100 kg terminaba en 85 o 77.5. Ahora la salta (`lightTest`: semana de descarga, día de descarga o plan "modificar") y al volver pide igualar la última semana normal. Tampoco cuenta como caída en tendencias, protección de fuerza ni avisos.
- **Salto de peso:** si el siguiente peso es más de 10 % arriba, primero se suman reps hasta 15 (tope de criterio propio).
- **Ritmo al marcar:** 0.5–0.7 % ideal, hasta 1 % rápido, más de 1 % demasiado. El aviso "Ritmo rápido" no podía salir nunca.
- **Déficit de más de 500 kcal:** aviso, sin bloquear.
- **Textos:** creatina 3–5 g con cualquier comida; la pausa de dieta ayuda con el hambre, no "protege el metabolismo"; el dato de sueño dice masa magra y que fue un estudio de 10 personas (adultos con sobrepeso, según el resumen); carbohidratos alrededor de entrenar con cantidades; estudio de descarga de 2026 (19 principiantes).
- **Salud:** sin déficit para menores de 18 ni con IMC menor a 18.5 por ningún camino (Temporada, estrategia, objetivos sin estrategia, competidor). Aviso sobre trastornos de la alimentación al elegir déficit; diabetes, insulina y riñón en la carga de carbohidratos.
- **Descarga programada:** opcional, cada 5 o 6 semanas; avisa, no empieza sola. No aplica con Temporada de físico. Nueva señal: 2 ejercicios o más con dos semanas seguidas bajando.
- **Plan de 6 semanas:** torso/pierna, 10 series en pecho y espalda, esfuerzo 3-3-2-2-1 reps en reserva y descarga. Series y frecuencia: ACSM 2026; ejercicios y esfuerzo: criterio propio.
- **Aaron Taylor-Johnson:** su comida en Dietas de película. La proporción y los alimentos vienen del PDF (Men's Health, Fitbook); no se pudieron leer esas páginas desde aquí. Los platillos los arma FIERRO y así se dice.
- **Sin cambiar:** las metas semanales del mapa muscular (12–18 series) siguen arriba de las ~10 de la guía. Bajarlas cambia rutinas y avisos: queda a decisión de Daniel.

Prueba: `tests/e2e/v99.mjs`. Sin probar en teléfono real.

## 62.0 · Las máquinas con su foto

- **Pedido:** cambiar las fotos de las máquinas por las 48 del paquete "Maquinas Planet Fitness.zip" (30 dic 2026).
- **Derechos:** son de los fabricantes; el PDF del paquete dice que para una app hace falta permiso por escrito. Mismo criterio que las ilustraciones de la 47.6: **solo en la copia del dueño**. Van en `personal/ex/pf/` (en .gitignore) y las arma `tools/fotos_maquinas.py`. Se compilan dos versiones: `FIERRO-62.0-TUYA` (fuera del repositorio) y `FIERRO-62.0` (testers, fotos de dominio público).
- **Dónde salen:** selector, plan de hoy, entreno, ficha de técnica (la máquina primero; el movimiento sigue en las otras dos miniaturas), "¿Qué es?" y Tu Planet Fitness, que pasó de lista a cuadrícula con ficha por equipo.
- **Lo que no cambió:** ejercicios con barra, mancuerna, Smith o polea conservan su foto, porque ahí importa el movimiento. Una foto propia del usuario siempre gana.
- **Catálogo:** 9 equipos nuevos (8 que no estaban y las pesas rusas, que estaban dentro de la zona funcional). Entran como "varía por club": no cambian ninguna rutina.
- **Reconocimiento:** "¿Qué es?" acertó 29 de 40 fotos del paquete a la primera y 34 de 40 entre sus tres opciones.

Prueba: `tests/e2e/v100.mjs` (con y sin fotos).

## 62.1 · Zona funcional completa

- Segundo paquete de fotos: las mismas 48 (archivos idénticos) y 4 nuevas: **TRX, cuerdas de batalla, bandas de fuerza y Bosu**. Mismo trato: solo en la copia del dueño.
- Las cuatro entran al catálogo como "varía por club" y con para qué sirven. Sus ejercicios van en `ver`, que solo se muestra: no quita ni mete nada en las rutinas (el Remo en TRX de calistenia sigue igual).
- La tarjeta "Zona funcional PF 360" ya no menciona TRX ni pesas rusas, porque cada uno tiene la suya.

## 63.0 · 1,179 productos de restaurante

- **Origen:** investigación del equipo (`docs/Restaurantes-Cuadro-nutrimental.xlsx`, 30 dic 2026): 1,596 filas de 14 restaurantes. `tools/restaurantes_xlsx.py` la convierte en `restmx.js`.
- **Entran 1,179:** 291 oficiales de México (Domino's 218, McDonald's 73), 133 oficiales de EE. UU. o Canadá y 755 estimados. Cada uno lleva su etiqueta y los estimados llevan "≈".
- **No entran:** 174 sin datos, 32 marcados "A revisar", 51 de Burger King que solo traen calorías (contarían 0 g de proteína) y 159 de Subway, Panda y Carl's Jr. que ya teníamos y coinciden.
- **McDonald's y Domino's** pasan de EE. UU. a México. Quedan 6 productos de EE. UU. en McDonald's porque el dato mexicano tiene errores o no existe. Los demás salen de las listas, pero siguen vivos para registros y favoritos viejos.
- **Sin gramos, sin invento:** si el restaurante no publica peso, se registra por porción y no se muestran gramos. Las bebidas van en ml y las órdenes se pueden contar por pieza, salvo las que traen guarnición.
- **Pantalla:** primero la lista de restaurantes y dentro sus secciones; el buscador busca en ese restaurante y, si no está, en toda la app.
- **Verificado:** los 1,179 contra el Excel al registrar una porción; 6 rollos de Sushi Roll contra su menú oficial; la Teriyaki de Carl's contra su ficha. **No verificado:** McDonald's y Dairy Queen (sus sitios rechazan la consulta automática). La Fanta aparece con 0 kcal en McDonald's: se dejó con aviso.

Prueba: `tests/e2e/v101.mjs`.

## 64.0 · ¿Qué hago el jueves?

- **Pedido:** al editar la semana y tocar un día, ver "Libre" o las rutinas de CBUM, Tom Holland, Arnold…, adaptadas a Planet Fitness, y preguntar en qué gimnasio se entrena.
- **Qué pasaba:** ya se podía, pero dentro de un menú desplegable que nadie veía, y la semana mostraba los ejercicios originales hasta empezar la sesión.
- **Ahora (`dia.js`):** cada día abre una hoja con Libre, los cuatro atletas, tus entrenos y HYROX. Antes de poner un entreno se ven sus ejercicios, con "En vez de…" en los adaptados. Se deshace con un toque.
- **Gimnasio:** se pregunta una vez y queda a la vista con "Cambiar". Si cambias de gimnasio, máquinas o molestias, los entrenos de atletas se readaptan solos; los que editaste no se tocan.
- **33 entrenos** (20 de CBUM con su versión natural, 2 de Tom Holland, 4 de Aaron Taylor-Johnson, 7 de Arnold) comprobados en Planet Fitness y en gimnasio completo: ninguno pide equipo que no hay ni repite ejercicio.
- **Corregido:** el día de femoral del CBum natural repetía "Curl femoral sentado" en Planet Fitness.
- Chris Hemsworth, Brad Pitt y Zac Efron no salen: solo tenemos investigada su alimentación, no su entrenamiento.

Prueba: `tests/e2e/v102.mjs`.

## 65.0 · Zac Efron tal cual, y personalizar siempre

- **Pedido:** meter la investigación de Baywatch **sin cambiarle nada**, poder hacer solo una parte un día (p. ej. torso), poner la semana completa de quien sea y que siempre se pueda personalizar.
- **Rutina (`efron.js`):** los 3 días publicados por Men's Fitness/Coach con sus parejas, series, repeticiones y 60 s (24, 30 y 30 series, igual que el conteo del PDF). Además, la sesión de cuerpo completo que mostró Murphy, el circuito del elenco y su versión para casa. Lo que la fuente no dice se avisa: cantidad en dos ejercicios del circuito y descanso entre vueltas de la sesión completa.
- **32 ejercicios nuevos** con explicación. 15 fotos nuevas de Free Exercise DB (dominio público) y 1 armada con un cuadro de esas; los que no tienen foto fiel usan icono.
- **Primera rutina de la app con superseries.** Los saltos se cambian solos si cuidas la rodilla o marcas "Sin impacto"; TRX, Bosu, pelota y bandas, solo si marcas que tu club no los tiene.
- **Historia completa** en 8 temas, incluido lo que le costó. Diuréticos: solo como daño, sin dosis ni como opción. Dieta corregida: lo contó en 2022, no en 2021.
- **Personalizar (todos los atletas):** filtro Torso / Pierna / Cuerpo completo, palomita para quitar ejercicios antes de ponerlos, y semana completa eligiendo el día de cada entreno, repitiéndolo o dejándolo fuera. Lo que quitas se guarda como entreno tuyo.
- **Corregido:** si editabas un entreno de atleta y lo volvías a elegir, salía tu versión editada en vez de la original. Las repeticiones mayores de 50 (60 escaladores, 150 saltos) ya se respetan.

Prueba: `tests/e2e/v103.mjs`.

## 66.0 · Fotos al doble e ilustraciones con el músculo en rojo

- **Origen:** paquete del equipo "FIERRO - Ejercicios en HD.zip" (30 dic 2026): 268 ilustraciones, 426 fotos reales y 32 aparatos (idénticos a los de la 62.0/62.1).
- **Fotos libres, para todos:** las 236 parejas de `img/ex` se rehicieron desde el original de Free Exercise DB (dominio público) a 840 px, antes 420, en WebP. Tres ejercicios que no tenían foto ya la tienen: fondos en paralelas, lagartijas declinadas y elevaciones de rodillas colgado. Se compararon las asignaciones del equipo con las nuestras: ninguna estaba mal.
- **Ilustraciones, solo en la copia del dueño:** 255 vienen de homegymreview.co.uk y 13 de otros seis sitios, sin permiso para repartir. Van en `personal/ex/il` (en .gitignore) y las arma `tools/ilustraciones.py`. No se recortan ni se les quita la marca. En 13 la app avisa que son aproximadas.
- **Ficha de técnica:** la ilustración sale primero; la máquina y las fotos de inicio y final quedan a un toque.
- **Corregido:** el teléfono entregaba los `.webp` sin su tipo correcto.

Prueba: `tests/e2e/v104.mjs` (con y sin ilustraciones).

## 67.0 · Medallas por repeticiones y adiós al mito de "muchas reps para marcar"

- **Pedido:** corregir lo que señaló el PDF "¿Más peso o más repeticiones?", que se vea en Entrenar, y que haya medallas por hacer más repeticiones con mucho o con poco peso, porque eran pocas.
- **Hallazgo:** había 1,810 medallas, pero casi todas salían de 21 ejercicios y en la sesión solo salía un aviso genérico.
- **Medallas (`repmed.js`):** cualquier ejercicio tiene ahora 27 (15 si ya contaba reps de peso corporal): reps en una serie con el peso que sea, reps en total y veces que superas tus reps con el mismo peso. Por músculo: series pesadas (≤ 8), medias (9–15) y ligeras (16+), con el mismo valor. Más "Todoterreno", reps en un entreno y en la semana. Si se hicieran todos los ejercicios serían 9,156; el catálogo solo cuenta los que haces o tienes en tu semana.
- **Reglas:** una serie con 4 o más reps en reserva no cuenta como marca. Lo que se mide en segundos (plancha, hollow, L-sit) no suma reps. Las de un día y de una semana tienen tope (500 y 2,000) para no premiar pasarse.
- **Entrenar:** renglón "Medalla a tu alcance" con lo que falta hoy, hoja con la siguiente de cada ejercicio, medallas ganadas visibles durante la sesión con su nombre, y todas las de un ejercicio desde su tarjeta, su Progreso o la vitrina.
- **Bajar grasa:** rutina automática y Coach IA usan las mismas repeticiones y descansos que ganar músculo. Las rutinas que ya había armado la app se actualizan una vez, con aviso y Deshacer; lo que editó el usuario no se toca. A dieta, la sugerencia recuerda que mantener el peso ya es avanzar.
- **"Te sobraron 4 o más":** aparece en la siguiente serie con un botón que pone el peso o las reps. No sale en descarga, semana pico ni en el plan de 6 semanas.
- **Mitos:** dos nuevos con fuente (Carlson 2022; López 2021 y Currier 2023).
- **Corregido:** error al abrir la app directo en Entrenar con un ejercicio estancado.

Prueba: `tests/e2e/v105.mjs`.

## 68.0 · Modo Olympia (31 dic 2026)

Pedido: "algo que motive a llevar los entrenamientos al siguiente nivel, competencias", con base en el PDF "Gana tu Mr. Olympia".
Corrección del dueño durante el trabajo: no es un videojuego aparte. Sin control ni pantallas de consola; el mapa y los rivales sí.

**Qué tiene** (`arena.js` cuentas, `arena-ui.js` pantallas, `arena.css`; se guarda en `DB.profile.arena`)
- Fantasma: cada ejercicio es un round contra tu mejor marca de las últimas 3 veces. Marcador de por vida.
- Gira: un Olympia real por semana. Mapa de 62 paradas (1965–2026); en modo Ella, 42 ediciones de Ms. Olympia (1980–2026).
- Duelos: marcas de los campeones ajustadas al peso con exponente 0.67, en 5 rounds.
- Títulos aparte de las medallas, y liga con amigos por código de texto (sin servidor; lleva nombre y puntos, nunca peso ni kilos).

**En qué cambia del PDF y por qué**
1. Fantasma = mejor de 3, no la última vez: alternando 8 y 9 reps se ganaba la mitad de los rounds sin mejorar.
2. Varas 4 a 5 puntos más bajas (56 a 75), porque el fantasma es más duro. Se ajustan ±3 (tope ±6).
3. Barra libre y Smith por separado: Planet Fitness no tiene barra libre. En Smith, peso muerto = rumano, avisado como versión propia.
4. Rounds desde 40 %, no 60 %.
5. Sueño y proteína son opcionales; lo que no aplica se reparte. Cambiarlos a media semana aplica el lunes.
6. Toda semana de descarga se gana cumpliéndola. Semana en pausa o sin entrenar: no hay pelea ni derrota.
7. Al empezar, las últimas 4 semanas completas ya compiten y solo suman victorias.

**Límites**: menores de 18 ven solo el fantasma. Sin puntos por bajar de peso, por entrenar de más ni por probar máximos (series de 10 o menos, metas en ×8).
Volver tras 6 semanas o con dolor no da round.

**Balance simulado** (150 giras por perfil; supuestos propios): quien cumple y sube una rep cada 3 entrenos gana ~94 % de las semanas en el primer medio año;
quien falta a 1 de 4, ~62 %; quien cumple pero está estancado, ~72 %. Falta comprobarlo con gente real.

**Fuentes**: podios de Mr. Olympia, Wikipedia vía el PDF; los 62 campeones coinciden con Fitness Volt. En los 70 los segundos y terceros lugares
varían entre fuentes. Ms. Olympia: Fitness Volt y Generation Iron; sin segundo lugar en 1999, 2000 y 2003, donde no coinciden o no aparece.
Marcas de fuerza: las del PDF, con su etiqueta (oficial, en video, la dice él, reportada).

**Pendiente**: temporada 2027 con jueces y coronación (bloque 3 del PDF); marcas de fuerza de campeonas; "Mr. Olympia" y los nombres de atletas
necesitan permiso antes de una tienda de apps (se cambian en `AR_BRAND`).

## 69.0 · Polea, segunda parte (31 dic 2026)

Pedido: "faltan varios ejercicios de polea... hay uno para deltoides donde solo una mano", con fotos solo para la copia del dueño.

- **Hallazgo:** ya había 94 de polea. La elevación lateral a una mano existía como "Elevaciones laterales en polea", pero con foto sentado, instrucciones de mancuernas y sin aparecer al buscar "una mano".
- **23 ejercicios nuevos** (`poleas2.js`): hombro 6, pecho 1, espalda 3, bíceps 1, tríceps 3, pierna y glúteo 6, abdomen 3. Uno usa foto de dominio público y 22 un dibujo animado propio, para todos.
- **Clips en movimiento, solo en la copia del dueño:** 22 de BarBend. Sus términos autorizan una copia para uso personal y no comercial con su aviso, que la ficha muestra. Van en `personal/ex/cl` (en .gitignore) y los arma `tools/clips_polea.py`. No se recortan.
  De FitnessVolt no se tomó nada: sus términos prohíben copiar.
- **Buscador:** entiende acentos, orden y sinónimos ("deltoides una mano", "gluteo cable"). Se muestra el otro nombre bajo el ejercicio.
- **Corregido:** 15 ejercicios de polea usaban instrucciones genéricas; "Curl en polea alta a un brazo" tenía la foto de otro ejercicio.

Prueba: `tests/e2e/v107.mjs` (con y sin clips).

## 70.0 · Metas de campeones y Método Hany (31 dic 2026)

Pedido: comer como un fisicoculturista con las cuentas hechas para el cuerpo de cada quien, poder escribir las calorías de hoy y que calcule todo lo demás, y que Entrenar tenga la sensibilidad de Hany Rambod. Base: PDF "Dietas de campeones y Hany Rambod".

**Nutrición** (`metas.js`, `sodio.js`)
- Los 11 personajes en hipertrofia y déficit, con la cifra publicada y su etiqueta de origen. Tres formas: su estilo con tu medida, a escala de tu peso, o tal cual. Por hoy, 7 días o siempre (solo el estilo).
- "Hoy voy a comer…": P, C, G, fibra, sodio, azúcar añadida, grasa saturada y por comida, solo para ese día.
- Las tablas del PDF (páginas 6 y 7) salen iguales con el motor: `tests/unit/metas.test.mjs`, 486 comprobaciones.
- Sodio y grasa saturada de 261 alimentos, de USDA SR Legacy (`tools/usda_sodio.py`).
- **Corregido:** con menos de 4 semanas de registros, elegir una meta calculaba como sedentario a quien sí entrena. Para 88 kg, 1.80 m, 30 años y 4 días por semana eran unas 650 kcal de menos. Es el hallazgo 1 del PDF.
- **Límites:** nunca menos que el gasto en reposo; déficit cerrado a menores y con peso bajo; a menores no se les deja copiar cifras literales. Fuera: las 500 kcal de Holland en Cherry y las 1,698 de Breon. El sodio es referencia de salud (NASEM 2019: 1,500 a 2,300 mg), no un corte.
- Lo que se pone para un día no mueve los consejos de la semana.

**Entreno** (`hany.js`)
- Diagnóstico con los datos del usuario: dolor, músculo atrasado, peso de más, exceso de fallo, músculos olvidados, frecuencia, FST-7 de más, bajada de peso rápida y rotación a las 4 semanas.
- Semana de 4 o 5 días con el músculo débil primero, repetido, y un solo FST-7. 18 combinaciones probadas en gimnasio completo y Planet Fitness.
- En la sesión, qué toca en cada serie. Si sigue el dolor de la vez pasada, ofrece cambiar el FST-7 por 3 series normales.
- Cómo adaptó a 8 atletas y 6 sesiones publicadas. Se resume lo que contó; no se inventan frases ni se presenta como él.
- CBum natural traía 5 FST-7 por semana: queda 1 (máximo 2, a elegir), con aviso y Deshacer.
- Se dice que lo de la fascia es su teoría y que no hay estudios del método.

**Fuentes de Hany**: el PDF y 60 notas de Fitness Volt, BarBend y Generation Iron leídas el 31 dic 2026. Sus citas y las de los atletas son traducción resumida.
**Pendiente**: permiso para usar el nombre de Hany Rambod, FST-7 y los atletas antes de una tienda de apps.

## 70.1 · Mis calorías y campeones, a la vista (31 dic 2026)

Queja del dueño sobre 70.0: "tiene que estar a vista rápida", costaba encontrarlo y no podía poner sus propias calorías.
- Nutrición: la línea chica pasó a ser una fila con **Mis kcal**, Metas y cada campeón con lo que comía. La meta del resumen ("Meta 2,470 kcal") se toca para cambiarla. La lista del día no baja: quedó 5 px más arriba.
- **Mis calorías**: número, gramos editables, días que entrenas y dos botones fijos, "Solo hoy" y "Siempre". Antes solo se podía por un día. Se guarda en `DB.nutri.own`, por meta.
- Errores corregidos: lo escrito se pegaba al número anterior; el campo se redibujaba en cada tecla y podía cerrar el teclado.
- La actividad se corrige ahí mismo. El arreglo de 70.0 no cubría a quien lleva más de 4 semanas con poco registrado.
- Entrenar: una fila con Método Hany y los demás, debajo de Entreno rápido.
- Los pisos de seguridad no cambian. A menores y con peso bajo tampoco se les deja un déficit disfrazado de hipertrofia.

## 71.0 · Modo hipertrofia y modo déficit en Entrenar (31 dic 2026)

Fuente: PDF "Hipertrofia y déficit de los campeones". El PDF revisó la versión 60; esto es lo que se encontró en la 70.1.

| Parte | Cómo estaba | Qué se hizo |
|---|---|---|
| Temporada, volumen | Sube 2 series por semana | Igual, como pide el PDF |
| Temporada, definición | 80 % desde la primera semana | Por pasos, por músculo y solo si la fuerza cae |
| Coach, "Bajar de peso" | Ya usaba 6–10 con 120 s y 10–15 con 75 s (61.0) | Nada |
| CBum natural, definición | Quitaba 1 serie a cada accesorio | Solo el FST-7 baja, de 7 a 5; lo demás por pasos |
| FST-7 | Uno por semana (70.0) | Nada |
| Preparación para competir | 30 min de cardio diario | Pasos y 2 o 3 días |

**Nuevo** (`modo.js`)
- Los dos modos arriba en Entrenar. Mueven Nutrición, Temporada y etapas juntas, preguntan antes y se deshacen. Cambiar la meta en Nutrición también mueve el entreno.
- Pasos: unas 2 series por semana cada vez. 1 y 2 en accesorios, 3 en un básico. Piso de 10 en músculos grandes y 6 en chicos. El día de empuje sale igual que la tabla del PDF: 23, 21 y 15 series.
- Señal: 2 repeticiones menos en 2 sesiones seguidas, llevadas al mismo peso y a la misma reserva. Primero sueño y proteína, luego series, luego cambiar el básico más pesado. Si caen varias zonas, semana ligera o más comida.
- En déficit igualar gana: la meta de la serie, la misión y los rounds comparan contra la marca al terminar el volumen.
- El Coach no rehace la rutina en déficit y sostener una marca no cuenta como estancarse.
- 20 profesionales y 6 voces de naturales y entrenadores, con la etiqueta de qué tan firme es cada fuente.
- Quien ya iba en definición conserva sus series al actualizar.
- Salieron de la pantalla de Entrenar tres tarjetas (Temporada apagada, etapas y protección): viven dentro del modo.

**Criterio propio, no ciencia:** los pasos, la señal de 2 repeticiones, el piso de 6 en músculos chicos y tomar dos zonas del cuerpo como "varios músculos".
**Pendiente:** permiso para usar nombres de atletas antes de una tienda de apps.

## 72.0 · Cardio en su propio espacio (31 dic 2026)

Pedido: separar el cardio de las pesas, con sus máquinas, en un lugar solo para cardio.

**Cómo estaba:** "Actividad" y "Otras actividades" dentro de las pesas; la caminadora dentro de Running; y "Cardio" como disciplina que reemplazaba la rutina de gimnasio. Las máquinas de cardio solo servían para marcar si las había en el club.

**Cómo quedó** (`cardio.js`)
- Arriba en Entrenar: **Pesas | Cardio**, en el lugar del encabezado, sin bajar nada. No cambia la rutina ni la disciplina.
- 11 aparatos con foto o dibujo, cada uno con sesiones, marcas y cómo se usa. En Planet Fitness salen los que marcaste; los demás van en "Más aparatos". También correr con GPS, cuerda, caminar, bici de calle y nadar.
- Cronómetro propio con tramos, voz, nivel y zona de pulso (208 − 0.7 × edad, es una estimación). Cuenta con el reloj: cerrar la app no lo pierde, y si terminó mientras estaba cerrada no suma ese tiempo.
- Meta semanal según el modo: 60 min en hipertrofia, 40 u 80 en déficit, 90 sin modo. Se puede cambiar.
- Un solo historial: aparatos, caminadora, GPS, HYROX y lo anotado antes. Se corrige y se borra con Deshacer.
- Marcas por aparato, Progreso · Cardio y 83 medallas nuevas en su propio estante. Las que ya se tenían entran sin aviso.
- Entradas: el interruptor, el botón +, "¿Qué es?" con foto, el modo déficit y Progreso.

**Fotos:** elíptica, recumbente y escaladora son de Free Exercise DB (dominio público). Arc, bici de brazos, escaladora sentada, air bike y SkiErg llevan dibujo propio. En la copia del dueño salen las fotos de los fabricantes.
**No hace:** sumar las calorías del cardio a la comida; las consolas las inflan y ya cuentan en la actividad.

## 73.0 · Calendario de entrenos y letra grande (1 ene 2027)

Primer video del teléfono del dueño. Pantalla de unos 373 px y letra 16 % más grande de lo que se probaba; la simulación reproduce los mismos cortes. `v112.mjs fono` prueba desde ahora con esa configuración.

**Pedido:** el entreno en un calendario normal y, al tocar un día, qué entrenó.
- `calendario.js`: mes completo en Entrenar, en lugar de la tira de la semana. Pesas en verde, cardio en azul, HYROX en amarillo y el plan con borde punteado. Flechas o deslizar para cambiar de mes; se puede plegar a una semana.
- El día tocado se abre abajo, sin ventana: músculos, minutos, series, kilos, cada ejercicio con su mejor serie, récords y cardio. Días que vienen: el plan, con opción de cambiarlo.

**Lo que se vio cortado y se arregló:** "Que la IA la arme", las pestañas Aprende y Desayuno, "Descanso" en la tira de Hoy, "1 ejercicios", el aviso "¿Te equivocaste?" en una columna angosta, Coach IA y los nombres de los aparatos de cardio.

**Corrección a la 70.1:** las 2,470 kcal del dueño no eran por contarlo como sedentario. Venía de déficit y la app sube 250 por semana hasta 3,190. Ahora Mis kcal lo explica y deja ir directo.

## 74.0 · Antebrazo y cintura (1 ene 2027)

Fuente: PDF "Antebrazos y grasa de la panza" (34 fuentes). `antebrazo.js`.

**Antebrazo**
- Músculo propio: los curls de muñeca contaban como bíceps. El curl inverso cuenta para los dos. Entra al mapa, recuperación, buscador y vitrina.
- 8 ejercicios nuevos (5 de antebrazo, caminata del granjero y 2 curls inversos). Fotos de Free Exercise DB (dominio público), salvo la extensión en polea, que lleva icono. El curl inverso con barra EZ usa la foto con barra recta: mismo movimiento.
- Plan de 12 semanas que se agrega al final de la sesión de espalda o brazo, sin tocar la rutina. El tercer día desde la semana 9 solo si dice que no le duele. Con dolor, la mitad.
- La caminata se anota en segundos y no da récords de repeticiones ni kilos.
- Medida cada 4 semanas y medallas propias.

**Cintura**
- Tarjeta en el modo déficit y hoja "Bajar panza". Aviso de medir cada 2 semanas en déficit.
- Cardio en déficit: 60, 100 y 150 minutos en tres semanas; hasta 300 solo si se estanca. Reemplaza los "2 días" de la 71.0.
- Si no baja: menos de 3 semanas, esperar; después, un solo cambio (125 kcal menos o 2,000 pasos) y 3 semanas más.
- No cambia de modo sola. Bloqueado en menores, peso bajo y cintura ya chica.

**Distinto al PDF:** se conserva el ombligo para quien siempre midió ahí; cambiar de punto le borraría la comparación.
**Criterio, no ciencia:** las fechas del plan y la meta de 12 series.

## 75.0 · Cada fecha tiene su propio plan (1 ene 2027)

Pedido del dueño, con video. `fechas.js`.

- **Error de diseño:** el plan se guardaba por día de la semana, así que un entreno puesto un sábado salía todos los sábados. Ahora lo que se pone en una fecha es solo de esa fecha (`DB.profile.dd`). Repetir es un interruptor.
- **Menú directo:** tocar un día de hoy en adelante abre sus ejercicios, o las opciones si está libre, con Mis entrenos arriba de los atletas. Un día ya entrenado sigue mostrando lo que hiciste.
- **Copias:** cada fecha guarda una copia. Cambiarla no toca la semana que se repite ni Mis entrenos.
- **Deslizar a la izquierda** muestra Eliminar en el menú del día, el editor y la sesión. Nunca borra sin tocar el botón, y trae Deshacer. En computadora hay un bote de basura.
- **Arreglado de paso:** con pantalla chica o letra grande, el "+" de Series quedaba debajo de Reps y no se podía tocar.
- Las rutinas que ya se repetían se quedan igual: se apagan desde su día, en "Repetir cada…".

## 76.0 · Cardio en tu día y un color por deporte (1 ene 2027)

Pedido del dueño. `plancardio.js`.

- **Colores:** gym rojo, cardio azul, HYROX verde, Spartan dorado. Relleno = hecho, punteado = te toca. Si un día tiene más de un deporte, los demás salen como puntos. Mismos colores en la tira de Hoy y en Mi calendario.
- **Cardio en el menú del día:** aparato, minutos o sesión guiada. Se suma a las pesas, es solo de esa fecha y repetir es un interruptor aparte. Deslizar elimina. Hoy se empieza con un toque y se marca hecho solo.
- **Spartan** también se puede poner en una fecha.
- **Error viejo corregido:** la actividad de una sesión guiada guardaba el id del registro y no el de la sesión, así que HYROX y Spartan guiados salían como cardio. También se corrige lo ya registrado.

## 77.0 · FIERRO aprende de ti, y siempre pregunta (1 ene 2027)

Fases 1 y 2 de FIERRO 100. `cerebro.js`, `resguardo.js`. Decisiones en `FIERRO-100.md`.

- **Aprende de tus registros:** días y horarios reales, duración, avance por ejercicio, cada cuántas sesiones subes, gasto real, y si rindes distinto según descanso o sueño. Cada dato dice cuántas veces se vio y qué tan seguro es. Se puede apagar.
- **Propone, no cambia:** hasta 3 propuestas por semana (1 en principiante), con su porqué, sus datos y cómo quedaría. Aceptar trae Deshacer. Si dices que no, no insiste en 6 semanas.
- **Revisa si sirvió** a las 3 o 4 semanas: sirvió, no sirvió o no se puede saber.
- **Un toque antes de entrenar.** "Cansado" pregunta si haces una serie menos. Ocupa el lugar del renglón Ajustar para no bajar la palomita.
- **Datos:** copia diaria en el teléfono (7 días y versiones anteriores). Un archivo dañado ya no se pisa: ofrece recuperarlo.
- **Velocidad:** abrir con 3 años de datos baja de 6.3 a 2.6 s; Hoy, de 1.45 a 0.42 s (simulado).

**Reglas:** mediana y pendiente de Theil-Sen, para que un día raro no decida. Semanas en pausa o en blanco no cuentan en contra. En déficit no propone "estancado". Sueño y descanso se presentan como coincidencia.
**Umbrales de criterio propio:** 4 semanas para hablar de días; 6 sesiones y 15 min de diferencia para el tiempo; 3 cambios iguales para un ejercicio; 100 kcal para mover la meta.
**Límites:** las calorías sí siguen tu peso corporal, como antes. Las copias viven en el mismo teléfono: no sustituyen la nube.

Prueba: `tests/e2e/v116.mjs`, con los nueve perfiles del documento.

## 78.0 · Entrenar y recuperarte a tu ritmo (1 ene 2027)

Fase 3 de FIERRO 100. `ritmo.js`.

- **Cada ejercicio decide contigo:** Sube, Suma (repeticiones), Mantén o Más ligero, con su porqué. Además de la regla de siempre, mira:
  - dolor marcado en 14 días: mismo peso, sin buscar marca;
  - 3 semanas sin hacerlo: 10 % menos; 6 semanas: 20 % menos;
  - si hoy llegas cansado: igualar la última vez;
  - si al subir te quedas debajo del mínimo 2 de cada 3 veces: primero 2 repeticiones más;
  - el tamaño real de tus saltos de peso en ese ejercicio.
- **¿Estoy avanzando?** en Progreso y en la revisión: todos los ejercicios en una respuesta de 8 semanas. En déficit, sostener cuenta.
- **Recuperación propia:** si rindes distinto según los días de descanso, propone cambiar el aviso de ese músculo o separar sus días. Nada cambia sin aceptar.
- **Poco tiempo:** 20, 30 o 45 minutos. Quita primero series de accesorios; no toca lo ya hecho ni la rutina. Esas sesiones no cuentan para calcular cuánto tardas.
- **Ejemplo del documento:** 70 kg con 10, 9 y 8 en rango 8–12 da 70 × 11 (o 72.5 × 10), no un aumento automático.

**Criterio propio, no ciencia:** 21 y 42 días, los porcentajes, 1 de 3 subidas y ±12 o 24 horas.
Prueba: `tests/e2e/v117.mjs`.

## 79.0 · FIERRO Connect y comido contra gastado

**Auditoría de la 78.0 (reproducida con un Health Connect falso):** pasos del tercer día cortados (8,000 → 1,000), nada más allá de 3 días, dobles conteos entre apps (pasos 15,680 y sueño 15.8 h), pasos escritos a mano reemplazados, entrenos duplicados, "Solo guardar" que no guardaba, borrados ignorados y errores callados.

**Android** (`src/.../connect/`): `WearablePermissionManager` (un permiso por dato) y `HealthConnectRepository` (todas las páginas, días completos, cambios y borrados con token, sumas por día hechas por Health Connect, zona horaria y fuente de cada registro). 8 pruebas con el cliente falso oficial de Google (`tests/kotlin`, `./gradlew testReleaseUnitTest`).

**Página** (`connect.js`): `cxNorm` normaliza, `cxOk` valida, `cxPut`/`cxDrop` guardan con su fuente en `DB.days[d].wx`, `CX_REG` es el registro de compatibilidad (vacío de pruebas a propósito), `hcSync` sincroniza y `wtRender` es la pantalla. Lo escrito a mano manda. Solo se borra un dato si Health Connect avisó de un borrado.

**Nombres pedidos y dónde quedaron:** ConnectionManager = `HcLink`; Repository y PermissionManager = Kotlin; Normalizer, Validator y SourceTracker = `connect.js`; CompatibilityRegistry = `CX_REG`. `HealthSyncWorker` no se hizo: leer con la app cerrada exige otro permiso y al abrir se recuperan hasta 30 días.

**Comido y gastado:** compara lo anotado con lo que marca el reloj, y comprueba el reloj con 3 semanas de comida y peso. Si no cuadran, pregunta si se anota todo: o corrige el reloj o estima lo que falta por anotar. La meta de comida nunca cambia sola.

**Sin verificar:** ningún reloj real. No se sabe si Mi Fitness comparte calorías totales, solo activas o ninguna.

## 81.0 · FIERRO Intelligence (incluye la etapa 80)

`inteligencia.js`, sobre `cerebro.js` y `ritmo.js`. No hay tablas nuevas: `DB.profile.fi` suma `rej` (rechazos con motivo) y `log[].d` (datos que motivaron lo aceptado). No hace falta migrar.

**Lo que ya existía (77 y 78):** perfil con certeza, propuestas con su porqué, permiso siempre, revisión de resultados, decisión por ejercicio.

**Nuevo**
- **Motor central** (`inFilter`): cansado no propone bajar comida, renovar rutina ni buscar estancamientos; un cambio de rutina a la vez; mientras se evalúa uno no mueve otro. Lo que espera se muestra con su razón. Nutrición usa el mismo criterio.
- **Aprende** (`inLearn`, `inWait`): lo que sirvió sube; lo que no, no vuelve en 90 días después de evaluarse. El motivo del "no" decide cuándo regresa: 2 semanas, 60 días o 180. "Eso no es cierto" apaga el dato.
- **Explica** (`inExplain`): qué vio, con qué, por qué, qué propone, certeza y qué falta.
- **Recuperación** (`rcTrend`): últimos 7 días contra la mediana de las 4 semanas anteriores. Pide 4 y 10 días. Cinco áreas: cuerpo, sueño, cómo llegas, fuerza y carga. Una señal no cambia nada.
- **Tu vida** (`lsFacts`): horario, actividades, pasos, sueño y proteína, con cuántos datos son del reloj y cuántos tuyos. Propone una meta de pasos alcanzable.
- **Pantalla** FIERRO Intelligence: reemplaza la entrada "Lo que FIERRO sabe de ti"; no agrega una pantalla repetida.

**Corregido**
- Si el reloj llenaba el sueño, dejaba de preguntar cómo llegas y podía quitar series sin permiso. Ahora solo sugiere.
- Quien duerme poco por costumbre salía castigado a diario. Ahora se compara consigo mismo; menos de 5 horas sigue contando.

**Nombres pedidos:** Profile = `fiModel` + `lsFacts`; Training = `rtFix`, `rtAvance`; Nutrition = `nAdvice`, `nObserved`, `cxCheck`; Recovery = `rcTrend`; Lifestyle = `lsFacts`, `lsProps`; Learning = `inLearn`, `fiEval`; Decision = `inFilter`, `inMain`; Explainer = `inExplain`; Repository = `DB.profile.fi`.

**Umbrales de criterio propio, no ciencia:** 0.7 h de sueño, 3 latidos, 10 % de HRV, 35 % más series, 2 señales para "ojo" y 3 para "alto", y todos los plazos.
**Sin Machine Learning**, a propósito. **Sin verificar:** con usuarios reales durante semanas, ni con un reloj real.

## 82.0 · Tipos de serie

Pedido: un botón en el entreno para elegir el tipo de serie y saber para qué sirve. Fuentes: PDF "Todos los tipos de series" y dos reels sobre Fink 2018 (descendente) y Stragier 2019 (3-7). `series.js`.

- **Botón** en cada ejercicio, debajo de las series: no baja la palomita. Lista por meta (Para ti, Músculo, Fuerza, Menos tiempo, Rematar, Técnica, Todas), con para qué sirve y cuánto cansa. La ficha dice cómo se hace, qué tan comprobada está y cómo queda con tus pesos.
- **Las arma:** 30 tipos calculan peso, repeticiones y pausa de cada serie. Superserie, compuesta, prefatiga, postfatiga y triserie abren el menú de unir ejercicios. El resto es para leer y lo dice.
- **Guía** por tramos en descendente, pausa-descanso, myo-reps, 3-7, cluster, 6-12-25 y 21: cuenta la pausa y guarda lo que hiciste.
- **Solo hoy** o siempre en ese ejercicio. Siempre entra sola, no toca la rutina y se revisa a las 4 semanas.
- **Récords honestos:** `lift.seg` guarda todos los tramos; en descendente y pausa-descanso solo el primero cuenta para récords. En 3-7, cluster y 21 (`lift.odd`) ninguno: no miden fuerza, y `lift.r` es el tramo más largo. Los kilos sí suman todos.
- **Avisa, no prohíbe:** dolor, semana ligera, cansancio, barra libre en sentadilla o bisagra, dos pesadas del mismo músculo, principiante.
- **Poco tiempo:** ofrece brazo con 3-7 y descendente en lugar de quitar series.

**Distinto al PDF:** el 6-12-25 baja 20 % y luego 45 %, no 10 a 15 % cada vez: con esa bajada no salen 25 repeticiones.
**Criterio propio:** repeticiones esperadas tras cada bajada, 12 s en myo-reps, 15 s en pausa-descanso, peso del FST-7, 8×8, 21 y repetición y media, y que una serie especial cuente como una.
**Límite:** los estudios se leyeron por resumen; sus sitios están bloqueados en este entorno.

## 82.1 · Iniciar desde cualquier día y flecha para regresar

Pedido del dueño, con video.
- **Iniciar entrenamiento** arriba en el menú de cualquier día, no solo hoy. Uno de otro día se registra hoy; al terminar pregunta si lo quitas de aquel día (`s.from`). Nunca lo quita solo.
- **Flecha de regreso** en la sesión. Sin series, cancela y vuelve al menú del día. Con series ya no borra de un toque: seguir, salir y continuar después, o borrar.
- **Corregido:** un día con más antebrazo que otra cosa decía "Plan: abdomen".

Prueba: `tests/e2e/v121.mjs`.

## 82.2 · Iniciar el cardio de otro día

El cardio y Spartan de cualquier día se inician desde su menú o desde el calendario. Se registran hoy y al terminar preguntan si se quitan de aquel día (`DB.profile.dxF`). El cardio en curso tiene flecha: antes de un minuto cancela y vuelve; después pregunta. Correr con GPS y la caminadora conservan su propio botón de descartar. Prueba: `v121.mjs`, sección 6.

## 82.3 · Tipos de serie, explicados para quien nunca los ha hecho

Queja de los testers: no entendieron cómo hacer las series de la 82.0. `seriestxt.js`.
- Las 55 reescritas: en pocas palabras, para qué sirve, pasos numerados, qué peso poner, cómo hacerla bien y el error más común. Una acción por paso, con los números y pesos de hoy.
- Dibujo de la serie: cuántas haces y cuánto respiras entre cada parte.
- "Usar hoy" siempre a la vista. La guía habla en frases: "Haz 15 con 20 lb", "Suelta el peso y respira", "Luego haz 4 más".
- Regla para lo que siga: nada de "al fallo", "en reserva", "miniserie" o "aislamiento" en estas fichas. La prueba v120 lo revisa en todas.

## 82.4 · Diagrama de flujo de cada tipo de serie

Con los pasos en lista los testers seguían sin entender. Se probó un ejemplo con fotos animadas y el dueño lo rechazó: querían el texto bien explicado en un diagrama de flujo, sin imágenes. `flujo.js`.
- Una línea con puntos: cada punto es lo que haces; en medio, si descansas o sigues sin descansar; y una pregunta dice si repites. La primera versión, con cajas y colores, les pareció muy ruda.
- Las 55 lo tienen. Las guiadas salen de tus series de hoy, con tus pesos.
- **Corregido:** sin historial, la descendente y la pausa-descanso armaban la primera parte con 1 repetición.

**FIERRO se da cuenta por lo que anotas** (`detecta.js`). Los testers anotan peso y repeticiones; una bajada anotada aparte contaba como otra serie.
- Menos peso en 75 s o menos: pregunta si fue descendente. Mismo peso y pocas más en 60 s: pausa-descanso o myo-reps. 3, 4, 5, 6 y 7: 3-7. Si dices que sí, las junta en 1 serie con todos sus kilos.
- A la tercera en el mismo ejercicio la junta sola y lo dice, con Deshacer. Si dices que no, no insiste en ese entreno. Anotado de corrido (menos de 10 s) siempre pregunta.
- Peso arriba y repeticiones abajo tres veces: lo marca como pirámide, sin cambiar números.
- "Bajé el peso y seguí" debajo de tu última serie, para anotar la bajada con su peso. También después de la última.
- Con descendente, 6-12-25 o pausa-descanso elegidas, cada parte tiene su renglón de peso y repeticiones.
**Criterio propio:** los segundos y que 7 % menos ya cuente como bajar el peso.

**El tipo se elige en la tabla.** Pedido de los testers: que al elegir pirámide se acomode sola y solo anoten repeticiones. La app ya calculaba los pesos, pero detrás de una ventana.
- Arriba de las series: Normal, Pirámide, Descendente y Más. Un toque cambia la tabla.
- Pones el primer peso y los demás se llenan al escribir. Si cambias uno, los que siguen se acomodan.
- La meta sale en su columna y las repeticiones quedan vacías para anotar las tuyas; si palomeas vacío, guarda la meta.
- Para que la palomita siga a la vista en 373 px, la barra de avance del ejercicio aparece hasta que hay una serie.
