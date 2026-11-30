# Plan técnico v2.0: Gymbrosio con Firebase

**Fecha:** 2026-11-29 · **Estado:** aprobado por Pedro · **Versión actual en uso:** v1.2 (no se toca)

## 1. Decisiones tomadas
| Tema | Decisión |
|---|---|
| Base de datos | **Firebase Firestore**, plan Spark (gratis, sin tarjeta) |
| Login | **Google** (Firebase Authentication) |
| Archivos (imágenes, videos) | En el repositorio de GitHub. Firestore solo guarda la ruta. Firebase Storage exige el plan Blaze, así que no se usa |
| Videos propios | No. Más adelante, quizá videos generados con IA (prioridad baja). Se mantienen los botones de Google y YouTube |
| Librería | Ejercicios actuales (~90) + ampliación curada a **150–250**, con todas las categorías de la sección 5 |
| Nombre de la app | **Gymbrosio** (tentativo). La interfaz no muestra textos fijos de un split: hoy hay una rutina de 5 días, pero el modelo (`rutinas`, `usuarios.rutinaId`) ya admite varias rutinas y splits (F-09) |
| Herramienta | **Claude Code en la web** (claude.ai/code), trabajando directo sobre el repo `pedroklie21/rutina` |
| v1.2 | Sigue en uso y **sin cambios** mientras se construye la v2. No se hace la v1.2.1 |
| Datos actuales | Se migran a Firestore sin perder nada (sección 7) |

## 2. Cómo conviven v1.2 y v2 (y cómo volver atrás)
- **v1.2** se queda en la raíz del repo: `https://pedroklie21.github.io/rutina/`
- **v2** se construye en la carpeta `v2/`: `https://pedroklie21.github.io/rutina/v2/`
- Antes de empezar se crea el **release `v1.2`** en GitHub: una foto fija del código actual.
- Cada hito se trabaja en su propia rama y entra a `main` con un *pull request* (PR). Si un PR rompe algo, se usa **Revert** en GitHub.
- Al final (hito 7), la v2 pasa a la raíz y la v1.2 queda archivada en `v1/`.

**Ventaja clave:** las dos versiones viven en el mismo dominio (`pedroklie21.github.io`), así que la v2 **puede leer los datos que la v1.2 guardó en el teléfono** y subirlos a la nube.

## 3. Arquitectura v2
- HTML + CSS + JavaScript con módulos (`<script type="module">`). **Sin frameworks ni build.**
- Firebase JS SDK modular, cargado desde la CDN oficial (`https://www.gstatic.com/firebasejs/<versión>/...`).
  Versión fija: **13.2.0** (H1). Para actualizar, se cambia el número en `v2/js/firebase.js` y `v2/js/auth.js`.
- Firestore con **caché local persistente**: funciona sin señal y sincroniza al volver la conexión.
- Login con `signInWithPopup` y Google. Los navegadores internos de WhatsApp o Instagram bloquean el login de Google: la app los detecta y pide abrirla en Chrome o Safari.
- Mobile-first (400 px), tema claro y oscuro con tokens CSS, textos en español neutro.
- **Aviso de versión nueva (H3.1):** al abrir la app y al volver a ella se descarga `v2/js/version.js` sin caché y se compara con la versión cargada. Si la publicada es más nueva, aparece "Hay una versión nueva · Actualizar". Al tocar, se vuelven a descargar de la red los archivos de la app (reemplazan la copia vieja del navegador) y se recarga la página. No se borran datos del sitio, ni la caché de Firestore, ni `localStorage` (las claves `rutina-*` de la v1.2 quedan intactas). Sin service worker. Para publicar una versión basta con subir el número en `version.js`. GitHub Pages puede tardar unos 10 minutos en servir la nueva.

Estructura propuesta:
```
v2/
  index.html
  css/app.css
  js/firebase-config.js   ← config pública del proyecto Firebase
  js/app.js               ← arranque y navegación
  js/auth.js  js/db.js  js/views/*.js  js/migracion.js
  data/ejercicios.json    ← librería semilla (ver `total` en el archivo)
  data/rutina.json        ← rutina de 5 días (30 bloques)
  data/musculos.json      ← músculos y grupos de "Por músculo"
  data/migracion_v1.json  ← traducción v1.2 → v2 para la migración
  media/                  ← miniaturas SVG (más adelante)
  admin.html              ← carga la librería y la rutina a Firestore (solo admin)
firestore.rules           ← reglas de seguridad (se pegan en la consola)
tools/build_data.py       ← genera v2/data/ desde la v1.2
docs/plan_v2.md           ← este documento
CLAUDE.md                 ← instrucciones para Claude Code
```

## 4. Modelo de datos (Firestore)
**Idea central:** un **ejercicio** (librería) no es lo mismo que un **bloque** de la rutina. El bloque "Press de pecho · 3 × 6–8 · 2–3 min" del Día 1 apunta a 3 o más ejercicios de la librería. Los registros se guardan **por ejercicio**, así que el historial se comparte entre días (corrige el error B-01).

| Colección | Documento | Campos principales |
|---|---|---|
| `ejercicios` | `{ejercicioId}` (slug, p. ej. `press-pecho-maquina`) | ver sección 5 |
| `rutinas` | `{rutinaId}` (p. ej. `rutina-5-dias`) | `nombre`, `dias[]` → `{id, corto, nombre, desc, tiempo, cardio, bloques[]}`; `semanaTipo` (7 valores, lunes a domingo: `diaId` o `null` = descanso); bloque → `{id, nombre, grupo, secundarios[], series, repsMin, repsMax, descanso, nota, opciones:[ejercicioId]}` |
| `usuarios` | `{uid}` | `nombre`, `email`, `foto`, `grupoId`, `rutinaId`, `fechaInicio`, `creado`, `nombreV1` (nombre que usaba en la hoja) |
| `usuarios/{uid}/elecciones` | `{rutinaId}` | mapa plano `bloqueId → ejercicioId`, sin otros campos (corrige B-02: va en la cuenta, no en el teléfono, y no usa números de posición). Si un bloque no tiene elección, se usa su primera opción |
| `config` | `musculos` | músculos (nombre, grupo, regiones del mapa) y grupos de "Por músculo" (de `musculos.json`) |
| `config` | `semilla` | registro de la última carga desde `admin.html`: versiones, total de ejercicios, `cargadoEn`, `cargadoPor` |
| `grupos` | `{grupoId}` aleatorio | `nombre`, `creadoPor`, `miembros[]` |
| `registros` | `{registroId}` | `uid`, `grupoId`, `fecha`, `ejercicioId`, `bloqueId`, `diaId`, `series:[{kg, reps}]`, `actualizado`, `origen` (`v2` / `v1-telefono` / `v1-hoja` / `v1-respaldo`), `v1Id` |

**Reglas de seguridad** (`firestore.rules`, escritas en H2 y probadas con el emulador):
- `ejercicios`, `rutinas` y `config`: lectura para cualquier usuario con sesión; escritura solo el admin (`pedroklie21@gmail.com`, con correo verificado).
- "Mismo grupo" significa: estar en `grupos/{grupoId}.miembros` del grupo que dice el documento. No basta con escribir un `grupoId` en el perfil propio.
- `usuarios/{uid}`: cada uno escribe solo el suyo; lo leen él y los miembros de su grupo. Sus `elecciones`: solo la propia persona.
- `grupos`: lectura con sesión (el `grupoId` aleatorio del link es la invitación). Al crear, `creadoPor` y `miembros` deben ser solo uno mismo. Al editar, cada uno solo puede agregarse o quitarse a sí mismo; cualquier miembro puede cambiar el `nombre`. No se borran.
- `registros`: cada uno crea, edita y borra solo los suyos (`uid` = su usuario, no se puede cambiar, máximo 20 series). Leen el dueño y los miembros del grupo del registro.
- Todo lo demás está bloqueado.

**Lectura en la app (H3):** primero la caché del teléfono (abre rápido y sin señal); si falta algo, el servidor. En segundo plano se lee `config/semilla`: si `cargadoEn` cambió desde la última vez, se vuelven a leer la rutina, la librería y los músculos. Así la librería completa no se lee en cada apertura.
**Pestaña al abrir (H3):** el día que toca hoy según `semanaTipo` (si es descanso, el primero). Si la persona eligió otra pestaña ese mismo día, se recuerda hasta el día siguiente (`localStorage`, clave `gymbrosio-pestana`; la v2 nunca escribe claves `rutina-*`).

**Consumo estimado:** 4 personas × ~30 lecturas por sesión. El límite gratis es de 50.000 lecturas y 20.000 escrituras al día.

## 5. Librería de ejercicios: esquema
| Campo | Valores |
|---|---|
| `id`, `nombre`, `alias[]` | Slug, nombre en español, otros nombres usados en gimnasios (Venezuela y LATAM) |
| `equipo` | `barra`, `barra_z`, `mancuernas`, `kettlebell`, `maquina_selector` (placas con pasador), `maquina_discos` (se cargan discos), `polea`, `smith`, `peso_corporal`, `banda`, `fitball`, `otro` |
| `musculoPrincipal` | `pecho`, `dorsal`, `espalda_media`, `trapecio`, `hombro_frontal`, `hombro_lateral`, `hombro_posterior`, `biceps`, `triceps`, `antebrazo`, `abdomen`, `oblicuos`, `lumbar`, `gluteos`, `cuadriceps`, `isquios`, `aductores`, `abductores`, `gemelos` |
| `musculosSecundarios[]` | Mismas claves |
| `patron` | `empuje_horizontal`, `empuje_vertical`, `tiron_horizontal`, `tiron_vertical`, `sentadilla`, `bisagra`, `zancada`, `empuje_cadera`, `aislamiento`, `core`, `gemelo` |
| `mecanica` | `compuesto` / `aislamiento` |
| `lateralidad` | `bilateral` / `unilateral` / `alterno` |
| `tipoRegistro` | `peso`, `peso_corporal`, `lastrado`, `asistido` (más peso = más ayuda), `tiempo` |
| `incrementoKg` | Salto mínimo típico (1, 2, 2,5, 5) |
| `posicion` | `de_pie`, `sentado`, `acostado`, `boca_abajo`, `inclinado`, `colgado`, `de_rodillas`, `apoyo_manos` (flexiones) |
| `nivel` | `principiante` / `intermedio` / `avanzado` |
| `cargaArticular[]` | `hombro`, `codo`, `muneca`, `lumbar`, `cadera`, `rodilla` (informativo, para elegir alternativas; no es consejo médico) |
| `consejo` | 1–2 frases de técnica |
| `media` | `{miniatura, imagenes[], video}`: rutas dentro de `v2/media/`, vacías al inicio |
| `fuente` | Origen de los datos y su licencia |

Los botones de YouTube y Google se generan con el nombre, como hoy. No se guardan series ni reps en el ejercicio: eso vive en el bloque.

**Fuentes para ampliar:** free-exercise-db (datos de dominio público, en inglés; **no usar sus imágenes** hasta confirmar la licencia) y wger (CC-BY-SA, exige atribución). Todo se traduce y se adapta a este esquema.

## 6. Cambios de interfaz incluidos en la v2
- **Tarjeta de bloque (H3.1):**
  - **Cerrada** (se ve siempre, muestra el ejercicio elegido): a la izquierda el mapa muscular compacto de frente y espalda (76 px de ancho); a la derecha el bloque, el nombre del ejercicio, el equipo con su color de disco, series y descanso, el consejo recortado a 2 líneas (al tocarlo se ve completo), los músculos en una línea ("Pecho · + tríceps, hombro frontal") y los botones pequeños Video e Imágenes. Más adelante el registro de series (H4) va aquí.
  - **Abierta:** tocar el nombre o la flecha abre solo la lista de opciones del bloque para cambiar el ejercicio. Ya no hay sección "Detalles". Al elegir otra opción, la parte cerrada pasa a mostrar el ejercicio nuevo (mapa, consejo, músculos, enlaces y equipo).
  - **Cuando haya miniaturas** (`media.miniatura`): la miniatura ocupa el lugar del mapa en la tarjeta cerrada y el mapa pasa a la parte abierta, encima de las opciones.
  - Si el bloque tiene una sola opción, la tarjeta no se abre.
- **Selector de opción (estilo A):** cada opción es una fila entera tocable (alto mínimo de 52 px) con un círculo del color de disco de su equipo (azul, amarillo o verde); la elegida tiene el círculo relleno con un check. Accesible: `role="radiogroup"` por bloque y `role="radio"` con `aria-checked` en cada opción; con teclado, las flechas mueven el foco y Espacio o Enter eligen. Al elegir aparece "Cambiaste a X · Deshacer".
- Desaparece el filtro "Ver solo mis elecciones".
- **Limpieza:** fuera la marca "Original", los avisos de "Nuevo" o "4 → 3 series" y la sección "Qué cambié" de Claves.
- **Registro según `tipoRegistro` del ejercicio:** `peso` → kg × reps; `peso_corporal` → solo reps; `lastrado` → kg extra (0 = sin lastre) × reps; `asistido` → kg de ayuda × reps (**menos ayuda = mejora**, corrige L-07); `tiempo` → segundos por serie (plancha). La sugerencia y el "mejoró" de Progreso respetan esa lógica.
- **Sugerencia de peso por ejercicio:** "La vez pasada" busca el último registro de ese ejercicio en cualquier día. Si el rango de reps de hoy es distinto, la sugerencia sale del 1RM estimado (Epley: peso = 1RM / (1 + reps/30)), redondeada al `incrementoKg`.

## 7. Migración sin perder datos
Tres fuentes, de la más completa a la de respaldo. Se combinan por `v1Id`, así que importar dos veces no duplica nada:
1. **Este teléfono:** la v2 lee las claves de la v1.2 (`rutina-log`, `rutina-choices`, `rutina-profile`, `rutina-group`) y ofrece "Importar mis datos de la v1.2". **Nunca las borra ni las modifica.**
2. **Hoja del grupo:** la persona elige su nombre de la v1.2 ("¿Cuál de estos eres?") y se importan sus filas. Sirve si usó otro navegador u otro teléfono.
3. **Respaldo .json:** importación manual.

Traducción v1 → v2: una tabla fija (`js/migracion.js`) convierte `día + posición + nombre de opción` en `bloqueId + ejercicioId`. Las elecciones de la v1 (por número de posición) se convierten igual.

**Antes de migrar, cada uno en la v1.2:** Progreso → Ajustes → "Sincronizar ahora" y "Descargar respaldo".
**Durante el desarrollo** se sigue entrenando con la v1.2. La importación se repite al final (hito 7) para traer lo más reciente.

## 8. Hitos (cada uno = una sesión de Claude Code + un PR)
| Hito | Qué | Se considera listo cuando… |
|---|---|---|
| **H1** | Carpeta `v2/`, conexión con Firebase, login con Google, pantalla de inicio con tu nombre y foto, aviso para navegadores internos | Pedro entra con Google desde su teléfono en `/rutina/v2/` |
| **H2** | `firestore.rules` y `admin.html`, que carga en Firestore los datos semilla **ya preparados** en `v2/data/` (`ejercicios.json`, `rutina.json`, `musculos.json`; ver `v2/data/README.md`). No regenerar los datos: si hace falta cambiarlos, usar `tools/build_data.py` | La librería, la rutina y los músculos aparecen en la consola de Firestore |
| **H3** | Vista de día con la tarjeta desplegable, elecciones guardadas en la cuenta | Elegir una opción en un teléfono se ve en otro |
| **H4** | Registro por serie por ejercicio, "la vez pasada" en cualquier día, sugerencia con 1RM, funcionamiento sin señal | Se registra una sesión completa en modo avión y se sincroniza después |
| **H5** | Progreso (Yo / Grupo / Ajustes), grupos con link de invitación, Por músculo y Claves leyendo de la librería | Los 4 ven sus tarjetas en Grupo |
| **H6** | Migración (teléfono, hoja, .json) | Cada uno ve en la v2 su historial de la v1.2 |
| **H7** | Prueba de los 4, migración final, v2 a la raíz y v1.2 a `v1/` | Una semana de uso sin errores graves |

Después de la v2.0: librería ampliada (C-06), miniaturas (F-08), temporizador (F-03), semana del programa y RPE (C-02, C-03), calentamiento (C-01), gráfico de araña (F-17), PWA instalable (T-01).

## 9. Pasos manuales que hace Pedro (Claude Code no puede)
1. Crear el release `v1.2` en GitHub.
2. Crear el proyecto de Firebase, activar el login con Google, crear Firestore y copiar la configuración web.
   En Authentication → Configuración → **Dominios autorizados**, agregar `pedroklie21.github.io` (si no, el login falla con `auth/unauthorized-domain`).
3. Pegar las reglas de `firestore.rules` en la consola (pestaña Reglas → Publicar) cada vez que cambien.
4. Revisar y fusionar cada PR en GitHub.
5. Probar en el teléfono después de cada hito.
