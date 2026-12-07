# Radar — etapa 1: recolección

Recolecta conversación pública sobre temas políticos de varias plataformas,
la **anonimiza** y la guarda en SQLite de forma **idempotente y trazable**.
Las siguientes etapas (postura, narrativas, detección de bots, tendencias y
corrección de sesgo) se construyen sobre esta base.

## Configuración

```bash
pip install -r requirements.txt
# Sal secreta para anonimizar autores. Generarla UNA vez y guardarla:
export RADAR_SAL=$(python3 -c 'import secrets; print(secrets.token_hex(32))')
```

| Plataforma | Variable(s) | Cómo obtenerla | Qué permite |
|---|---|---|---|
| YouTube | *ninguna* | Funciona sin clave vía yt-dlp. Córrelo desde tu conexión de casa (YouTube bloquea IPs de servidores) | Videos por tema + comentarios. Fechas de comentarios aproximadas |
| YouTube (opcional) | `YOUTUBE_API_KEY` | Google Cloud Console → crear proyecto → habilitar *YouTube Data API v3* → Credenciales → Clave de API | Si existe, se usa la API oficial: más rápida y con fechas exactas. Gratis: 10,000 unidades/día |
| Bluesky | *ninguna* | Funciona sin cuenta paginando por fecha | Búsqueda pública por palabra clave |
| Bluesky (opcional) | `BSKY_HANDLE`, `BSKY_APP_PASSWORD` | Cuenta gratuita → Configuración → Privacidad y seguridad → App Passwords | Paginación oficial con cursor |
| Threads | *ninguna* | Lee la búsqueda pública con un navegador sin interfaz: `pip install playwright && playwright install chromium` | ~20-25 posts destacados por búsqueda, con métricas. Sin sesión no se ven respuestas completas |
| Threads (opcional) | `THREADS_ACCESS_TOKEN` | developers.facebook.com → app con caso de uso Threads → solicitar `threads_keyword_search` en App Review | Si existe, se usa la API oficial |
| Facebook | `META_PAGE_TOKEN` | Token de página (tuya o de un cliente que te dé acceso) | Posts y comentarios de **esa** página. Sin sesión Facebook no muestra nada (verificado) |
| TikTok | — | Exportación de un proveedor de datos con licencia | `recolectar archivo export.csv --plataforma-archivo tiktok` |

## Uso

Lo normal: una lista de temas y un solo comando que corre todas las fuentes
configuradas (las que no tengan credenciales se saltan con aviso):

```bash
cp radar/temas.example.yaml temas.yaml   # edita tus temas
python -m radar todo --config temas.yaml
python -m radar resumen
```

Una fuente y una consulta sueltas:

```bash
python -m radar recolectar youtube "reforma judicial" --dias 7 --limite 2000
python -m radar recolectar bluesky "INE" --dias 2
python -m radar recolectar facebook 123456789
python -m radar recolectar archivo export_tiktok.csv --plataforma-archivo tiktok
python -m radar resumen
```

## Rendimiento medido (7 días, temas "reforma judicial" y "Sheinbaum", dic. 2026)

| Fuente | Publicaciones | Notas |
|---|---|---|
| Bluesky | ~250 | Buen volumen; incluye conversación de España: hay que filtrar por país |
| Threads | ~18 | Pocos posts pero de alto alcance (cientos de likes) |
| YouTube | ~300 por tema | Desde servidores en la nube YouTube pide verificar que no eres bot; desde casa suele funcionar |

## Decisiones de diseño

- **Privacidad por diseño.** Las opiniones políticas son datos sensibles. Nunca
  se guarda el usuario real, solo un HMAC con la sal. Correos y teléfonos dentro
  del texto se enmascaran. Solo se guarda el nombre de cuentas públicas
  institucionales (canales, páginas).
- **Sin scraping.** Solo APIs oficiales o datos con licencia. Es la diferencia
  entre un negocio que se puede vender y uno que recibe demandas.
- **Idempotencia.** Recolectar dos veces lo mismo no duplica; actualiza métricas.
- **Trazabilidad.** Cada corrida queda registrada (qué, cuándo, cuántas, error).
- **Cuota.** El colector de YouTube cuenta unidades y para antes de agotarlas.
- **Un colector por plataforma**, todos con la misma interfaz. Agregar X u otra
  red después es escribir un archivo nuevo, sin tocar el resto.

# Etapa 2: análisis

```bash
cp radar/actores.example.yaml actores.yaml   # define tus actores y alias
python -m radar analizar --actores actores.yaml
python -m radar reporte --actores actores.yaml --salida reporte.md
```

| Pieza | Qué hace | Calidad medida (dic. 2026, 1,071 publicaciones reales) |
|---|---|---|
| País | Separa la conversación mexicana de España, Argentina, inglés, etc. Cada decisión guarda sus señales | 998 de 1,071 clasificadas como MX; los errores revisados se corrigieron. No distingue idiomas parecidos al español (rumano): quedan como "?" |
| Contexto | Un comentario sin mención hereda el actor del **título** del video o post padre | — |
| Coordinación | Casi-duplicados entre cuentas (MinHash + LSH), plantillas de cuentas automatizadas, ráfagas | Encontró 9 cuentas con el mismo texto en 1 hora y una cuenta-plantilla de noticias |
| Postura (léxico) | Expresiones de apoyo/ataque atribuidas al actor más cercano | **Precisión ≈ 70 % en auditoría manual, pero solo ~6 % de los comentarios tiene señal.** Insuficiente para conclusiones |
| Narrativas | TF-IDF + SVD + k-means, etiquetas c-TF-IDF; marca el grupo disperso | Temas reconocibles; ~20 % cae en el grupo disperso. Mejora mucho con `pip install sentence-transformers` |

## Cómo llegar a una postura confiable: enséñale al modelo

El léxico es solo el arranque. La precisión real viene de tus etiquetas:

```bash
python -m radar etiquetar sheinbaum --n 40   # f = a favor, c = en contra, n = neutral
python -m radar entrenar                       # muestra exactitud con validación cruzada
python -m radar analizar --actores actores.yaml   # ya usa el modelo entrenado
```

- Con ~100-300 etiquetas por actor el modelo suele superar con claridad al léxico. El comando
  `entrenar` te dice la exactitud real; no la supongas.
- Después del primer entrenamiento, `etiquetar` te muestra primero los casos en los que el modelo
  duda más (aprendizaje activo): cada etiqueta rinde más.
- Las etiquetas viven en la tabla `etiquetas` y nunca se borran al re-analizar.

## Etapa 3: psicología de la conversación, tendencias y dashboard

```bash
python -m radar analizar --actores actores.yaml          # ahora también emociones y técnicas
python -m radar dashboard --actores actores.yaml --salida dashboard.html
python -m radar dashboard --actores actores.yaml --consulta "reforma judicial, segur*"
python -m radar alertas                                  # aceleraciones en texto (útil en cron)
```

**`dashboard.html`** es un solo archivo: se abre en cualquier navegador, sin servidor ni internet.
Todo se recalcula al instante al filtrar.
- **Buscador de palabras clave:** separa con comas (O lógico). Con `*` busca prefijos
  (`segur*` → seguridad, seguro). No distingue acentos ni mayúsculas.
- **Filtros:** plataforma, tipo (sin videos de medios), rango de fechas (7 días / 72 h / 24 h).
  Clic en un actor, emoción, técnica o narrativa para filtrar por ella.
- **KPIs:** volumen, cuentas distintas, % con postura, temperatura (ira, asco, ataques,
  deshumanización, amenazas), tono positivo, me gusta, alertas activas.
- **Grupos:** por actor o tema, cuántos a favor y cuántos en contra, la narrativa dominante, el
  *punto central* (los términos que más distinguen a ese grupo del resto), la emoción y la técnica.
- **Hilo conductual:** el % de publicaciones con cada emoción o técnica por día (por hora si el rango
  es ≤ 72 h). Es el "termómetro" de cómo cambia el ánimo.
- **Alertas:** CUSUM de Poisson ajustado por volumen. Si un día se recolecta el triple, todo sube y
  eso no cuenta como tendencia: la alarma salta cuando una serie **gana peso** dentro de la conversación.
- **Qué genera reacción:** me gusta promedio con cada señal contra sin ella.
- Además: narrativas, voces con más reacción, posible coordinación y una tabla para cada gráfica.
  Tiene modo claro y oscuro.

**De dónde sale la psicología (`analisis/psicologia.py`).** Los libros aportan el marco: las
emociones básicas (miedo, ira, asco, tristeza, alegría, afecto, sorpresa, vergüenza) y las técnicas
de manipulación y propaganda (intimidación, castigo, refuerzo positivo, manipulación de hechos,
proyección, guerra psicológica). Lo convertí a marcadores del español político mexicano y lo crucé
con evidencia de redes: el lenguaje moral-emocional se difunde más (Brady et al., 2017) y atacar al
grupo rival es lo que más interacción genera (Rathje et al., 2021). El lenguaje corporal y las
microexpresiones del segundo libro no aplican porque no existen en texto.

| Señal | Qué detecta (ejemplos) |
|---|---|
| Ataque personal | insultos a la persona en vez de al argumento |
| Deshumanización | ratas, plaga, parásitos, borregos, chinicuiles |
| Nosotros contra ellos | chairos, fifís, prianistas, derechairos, traidores |
| Intimidación | ya verán, la van a pagar, a la cárcel |
| Miedo catastrófico | dictadura, comunismo, Venezuela, narcoestado |
| Deslegitimación | es falso, montaje, bots, acarreados, chayoteros |
| Proyección | "¿y Calderón?", "antes robaban" |
| Prueba social | todo el pueblo, todos sabemos, somos más |
| Llamado a la acción | salgamos, a votar, compartan |
| Culto al líder | la mejor presidenta, presidentaza, es un honor |
| Burla | jajaja, 😂, 🤡, llorones |

**Límites, dichos claro:**
- Es un detector por léxico. Mide la presencia de marcadores, no estados mentales, y no entiende ironía.
- Úsalo para **comparar** periodos y grupos. Como porcentajes absolutos es aproximado.
- En la auditoría con datos reales corregí falsos positivos: titulares en mayúsculas contados como
  ira, "corrupción" contada como ataque, "millones de" contado como prueba social. Revisa una muestra
  cuando agregues términos.
- Todo es agregado por grupo. No hay perfiles psicológicos de personas, y los autores siguen anónimos.

## La app: escribe un tema y se investiga en vivo

> **En Windows:** doble clic en `iniciar_radar.bat`, en la raíz del proyecto. La primera vez crea su
> entorno, instala todo, te pide (opcional) tu llave de YouTube y abre la app en el navegador.
>
> **Ojo:** un `dashboard.html` suelto es una *foto fija* de lo ya recolectado. Su buscador solo filtra
> dentro de esos datos. Para investigar un tema nuevo hay que usar la app.

```bash
python -m radar app        # abre http://127.0.0.1:8765 en tu navegador
```

1. Escribe cualquier palabra o frase, política o no: `gasolina`, `apagón`, `reforma judicial`.
   Separa con comas para buscar varias a la vez.
2. Elige el periodo (24 h a 30 días), la profundidad (rápida ≈ 1 min, normal ≈ 3 min,
   profunda 5-10 min) y las fuentes.
3. El radar busca **en ese momento** en YouTube, Bluesky y Threads (en paralelo) y luego
   corre todo el análisis: país, postura a favor o en contra **del tema que escribiste**,
   emociones, técnicas, coordinación, desinformación y narrativas.
4. Ves el dashboard con cuatro respuestas arriba:
   - **¿Qué siente la gente?** Negativo, positivo o dividido, y la emoción principal.
   - **¿Está en tendencia?** El ritmo de las últimas 24 h contra el promedio previo, más las alertas.
   - **¿Hay desinformación?** Lenguaje de rumor, marcos conspirativos, publicaciones disputadas
     por su propia audiencia, empuje coordinado y citas a verificadores.
   - **¿De qué se habla?** El punto central y la narrativa principal.

Cada búsqueda queda guardada en `radar_busquedas/<tema-fecha>/`: su base, sus datos y su estado.
Puedes reabrirla desde "Búsquedas anteriores" o descargar su dashboard como un HTML suelto.

**Configuración en tu computadora:**
- YouTube usa la API oficial si existe la variable `YOUTUBE_API_KEY`; si no, usa la vía web.
- Threads necesita `pip install playwright` y `playwright install chromium`.
- Si no defines `RADAR_SAL`, la app crea una sal aleatoria solo para ti en `radar_busquedas/.sal`.

**Seguridad:** la app solo escucha en tu propia máquina (127.0.0.1), rechaza peticiones de otros
dominios y nunca manda las llaves al navegador.

**Límites:**
- **"Solo México"** descarta lo que no puede ubicar en México. Para temas no políticos, Bluesky
  trae sobre todo España; si ves pocos resultados, desmárcalo.
- **Tendencia:** se mide dentro de una sola búsqueda. Para confirmarla, repite la búsqueda horas
  después y compara las dos en el historial.
- **Desinformación:** son señales para revisar a mano. Ningún sistema automático puede decidir
  por sí solo qué es falso.

## Limpieza de comentarios y top 5 de pensamientos

**Limpieza (`analisis/limpieza.py`).** Antes de medir nada se aparta el ruido:
- textos vacíos (solo emojis o enlaces) o sin contenido ("jajaja", "👏")
- spam y publicidad
- saludos y relleno ("saludos desde Puebla", "gracias por tu video")
- otro idioma u otro alfabeto
- textos repetidos y copias de campañas coordinadas (de cada uno se conserva solo el primero)

En la muestra de diciembre (980 publicaciones de México) quedó 84 % útil. Lo apartado no se borra:
la tarjeta "Limpieza de comentarios" muestra cuánto hubo de cada tipo y deja revisarlo con un clic.
La casilla **"Solo comentarios útiles"** (activa por defecto) aplica la limpieza a todo el dashboard.

**Top 5: lo que piensa y dice la gente (`analisis/pensamientos.py`).**
- Agrupa los comentarios útiles por **idea concreta**, no por tema amplio. Ejemplos reales:
  "de nada sirve el aumento si sube la canasta básica", "el consejero no debe renunciar",
  "viva la presidenta".
- Antes de agrupar quita los nombres de los actores y de los canales. Así los grupos se forman por
  lo que se dice y no por a quién se menciona.
- Ordena por **personas distintas**: alguien que repite lo mismo 20 veces cuenta una vez.
- Cada idea se presenta con un **comentario real** que la representa, sin frases inventadas.
  Lo acompañan otros dos comentarios del grupo, cuántas personas la dicen, su postura y su emoción.
- Con "Ver todos sus comentarios" filtras el dashboard a esa idea.
- Excluye los titulares de medios: solo cuenta la gente.
- Agrupamiento jerárquico con umbral de parecido: un grupo solo se forma si sus comentarios se
  parecen de verdad. Con muestras chicas (búsqueda rápida) el umbral se relaja y basta con 2 personas.

**Calidad:** cuantos más comentarios, mejores ideas. Con 100 comentarios las ideas son de 2 o 3
personas; con 1,000 o más ya son patrones claros. Si instalas `sentence-transformers` en tu
computadora, el agrupamiento entiende sinónimos y paráfrasis ("está carísimo" ≈ "no alcanza").


## Publicarla en internet (para usarla desde cualquier lugar, también el celular)

La app ya busca en tiempo real: escribes una palabra, das Enter y sale a YouTube, Bluesky y Threads
en ese momento. Para no depender de tener tu computadora prendida, publícala en un servicio de
hosting que construya imágenes Docker. El repo trae un `Dockerfile` listo, basado en la imagen
oficial de Playwright, que ya incluye el navegador para Threads.

**Modo servidor:** `python -m radar app --servidor`.
- Escucha en todas las interfaces y toma el puerto de `$PORT`.
- **Exige contraseña:** el navegador la pide al entrar, con cualquier usuario.
- **No arranca sin `RADAR_CLAVE`.**

**Pasos (en cualquier hosting con Docker; los nombres de los menús cambian un poco entre servicios):**
1. Crea un servicio nuevo desde tu repositorio de GitHub, rama `claude/charming-wozniak-4ka100`.
   El servicio detecta el `Dockerfile` solo.
2. Elige un plan con **al menos 1 GB de RAM**: Chromium y el análisis no caben en 512 MB.
3. Agrega estas variables de entorno (secretas):
   - `RADAR_CLAVE`: tu contraseña, de 10 caracteres o más.
   - `YOUTUBE_API_KEY`: tu llave. Es **indispensable** en un servidor, porque YouTube bloquea la
     vía web desde centros de datos.
   - `RADAR_SAL`: una cadena larga y aleatoria.
4. Opcional: monta un volumen o disco en **`/datos`** para que el historial de búsquedas sobreviva
   a cada reinicio o redespliegue.
5. Ruta de salud para el monitoreo: `/salud`.
6. Genera el dominio público. Esa dirección (siempre `https://`) es tu app: entra, escribe la
   contraseña y busca.

**Enlace directo:** `https://tu-app/?q=iphone 18` arranca la búsqueda al abrirlo. Opciones extra:
- `&dias=3` para cambiar el periodo
- `&prof=rapida` para cambiar la profundidad
- `&mx=0` para incluir todos los países

Puedes guardarlo en favoritos o en la pantalla de inicio del celular.

**Límites en un servidor:**
- Threads sin cuenta se lee con un navegador. Desde algunos centros de datos Threads puede pedir
  iniciar sesión; si pasa, esa fuente se marca "error" y las otras dos siguen.
- Se corre una búsqueda a la vez. Si lanzas otra mientras tanto, la app te pide esperar.
