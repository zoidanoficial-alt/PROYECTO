# FIERRO · Cómo llegar al nivel supremo

Este reporte se basa en el documento "Requisitos extra para superapp fitness". Lo comparé contra lo que FIERRO ya hace en la versión 47.7.

## La idea central del documento

El documento dice que ganar ya no depende de tener más disciplinas, sino de cuatro cosas:
1. Que la gente **se quede**: el 55 % cancela el mismo día que prueba una app.
2. Que registrar comida sea **casi invisible**.
3. Que la app **coordine la carga** de todas las disciplinas en un solo plan seguro.
4. Que haya **personas reales**: coaches y comunidad.

Y que la app proteja la confianza del usuario: privacidad, sin culpa y sin promesas médicas.

FIERRO ya tiene el catálogo (gym, HYROX, Spartan, running, yoga, pilates, nutrición). Ahora toca convertirlo en hábito.

---

## Calificación por capa

| # | Capa del documento | Cómo está FIERRO | Nota |
|---|---|---|---|
| 1 | Nutrición adaptativa y sin culpa | Calcula el gasto real con tu peso y lo que comes, y recalibra; escáner de código de barras (Open Food Facts); restaurantes de México. Todavía muestra "kcal por encima", no hay registro por foto y registrar una comida toma varios toques. | 🟡 7/10 |
| 2 | Carga de todas las disciplinas en un plan | Ya suma la carga de cada sesión (minutos × esfuerzo) con promedios móviles: forma física y fatiga. Hay chequeo diario, protección de lesiones y descargas. Falta una alerta clara cuando la carga se dispara (por ejemplo, gym + HYROX el mismo día). | 🟢 8/10 |
| 3 | Relojes y datos de salud | Health Connect vía Mi Fitness (pulso, sueño, HRV, pasos). Funciona sin internet porque todo vive en el teléfono. Falta evitar pasos duplicados si conectas dos fuentes, y no hay Apple (FIERRO es solo Android). | 🟡 6/10 |
| 4 | Entretenimiento: coaches y música | Rutinas de atletas (CBum), dietas de película y voz en running. No hay coaches reales, audio guiado en gym ni música. | 🔴 3/10 |
| 5 | Comunidad y gamificación | Racha **semanal** (lo que el documento recomienda), medallas, retos semanales, escalera y rankings de HYROX. No hay amigos, equipos ni competencia entre gente del mismo gym. | 🟡 5/10 |
| 6 | Suscripción y negocio | Hoy es gratis y completa, sin cobro. No hay prueba gratis, planes ni precios. | ⚪ Sin empezar |
| 7 | Legal, privacidad y marcas | Muy fuerte en privacidad: los datos no salen del teléfono y no hay anuncios ni rastreadores. Riesgo de marca: usar "HYROX" y "Spartan" en una app pública sin licencia. | 🟡 Privacidad 9/10 · Marcas 3/10 |

---

## Lo que FIERRO ya hace mejor que muchas apps

- **Privacidad total:** sin servidor, sin rastreadores y sin anuncios. El documento dice que la mayor fuga de datos en apps de salud son los píxeles de publicidad; FIERRO no tiene ninguno.
- **Funciona sin señal en el gym:** el documento lo pide como requisito ("offline-first") y FIERRO lo cumple desde el día 1.
- **Carga y recuperación:** el cálculo de carga diaria, la fatiga y el chequeo de cómo llegas ya están construidos.
- **Rachas semanales, no diarias:** justo lo que el documento recomienda para no generar culpa.
- **Contenido local:** Planet Fitness, restaurantes mexicanos y rankings de HYROX en México. Eso no lo tiene ninguna app global.

---

## Hoja de ruta para FIERRO

Ordené todo por impacto y por lo que se puede hacer **sin servidor ni dinero**. Esto último es lo más importante: hoy FIERRO vive solo en el teléfono.

### Fase 1 · Se puede hacer ya (2–4 versiones)

1. **Comida sin culpa:**
   - Quitar "kcal por encima" y los números rojos; mostrar "Hoy comiste 300 kcal más; mañana se ajusta solo".
   - Que exceder un día nunca rompa nada.
2. **Registrar comida en menos de 5 toques:**
   - "Repetir ayer" y "Mis comidas frecuentes" arriba.
   - Registrar un plato completo en un toque.
   - Medir los toques de cada flujo como prueba automática.
3. **Ver el gasto real cada semana:** una tarjeta del tipo "Tu gasto real esta semana: 2,480 kcal (la fórmula decía 2,330). Ajusté tu meta".
4. **Alerta de carga entre disciplinas:** si la carga de 7 días supera 1.5 veces tu promedio de 4 semanas, mostrar "Esta semana subiste mucho; mañana mejor técnica o descanso". Nunca debe decir "riesgo de lesión": el documento advierte que no hay que prometer eso.
5. **Health Connect sin duplicados:** si dos apps escriben pasos, tomar una sola fuente y decir cuál.
6. **El momento "¡ajá!" del primer día:** que la primera sesión termine con un resultado concreto, por ejemplo "Tu peso de partida en 5 ejercicios: ya tienes tu marca a romper". La 47.7 ya acercó esto con el entreno rápido.

### Fase 2 · Necesita decisiones tuyas

7. **Marcas HYROX y Spartan:** antes de publicar en Play Store hay tres caminos.
   - Pedir licencia o afiliación (el documento no encontró tarifas públicas).
   - Renombrar a algo genérico ("Carrera híbrida", "Carrera de obstáculos").
   - Dejar el nombre solo como descripción, sin logos, consultando a un abogado.

   Tus logos ya están solo en tu versión personal; falta decidir el nombre.
8. **Música:** no pagar regalías. Que la voz del coach suene encima de tu propia música (Spotify o lo que uses); se puede hacer sin licencias.
9. **Audio guiado en gym:** voz que diga "Serie 2 de 4, 10 reps, descansa 90 segundos". Ya existe voz en running, así que es reutilizable.

### Fase 3 · Necesita servidor, cuentas y presupuesto

10. **Comunidad:** equipos de 5–20 personas, retos por gimnasio o ciudad que se reinician cada semana y récords históricos.
11. **Coaches reales:** el modelo de Ladder, con un coach con nombre que publica 6 entrenos por semana y tiene chat del equipo.
12. **Suscripción:**
    - Prueba de 7 días que arranca con el primer entreno, sin tarjeta.
    - Plan anual como principal.
    - Precio en pesos para México, no el precio de Estados Unidos.
13. **Registro por foto con IA y bases de datos adicionales** (FatSecret, USDA).
14. **Avanzado:** modo GLP-1, análisis de sangre y versión iPhone.

**Qué implica la Fase 3:** dejar de ser una app 100 % local. Eso agrega costos de servidor y obligaciones legales: consentimiento explícito y avisos si hay una filtración. Es el cambio más grande de todos, y conviene decidirlo con calma.

---

## Ojo con los datos del documento

- Varias cifras vienen de **blogs de las mismas empresas**: la precisión de MacroFactor la publica MacroFactor, y la comparación de toques también.
- El costo de la música de Peloton sale de **un post de Reddit**, no de un dato oficial.
- El propio documento reconoce que las cifras de precisión de fotos **se contradicen entre fuentes**.

Sirven como dirección, no como números exactos para prometer en la app.

---

## Mi recomendación

Haz primero la **Fase 1** completa. Todo se puede hacer en el teléfono, sin costo, y ataca lo que más hace que la gente se vaya: culpa, fricción y no ver resultados el primer día.

Antes de publicar en Play Store, decide lo de **HYROX y Spartan** (punto 7).

La Fase 3 (servidor, comunidad, coaches y cobro) es un cambio de modelo de negocio. Conviene hacerla cuando los testers ya digan "no la suelto", no antes.
