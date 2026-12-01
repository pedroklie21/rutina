# Plan técnico v2.0: Gymbrosio con Firebase

**Fecha:** 2026-11-30 · **Estado:** aprobado por Pedro · **Versión actual en uso:** v1.2 (no se toca)

## 1. Decisiones tomadas
| Tema | Decisión |
|---|---|
| **Meta final** | **Una app nativa completa (Android y, después, iOS) publicada en las tiendas, más su versión web.** Las dos salen del mismo código de `v2/`, empaquetado con Capacitor para el teléfono (sección 10). La PWA instalable es un paso intermedio, no el destino |
| Base de datos | **Firebase Firestore**, plan Spark (gratis, sin tarjeta) |
| Login | **Google** (Firebase Authentication). En la web, con `signInWithPopup`; en la app nativa, con el login nativo de Google (sección 10) |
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
- **Preparada para la app nativa:** el código sigue las reglas de la sección 10.2, para que empaquetarlo con Capacitor no obligue a rehacer nada.
- **Aviso de versión nueva (H3.1):** al abrir la app y al volver a ella se descarga `v2/js/version.js` sin caché y se compara con la versión cargada. Si la publicada es más nueva, aparece "Hay una versión nueva · Actualizar". Al tocar, se vuelven a descargar de la red los archivos de la app (reemplazan la copia vieja del navegador) y se recarga la página. No se borran datos del sitio, ni la caché de Firestore, ni `localStorage` (las claves `rutina-*` de la v1.2 quedan intactas). Para publicar una versión basta con subir el número en `version.js`. GitHub Pages puede tardar unos 10 minutos en servir la nueva.
- **Service worker mínimo (H4, `v2/sw.js`):** guarda los archivos de la app en el teléfono para que abra en modo avión aunque el navegador haya cerrado la pestaña. Funciona "red primero": con señal siempre usa la versión de la red (y guarda una copia); sin señal, o si la red tarda más de 4 s, usa la copia. Solo guarda archivos de `v2/`, el SDK de Firebase de gstatic y las fuentes de Google; nunca toca las peticiones a Firestore ni al login (de los datos sin señal se encarga la caché de Firestore). No hay lista fija de archivos: la app le pasa los que ya cargó. No borra datos del sitio ni `localStorage`; solo limpia versiones viejas de su propia caché (`gymbrosio-app-N`). Es compatible con el aviso de versión nueva. Adelanta la parte "sin señal" de T-01; la app instalable sigue en T-01.

Estructura propuesta:
```
v2/
  index.html
  css/app.css
  js/firebase-config.js   ← config pública del proyecto Firebase
  js/app.js               ← arranque y navegación
  js/auth.js  js/db.js  js/views/*.js
  js/migracion.js         ← migración v1.2 → v2 (H6; lee data/migracion_v1.json)
  data/ejercicios.json    ← librería semilla (ver `total` en el archivo)
  data/rutina.json        ← rutina de 5 días original (histórico desde H8.1: ya no se carga)
  data/rutinas/           ← (H8.1) index.json = {recomendada, rutinas: [ids]} y un archivo por rutina, {id}.json
  js/rutinas.js           ← (H8.1) rutina nueva, "Ahora no", historial y fin de bloque (lógica pura)
  data/musculos.json      ← músculos y grupos de "Por músculo"
  data/migracion_v1.json  ← traducción v1.2 → v2 para la migración
  data/programa.json      ← fases, RPE, calentamiento y glosario (H8)
  js/programa.js          ← semana, fase, descarga, aproximación y descanso (H8, lógica pura)
  js/descanso.js          ← temporizador de descanso y pantalla encendida (H8)
  media/                  ← miniaturas SVG (más adelante)
  admin.html              ← carga la librería y las rutinas a Firestore (solo admin)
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
| `rutinas` | `{rutinaId}` (p. ej. `rutina-5-dias`, `bloque-2`) | `nombre`, (H8.1) `descripcion`, `disponibleDesde` (`AAAA-MM-DD`: desde ese día se ofrece como "Rutina nueva"), `semanas` (largo del bloque, hoy 8), `reemplaza` (id de la rutina anterior; informativo), `version`, `dias[]` → `{id, corto, nombre, desc, tiempo, cardio, calentamiento, bloques[]}` (`calentamiento`, H8: qué movilidad usar, una clave de `programa.calentamiento.movilidad`, hoy `torso` o `pierna`); `semanaTipo` (7 valores, lunes a domingo: `diaId` o `null` = descanso); bloque → `{id, nombre, grupo, secundarios[], series, repsMin, repsMax, descanso, nota, opciones:[ejercicioId]}` |
| `usuarios` | `{uid}` | `nombre`, `email`, `foto`, `grupoId` (H5.1: el grupo actual, uno solo por persona; `null` = sin grupo), `rutinaId`, `fechaInicio`, `creado`, `nombreV1` (nombre que usaba en la hoja), `favoritos` (H4.1: lista de `ejercicioId`; se escribe con `arrayUnion`/`arrayRemove` sin tocar el resto del perfil; las reglas no cambiaron), `nombreVisible` (H5: nombre que se muestra en la app; si falta, se usa el de Google. `nombre` sigue siendo la copia del nombre de Google que hace la app al entrar, que nunca toca `nombreVisible`), `equipoNoDisponible` (H5, F-22: lista de valores de `equipo` que no hay en su gimnasio; vacía o ausente = todo disponible; se escribe con `arrayUnion`/`arrayRemove`), `migracionV1` (H6: `{fecha, origen, registros, elecciones}` de la última vez que trajo datos de la v1.2; la app solo mira si existe), `fechaInicio` (H8: inicio del programa, texto `AAAA-MM-DD`; si falta, la app usa la fecha del primer registro con series, o hoy, y pide confirmarla una vez; desde H8.1 es el inicio de la rutina actual), `historialRutinas` (H8.1: `[{rutinaId, desde}]`, las rutinas que usó en orden; si falta, la app lo crea con la rutina actual y su `fechaInicio` (o `null`); al cambiar la fecha de inicio se ajusta el `desde` de la última entrada si es de la rutina actual). La app escucha el perfil propio con una sola escucha (favoritos, nombre visible, equipo y, desde H5.1, `grupoId`; desde H8.1 también `rutinaId` e `historialRutinas`: si la rutina cambia en otro teléfono, la vista la sigue) |
| `usuarios/{uid}/elecciones` | `{rutinaId}` | mapa plano `bloqueId → ejercicioId` con la **elección habitual** (corrige B-02: va en la cuenta, no en el teléfono, y no usa números de posición). Puede ser cualquier ejercicio activo de la librería, aunque no esté en `bloque.opciones` (H4). Si un bloque no tiene elección, se usa su primera opción. Campo aparte `soloHoy: {fecha, mapa: {bloqueId → ejercicioId}}` (H4): cambios de un solo día; se ignora si `fecha` no es la de la sesión y se escribe completo (`mergeFields`). El código lo separa del mapa y nunca lo trata como un bloque |
| `config` | `musculos` | músculos (nombre, grupo, regiones del mapa) y grupos de "Por músculo" (de `musculos.json`) |
| `config` | `claves` | contenido de la pestaña Claves (de `claves.json`, H5): `secciones[]` con `id`, `titulo`, `intro`, `tipo` (`tabla` / `lista` / `pasos`) y `columnas` + `filas` o `items`. Firestore no admite listas dentro de listas: `admin.html` sube cada fila como `{celdas: [...]}` |
| `config` | `programa` | (H8, de `programa.json`) `fases[]` → `{id, nombre, semanas: [desde, hasta], esfuerzo, rpeSeries, rpeUltimaSerie, factorSeries, texto}`; `ciclo` → `{desdeSemana, longitud, fasesPorSemanaDelCiclo[], texto}`; `calentamiento` → `{duracion, general[], movilidad: {torso[], pierna[]}, aproximacion: {primerEjercicio[], musculoDistinto[], texto}}` (cada paso `{porcentaje, reps, nota}`); `glosario[]` → `{termino, definicion}`; `consejoRpe`. Se sube tal cual (no tiene listas dentro de listas). Una fase es de **descarga** si `0 < factorSeries < 1` |
| `config` | `rutinas` | (H8.1, de `rutinas/index.json`) `{recomendada}`: id de la rutina que se ofrece con "Rutina nueva" |
| `config` | `semilla` | registro de la última carga desde `admin.html`: versiones (desde H5 también `clavesVersion`; desde H8 `programaVersion`; desde H8.1 `rutinas: {id: version}` y `recomendada` en lugar de `rutinaId`/`rutinaVersion`), total de ejercicios, `cargadoEn`, `cargadoPor` |
| `grupos` | `{grupoId}` aleatorio (id automático de Firestore) | `nombre` (texto de 1–40 caracteres), `creadoPor`, `miembros[]` (lista de `uid`), `creado` (H5.1). No se borran: si salen todos, queda con `miembros` vacío |
| `registros` | `{uid}_{fecha}_{bloqueId}` (H4: un documento por persona + fecha + bloque) | `uid`, `grupoId` (H5.1: el grupo actual de la persona o `null`; al crear un grupo, unirse o salir se reescribe en **todos** sus registros, en lotes de hasta 400 escrituras, y cada registro nuevo o editado lleva el `grupoId` del perfil), `fecha` (`AAAA-MM-DD`), `rutinaId`, `diaId`, `bloqueId`, `ejercicioId` (el ejercicio hecho de verdad), `soloHoy` (bool), `series` según `tipoRegistro` (`[{kg, reps}]` para peso, lastrado y asistido; `[{reps}]` para peso corporal; `[{seg}]` para tiempo; las vacías van con `null`), `actualizado`, `origen` (`v2` / `v1-telefono` / `v1-hoja` / `v1-respaldo`), `v1Id` y `v1Actualizado` (H6, solo en los migrados: `id` y `updated` de la entrada de la v1.2), `fase` (H8: id de la fase del programa en la fecha de la sesión, o `null` antes del inicio o sin programa; se recalcula en cada escritura; los registros anteriores al H8 no la tienen y no cuentan como descarga). Si se editan en la v2 pasan a `origen: "v2"`. Si se borran todas las series, se borra el documento |

**Reglas de seguridad** (`firestore.rules`, escritas en H2 y probadas con el emulador):
- `ejercicios`, `rutinas` y `config`: lectura para cualquier usuario con sesión; escritura solo el admin (`pedroklie21@gmail.com`, con correo verificado).
- "Mismo grupo" significa: estar en `grupos/{grupoId}.miembros` del grupo que dice el documento. No basta con escribir un `grupoId` en el perfil propio.
- `usuarios/{uid}`: cada uno escribe solo el suyo; lo leen él y los miembros de su grupo. Sus `elecciones`: solo la propia persona. Desde H5.1, el `grupoId` del perfil debe ser `null`, no estar, o un grupo del que la persona ya sea miembro; en un `update` también se acepta conservar el que ya había (si el grupo dejara de existir, el perfil no queda bloqueado), pero nunca poner uno ajeno.
- `grupos`: leer **un** grupo por su id (`get`): cualquiera con sesión (el `grupoId` aleatorio del link es la invitación). **Listar** (`list`, H5.1): solo los grupos donde la persona está en `miembros`; una consulta sobre `grupos` debe filtrar con `where("miembros", "array-contains", uid)` (hoy la app no consulta la colección). Al crear, `creadoPor` y `miembros` deben ser solo uno mismo y (H5.1) solo van los campos `nombre`, `creadoPor`, `miembros` y `creado`, con un `nombre` de 1–40 caracteres. Al editar, cada uno solo puede agregarse o quitarse a sí mismo; cualquier miembro puede cambiar el `nombre` (también de 1–40). No se borran.
- `registros`: cada uno crea, edita y borra solo los suyos (`uid` = su usuario, no se puede cambiar, máximo 20 series). Desde H5.1, al crear y editar, el `grupoId` debe ser `null`, no estar, o un grupo del que la persona ya sea miembro. Leen el dueño y los miembros del grupo del registro.
- Todo lo demás está bloqueado.
- **Revisión H5.1** (probada con el emulador: 75 casos con dos miembros, una persona ajena y un lote de 400 registros): validación de `grupos` al crear y renombrar, `get`/`list` separados en `grupos` y `grupoId` válido en perfiles y registros. Aun así, la app solo muestra a quienes están en `grupos/{id}.miembros`.
- **Pendiente para la fase 4 (T-07):** los miembros de un grupo pueden leer el perfil completo de los demás, correo incluido (la app solo muestra nombre y foto). Antes de abrir la app a desconocidos hay que separar un perfil público (nombre y foto) del privado.

**Lectura en la app (H3):** primero la caché del teléfono (abre rápido y sin señal); si falta algo, el servidor. En segundo plano se lee `config/semilla`: si `cargadoEn` cambió desde la última vez, se vuelven a leer la rutina (desde H8.1, la rutina que la persona tenga en ese momento, y las demás rutinas ya leídas), la librería y los músculos. Así la librería completa no se lee en cada apertura.
**Pestaña al abrir (H3):** el día que toca hoy según `semanaTipo` (si es descanso, el primero). Si la persona eligió otra pestaña ese mismo día, se recuerda hasta el día siguiente (`localStorage`, clave `gymbrosio-pestana`; la v2 nunca escribe claves `rutina-*`). Desde el H5 también se recuerdan las pestañas fijas (ids reservados `:progreso`, `:musculos`, `:claves`, que no pueden chocar con el id de un día) y la vista de Progreso (Yo / Grupo / Ajustes, clave `gymbrosio-progreso`; Grupo desde H5.1).

**Lectura de registros (H4):** la app escucha todos los registros de la persona (`where uid == …`) y filtra en el teléfono ("la vez pasada", la sesión). Esa consulta usa el índice simple automático: no hace falta crear índices compuestos. Las reglas no cambiaron en H4 (probado con el emulador: crear, editar, borrar, la consulta propia y que otra persona no pueda escribir ni leer).

**Grupo (H5.1):**
- **Invitación:** link `…/v2/?grupo={grupoId}`. Al abrirlo se guarda en el teléfono (`localStorage`, clave `gymbrosio-invitacion`) y se quita `?grupo=` de la dirección (salvo en un navegador interno, para que "Abrir en Chrome" lleve el link). Con sesión: "¿Unirte a {nombre}?" (si ya estaba en otro grupo, avisa que saldrá de ese). Sin sesión: se pregunta después de entrar con Google. Grupo inexistente: mensaje claro. Sin señal y sin el grupo en el teléfono: queda pendiente y se revisa al volver la señal.
- **Orden de las escrituras** (lo exigen las reglas: un `grupoId` solo vale si la persona ya es miembro en el servidor). **Crear:** `grupos/{id}` con uno mismo como único miembro y se espera la confirmación del servidor; después `usuarios/{uid}.grupoId` y el `grupoId` de todos los registros propios. **Unirse:** `arrayUnion` en el grupo nuevo y se espera la confirmación; después el perfil, los registros y, al final, `arrayRemove` en el grupo anterior (si lo había). Por eso **crear y unirse necesitan señal** (sin señal la app lo avisa y la invitación queda pendiente). **Salir:** `grupoId: null` en los registros propios y en el perfil y, al final, `arrayRemove` (funciona sin señal: queda en cola, en ese orden).
- **Registros nuevos o editados:** llevan el `grupoId` solo si la app confirmó que la persona está en `miembros`; si no, `null` (así el servidor nunca rechaza una serie por un `grupoId` viejo).
- **Lectura:** escucha de `grupos/{grupoId}` y, cuando el grupo confirma que la persona es miembro (sin escrituras pendientes), de `usuarios where grupoId == …` y `registros where grupoId == …` (índices simples automáticos, sin compuestos). Todo sale de la caché sin señal. De los perfiles solo se usan nombre, nombre visible y foto.
- **Registros desalineados:** si el perfil llega confirmado por el servidor y algún registro propio tiene otro `grupoId` (p. ej. se anotó sin señal en otro teléfono), la app lo corrige; nunca con un perfil sacado solo de la caché.

**Programa (H8):** `admin.html` sube `config/programa` en el mismo lote (todo o nada) que la librería, la rutina, los músculos y las claves, y muestra en la tabla de comparación la fila "Programa" (fases, semana del ciclo y versión) y, en "Rutina", en cuántos días hay calentamiento. La app lo lee con el resto del contenido (caché primero). **Reglas sin cambios**: `fechaInicio` va en el perfil propio y `fase` en los registros propios (probado con el emulador).
**Rutinas por persona y renovación (H8.1, F-34):** cada persona sigue SU rutina (`usuarios.rutinaId`); el grupo solo compara progresos. El grupo renueva la rutina cada 8 semanas (2 de adaptación, 5 de progresión y 1 de descarga).
- **Carga (`admin.html`):** lee `v2/data/rutinas/index.json` y cada `rutinas/{id}.json` (ya no `rutina.json`) y sube todas las rutinas y `config/rutinas = {recomendada}` en el mismo lote todo o nada. No borra rutinas que ya estén en Firestore. Revisa ids, días, opciones contra la librería, ids de bloque sin repetir entre rutinas, `disponibleDesde`, `semanas`, `reemplaza` y que la recomendada esté en el índice. La tabla muestra una fila por rutina (también las que solo están en Firestore) y la fila "Recomendada".
- **Lectura:** `config/rutinas` se lee con el resto del contenido (caché primero). Además de la rutina propia, la app lee (caché primero, una lectura por rutina) la recomendada, las del historial, las de los registros propios y las de los miembros del grupo; sin señal y sin caché se omite y se reintenta al volver la conexión.
- **Tarjeta "Rutina nueva"** (arriba de la vista de día): si `config/rutinas.recomendada` es distinta de la propia, está en el teléfono y hoy ≥ `disponibleDesde` (o no tiene fecha): "Rutina nueva: {nombre}", la descripción y "Empezar", "Ver ejercicios" (hoja de solo lectura con días, bloques, series, descanso y opciones) y "Ahora no" (se oculta 3 días en ese teléfono: `localStorage` `gymbrosio-rutina-ahora-no = {rutinaId, hasta}`).
- **Empezar / volver:** hoja con la fecha de inicio (lunes de la semana actual; se puede cambiar, nunca a una fecha futura). Escribe `rutinaId`, `fechaInicio` y una entrada más en `historialRutinas` en una sola escritura sin esperar (funciona sin señal) y la vista cambia al momento. Las elecciones ya son por rutina (`usuarios/{uid}/elecciones/{rutinaId}`): la nueva empieza con las opciones recomendadas y las de la anterior quedan guardadas. No se borra ni se modifica ningún registro ni elección.
- **Ajustes → Mi rutina:** la rutina actual con su fecha de inicio (y "semana N de M"), "Ver ejercicios", la recomendada si es distinta (con "Empezar"; si aún no está disponible, "Disponible desde {fecha}" sin "Empezar") y "Volver a una rutina anterior" (historial sin repetir, de la más nueva a la más vieja).
- **Fin del bloque:** si la semana del programa (hoy) es mayor que `semanas` y no hay tarjeta, aviso discreto "Terminaste tu bloque de {semanas} semanas. Cuando haya una rutina nueva, aparecerá aquí." (no aparece si la nueva está oculta con "Ahora no").
- **Progreso, Historial y Grupo:** los registros de rutinas anteriores siguen visibles (son por ejercicio). En el detalle (F-16), la columna "Día" usa la rutina del registro (con su nombre debajo si no es la actual); si no está en el teléfono, "—". "La vez pasada", la sugerencia y los favoritos van por ejercicio entre rutinas. **Último hecho:** si el bloque todavía no tiene registros en la rutina actual (rutina nueva), muestra el último ejercicio de otra rutina que sirva para el bloque (mismo `patron` y `musculoPrincipal` que alguna opción). En Grupo, los días previstos y los chips de cada miembro salen de SU rutina. La migración de la v1.2 (H6) sigue con `rutina-5-dias`.
- **Persona nueva:** sigue empezando con `rutina-5-dias` y ve la tarjeta de la recomendada.
- **Reglas sin cambios:** `config/{docId}` ya se lee con sesión y lo escribe solo el admin (cubre `config/rutinas`), y `usuarios/{uid}` lo escribe solo su dueño (cubre `historialRutinas`).

**Ajustes del descanso (H8):** "Iniciar el descanso automáticamente" (sí por defecto) y "Mantener la pantalla encendida mientras entreno" (no por defecto) se guardan en el teléfono (`localStorage`, claves `gymbrosio-descanso-auto` y `gymbrosio-pantalla`); el descanso en curso, en `gymbrosio-descanso`.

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
  - **Cerrada** (se ve siempre, muestra el ejercicio de la sesión): a la izquierda el mapa muscular compacto de frente y espalda (76 px de ancho); a la derecha el bloque, el nombre del ejercicio, el equipo con su color de disco, series y descanso, el consejo recortado a 2 líneas (al tocarlo se ve completo), los músculos en una línea ("Pecho · + tríceps, hombro frontal") y los botones pequeños Video e Imágenes. Debajo, siempre visible, el registro de series (H4).
  - **Abierta:** tocar el nombre o la flecha abre solo la lista de opciones del bloque para cambiar el ejercicio. Ya no hay sección "Detalles". Al elegir otra opción, la parte cerrada pasa a mostrar el ejercicio nuevo (mapa, consejo, músculos, enlaces y equipo).
  - **Cuando haya miniaturas** (`media.miniatura`): la miniatura ocupa el lugar del mapa en la tarjeta cerrada y el mapa pasa a la parte abierta, encima de las opciones.
  - Si el bloque tiene una sola opción y no hay alternativas en la librería, la tarjeta no se abre.
- **Selector de opción (estilo A):** cada opción es una fila entera tocable (alto mínimo de 52 px) con un círculo del color de disco de su equipo (azul, amarillo o verde); la elegida tiene el círculo relleno con un check. Accesible: `role="radiogroup"` por bloque y `role="radio"` con `aria-checked` en cada opción; con teclado, las flechas mueven el foco y Espacio o Enter eligen. Al elegir aparece "Cambiaste a X · Deshacer".
- Desaparece el filtro "Ver solo mis elecciones".
- **Limpieza:** fuera la marca "Original", los avisos de "Nuevo" o "4 → 3 series" y la sección "Qué cambié" de Claves.
- **Registro según `tipoRegistro` del ejercicio:** `peso` → kg × reps; `peso_corporal` → solo reps; `lastrado` → kg extra (0 = sin lastre) × reps; `asistido` → kg de ayuda × reps (**menos ayuda = mejora**, corrige L-07); `tiempo` → segundos por serie (plancha). La sugerencia y el "mejoró" de Progreso respetan esa lógica.
- **Barra de sesión (H4):** fecha de la sesión editable (por defecto hoy, nunca futura; si se elige otro día aparece "Otro día") y estado: "Guardado", "Guardando…", "Sin señal: se subirá después" o "Sin señal".
- **Registro por serie (H4):** dentro de cada tarjeta, una casilla por serie según `bloque.series` (o más si ya hay más anotadas), 3 por fila a 400 px. Los campos dependen del tipo (arriba). El placeholder muestra lo de la vez pasada. Se guarda mientras se teclea (700 ms después de la última tecla, al salir del campo, al cambiar de fecha o al ocultar la app), sin bloquear la pantalla sin señal. Enter pasa a la casilla siguiente. Serie completa = borde verde y contador "2/3".
- **"La vez pasada" y sugerencia (H4):** último registro de la persona con el mismo `ejercicioId` antes de la fecha de la sesión, en cualquier día y bloque. Muestra lo hecho ("60 kg × 8/8/7") y una sugerencia (incremento = `incrementoKg` del ejercicio, 2,5 si no tiene):
  - `peso`, mismo rango (doble progresión): todas las series en el máximo del rango → "Sube a X kg y vuelve a {repsMin} reps"; alguna del peso más alto bajo el mínimo → "Mantén X kg hasta hacer {repsMin} reps en todas"; si no → "Mantén X kg y suma 1 rep".
  - `peso`, rango distinto: 1RM estimado (Epley: 1RM = kg × (1 + reps/30)) → peso = 1RM / (1 + repsMin/30), redondeado al incremento.
  - `lastrado`: igual con los kg de lastre; con rango distinto no se usa Epley (falta el peso corporal): "ajusta el lastre".
  - `asistido`: mejora = **menos ayuda** ("Baja la ayuda a X kg…").
  - `peso_corporal`: sumar reps. `tiempo`: sumar 5 s.
  - Primera vez: "Elige un peso con el que hagas {repsMin} reps y te queden 2–3 en reserva" (con variantes para ayuda, lastre, peso corporal y tiempo).
- **Cambio "solo hoy" (H4):** en la tarjeta abierta, cada opción recomendada tiene, además del círculo (= elección habitual), el botón "Solo hoy" (desde H4.1, en las demás secciones "Solo hoy" está en la vista previa, F-25). La tarjeta muestra "Solo hoy: X · Volver a Y". El registro se guarda con ese ejercicio y `soloHoy = true`, sin cambiar la habitual; al día siguiente vuelve la habitual. Elegir con el círculo quita el "solo hoy" del bloque. Si el cambio (círculo, solo hoy o volver) ocurre con series ya anotadas en la sesión, el registro pasa al ejercicio nuevo, como en la v1.2. Todos los cambios tienen "Deshacer".
- **Tarjeta abierta por secciones (H4.1):** las opciones salen en este orden y sin repetir ejercicios:
  1. **Recomendados:** `bloque.opciones`. Toda la fila es el círculo (elige directo), con "Solo hoy" y la estrella.
  2. **Último hecho (F-26):** solo si el último registro de ese bloque, en una fecha anterior a la sesión, tiene un ejercicio que no está en los recomendados. Un solo ejercicio, con la fecha ("20 nov").
  3. **Favoritos (F-27):** los favoritos de la persona que sirven para el bloque (mismo `patron` y `musculoPrincipal` que alguna opción, igual que "Ver más"), sin los que ya salen arriba.
  4. **Ver más (N):** el resto (ejercicios activos con el mismo `patron` y `musculoPrincipal`), con filtro por equipo (F-28).
  - La **elección habitual** siempre se ve con su círculo marcado y nunca queda dentro de "Ver más": si no está en Recomendados ni en Último hecho, sale en Favoritos (aunque se le quite la estrella). Lo mismo pasa con el ejercicio de "solo hoy" de la sesión.
  - En Último hecho, Favoritos y Ver más cada fila tiene el círculo (elige como habitual), el nombre (abre la vista previa sin elegir), el equipo, el nivel, "Unilateral" si aplica, la etiqueta "Solo hoy" si es el de la sesión y la estrella. Todas las filas del bloque forman un solo `radiogroup`.
- **F-25 Vista previa (H4.1):** tocar el nombre de un ejercicio de Último hecho, Favoritos o Ver más abre su ficha (hoja inferior, `<dialog>`) sin elegirlo: equipo, nivel, la miniatura si `media.miniatura` existe, el mapa muscular, músculo principal y secundarios, el consejo completo, Video e Imágenes y "La vez pasada" de ese ejercicio (fecha y series) si la persona ya lo hizo. Botones: "Siempre", "Solo hoy" ("Solo esta sesión" en fechas pasadas), la estrella y "Cerrar". Si ya es la habitual, en lugar de "Siempre" dice "Es tu elección habitual". Esc o tocar fuera también la cierran, y el foco vuelve al nombre.
- **F-27 Favoritos (H4.1):** una estrella (☆/★) en cada fila de todas las secciones y en la ficha: botón con `aria-pressed` y la etiqueta "Marcar como favorito". Tocarla no elige el ejercicio. Se guardan en `usuarios/{uid}.favoritos` y se ven en todos los teléfonos (también sin señal). **Elegir un ejercicio como habitual (círculo o "Siempre") lo agrega a favoritos de forma automática**: si después se cambia a otro, el anterior queda en Favoritos y no vuelve al fondo de "Ver más". "Solo hoy" no lo agrega. "Deshacer" de esa elección también quita el favorito agregado así. Se puede quitar la estrella a la habitual; sigue visible porque es la elección.
- **F-28 Filtro por equipo (H4.1):** dentro de "Ver más", chips que filtran la lista y actualizan el número: Todos · Máquina (`maquina_selector`, `maquina_discos`, `smith`) · Mancuernas · Barra (`barra`, `barra_z`) · Polea · Peso corporal · Otros (`kettlebell`, `banda`, `fitball`, `otro`). Solo salen los chips con algún ejercicio; si hay una sola categoría, no salen chips.
- **Pestañas (H5):** después de los días (construidas desde `rutina.dias`, sin asumir cuántos hay) van tres pestañas fijas: **Progreso**, **Por músculo** y **Claves**.
- **Progreso → Yo (H5):** resumen de la semana (lunes a domingo): sesiones (fechas distintas con registros, sobre los días previstos en `semanaTipo`), series anotadas y "ejercicios que mejoraron" (la última sesión de la semana de cada ejercicio frente a su sesión anterior). Mejoró según `tipoRegistro`: `peso` → mayor 1RM est. (Epley) o, si empata, más reps totales; `asistido` → menos ayuda o, si empata, más reps; `lastrado` → más lastre o, si empata, más reps; `peso_corporal` → más reps totales; `tiempo` → más segundos totales. Chips con los días de la rutina hechos esta semana. Una tarjeta por ejercicio registrado (disco, nombre, días y sesiones, última sesión con fecha, métrica — 1RM est., ayuda mínima, lastre máximo, mejor serie de reps o segundos totales —, tendencia desde la primera sesión y minigráfica), en el orden de la rutina (día y bloque) y después el resto. El mismo ejercicio en dos bloques del mismo día cuenta como una sesión. Sin registros: invita a anotar la primera serie.
- **F-16 Detalle del ejercicio (H5):** al tocar una tarjeta de Yo se abre una hoja inferior (`<dialog>`, como la vista previa F-25) con la métrica, la tendencia, una gráfica más grande y la tabla de todas las sesiones (fecha, día de la rutina, series y "Solo hoy"), de la más nueva a la más vieja.
- **Progreso → Ajustes (H5):** nombre visible (editable; vacío = el de Google), equipo de mi gimnasio (F-22) y la cuenta (cerrar sesión, enlace a la v1.2, Administración solo para el admin y la versión). La cuenta ya no aparece debajo de los días (solo en las pantallas de error, para poder cerrar sesión) y el enlace a la v1.2 del pie se oculta con la sesión iniciada; la versión sigue en el pie.
- **Progreso → Grupo (H5.1):** solo si la persona tiene grupo. Nombre del grupo y semana (lunes a domingo). Una tarjeta por miembro (la propia primero, marcada "tú"): sesiones de la semana sobre las previstas, series, "mejoraron" (cada uno comparado consigo mismo, igual que en Yo) y chips de los días hechos. Si solo está la persona, invita a compartir el link. **Comparar un ejercicio:** selector con los ejercicios que alguien del grupo registró y, por miembro, su última sesión (fecha, series, métrica) y su tendencia; quien no lo hizo aparece al final. Para `peso`, `lastrado` y `asistido` se ordena de menos a más kg de la última sesión (serie más pesada; en asistido, la de menos ayuda) como **orden de turnos**, numerado y explicado en una línea; para `peso_corporal` y `tiempo`, por nombre. No se muestra peso corporal ni datos personales: solo entrenamientos.
- **Ajustes → Grupo (H5.1):** sin grupo, "Crear grupo" (con nombre) y el aviso de que también se entra con un link de invitación. Con grupo: el nombre (cualquier miembro lo cambia), la lista de miembros (nombre visible o el de Google, con foto o iniciales), "Compartir link de invitación" (`navigator.share`; si no existe, se copia; si tampoco se puede, se muestra el link) y "Salir del grupo" (pide confirmación).
- **F-22 Equipo de mi gimnasio (H5):** casillas por tipo de equipo (máquina de placas, máquina de discos, polea, Smith, barra, barra Z, mancuernas, kettlebell, banda, fitball, otro; el peso corporal siempre está disponible). Por defecto, todo disponible. Efecto en la tarjeta abierta: en Último hecho, Favoritos y Ver más se ocultan los ejercicios con equipo no disponible (el número y los chips de Ver más se recalculan); en Recomendados no se ocultan, se ven atenuados con la etiqueta "No disponible en tu gimnasio". La elección habitual y el ejercicio de la sesión nunca se ocultan.
- **Por músculo (H5):** una tarjeta por grupo de `config/musculos` (en su orden, solo los que tienen series directas o indirectas), con el mapa muscular del grupo, las series directas por semana (suma de `bloque.series` con ese `grupo`), las indirectas (`bloque.secundarios`) y una barra de 0 a 20 con la marca en 10 (verde dentro de 10–20). Debajo, cada bloque del grupo: día, nombre del bloque y el ejercicio habitual de la persona.
- **Claves (H5):** muestra `config/claves` (tablas, listas y pasos). La vista no tiene texto de Claves escrito a mano; si falta el documento: "El administrador aún no cargó este contenido". A 400 px las tablas se apilan por fila, sin scroll horizontal.
- **Semana del programa (H8, C-02 y C-03):**
  - **Semana N** = semanas completas desde el lunes de la semana de `fechaInicio` hasta el lunes de la semana de la **sesión** + 1. **Fase:** la de `programa.fases` cuyas `semanas` contienen N; desde `ciclo.desdeSemana`, `ciclo.fasesPorSemanaDelCiclo[(N − desdeSemana) % longitud]` (hoy: 1–2 adaptación, 3–7 progresión, 8 descarga, 9–13 progresión, 14 descarga…). Antes del inicio no hay fase.
  - **Barra arriba de la vista de día:** "Semana N · {fase} · {esfuerzo}". Al tocarla, el texto de la fase y "Ver el programa en Claves".
  - **Fecha de inicio:** si falta, aviso discreto en la pantalla de los días ("¿Empezaste el programa el 14 oct? · Confirmar · Cambiar"); mientras tanto se usa esa fecha propuesta. **Progreso → Ajustes → Programa:** cambiar la fecha y "Reiniciar programa" (hoy, con confirmación). No se borran registros.
  - **RPE en la tarjeta:** "RPE 7" (o "RPE 7–8") junto al contador; si la última serie tiene otro objetivo, "última serie RPE 8–9" junto a la última casilla.
  - **Descarga:** aviso visible con la fase, el esfuerzo y su texto; cada bloque muestra `ceil(series × factorSeries)` casillas (mínimo 1) y "+ serie" para agregar más (hasta las series del bloque); la sugerencia dice usar un poco menos que la vez pasada (más ayuda en asistido, menos lastre, menos reps o segundos).
  - **"La vez pasada" para la sugerencia y el calentamiento salta las sesiones de descarga** (decisión de Pedro): usa la última sesión sin descarga; si solo hay de descarga, esa. La vista previa (F-25) muestra la última sesión tal cual.
  - **Progreso y Grupo:** las sesiones de descarga se marcan en la tabla del detalle y **no cuentan** para "mejoró", la tendencia, la métrica ni la gráfica (si todas son de descarga, se usan todas). En el comparador del grupo, igual para la métrica y la tendencia.
- **Calentamiento (H8, C-01):** bloque desplegable arriba de los bloques del día ("Calentamiento · 10 min"), cerrado por defecto: general, movilidad según `dia.calentamiento` y series de aproximación del **primer** bloque (solo `tipoRegistro` peso): los porcentajes de `aproximacion.primerEjercicio` sobre la serie más pesada de "la vez pasada" del ejercicio de la sesión, redondeados a `incrementoKg` (2,5 si no hay); sin historial, solo los porcentajes. Si el **segundo** bloque es de otro `grupo`, su tarjeta muestra la serie ligera de `musculoDistinto` (también solo peso).
- **Temporizador de descanso (H8, F-03):** arranca solo al completar una serie (al escribir las reps —los segundos en `tiempo`— y pasar a la siguiente casilla o salir del campo, con un valor nuevo), solo en la sesión de hoy y si el ajuste está activo. También se inicia tocando "Descanso 2–3 min" en la tarjeta (decisión de Pedro). Dura el número menor del rango ("2–3 min" → 2:00) y muestra el rango. Barra fija abajo con la cuenta, el ejercicio, "+30 s" y "Saltar". Se basa en la hora real (sigue bien con la pantalla apagada, al cambiar de app o si el navegador recarga la página). Al terminar: vibración (`navigator.vibrate` si existe; si la app estaba oculta, al volver) y la barra "Descanso terminado". Un temporizador a la vez. **Pantalla encendida:** Screen Wake Lock mientras la app está a la vista en un día de la rutina (si el navegador no lo permite, la casilla se desactiva).
- **Claves → Programa (H8):** primera sección de Claves, desde `config/programa`: tabla de fases, texto del ciclo, calentamiento (general, movilidad, tabla de aproximación y su texto), glosario y consejo del RPE. Sin contenido escrito a mano.
- **Qué ejercicio muestra la tarjeta (H4):** el del registro de esa fecha (si ya hay), si no el "solo hoy" de esa fecha, si no la habitual, si no la primera opción.

## 7. Migración sin perder datos
**Regla de oro:** la v2 solo **lee** las claves de la v1.2 (`rutina-log`, `rutina-choices`, `rutina-profile`, `rutina-group`). Nunca las escribe ni las borra (probado en H6: las claves `rutina-*` quedan idénticas antes y después, también tras recargar).

**Tres fuentes** (H6, se elige una por vez en Progreso → Ajustes → "Traer mis datos de la v1.2"):
1. **Este teléfono:** `rutina-log` (entradas `{id, date, day, slot, opt, sets:[{w, r}], updated}`) y `rutina-choices`.
2. **Hoja del grupo:** `GET` a la URL de Apps Script con `?group={código}` (como `fetchGroup()` de la v1.2). URL y código salen de `rutina-group` o se pegan a mano; también se acepta el link de invitación de la v1.2 (`?g=…&c=…`). La persona elige su nombre ("¿Cuál de estos eres?", con el número de registros); si las filas de un nombre tienen el `usuario_id` de `rutina-profile.uid`, ese nombre sale marcado. La hoja no tiene elecciones.
3. **Respaldo .json** de la v1.2 (`{app: "rutina-5-dias", profile, choices, log}`).

**Traducción** (`v2/js/migracion.js`, lógica pura; la tabla es `v2/data/migracion_v1.json`, que se descarga como archivo y no está en Firestore): `dias["{day}-{slot}"].bloque` → `bloqueId`; `opciones["{nombre de opción}"]` → `ejercicioId` ("Press de banca con mancuernas" del día 1 y "Press plano con mancuernas" del día 3 van a `press-banca-mancuernas`); `diaId` = el día de la rutina que contiene el bloque. Cada entrada con al menos una serie con reps > 0 se convierte en `registros/{uid}_{fecha}_{bloqueId}` con `uid`, `fecha`, `rutinaId` (`rutina-5-dias`, la rutina de la tabla), `diaId`, `bloqueId`, `ejercicioId`, `soloHoy: false`, `series` (solo las hechas, `[{kg: w, reps: r}]`, `w` vacío = 0, máximo 20), `grupoId` (el grupo confirmado o `null`), `origen` (`v1-telefono`, `v1-hoja` o `v1-respaldo`), `v1Id`, `v1Actualizado` y `actualizado`. Las entradas vacías se ignoran; las que no se pueden traducir se cuentan y se listan como "no reconocidas". Si dos entradas caen en el mismo id, gana la más nueva.

**Conflictos** (se lee del servidor lo que ya hay): no existe → nuevo; existe con `origen: "v2"` (o sin origen) → **no se pisa** ("ya estaba en la v2"); existe con `origen: "v1-*"` → se reemplaza solo si `v1Actualizado` es más nuevo (si no, "ya traído"). Así importar varias veces, o desde varias fuentes, nunca duplica ni pisa lo anotado en la v2.

**Elecciones:** `rutina-choices` (por índice, con `opcionesPorIndice`) → elección habitual **solo** en los bloques que todavía no tienen elección en la v2. Esos ejercicios también se agregan a favoritos.

**Pantalla:** fuentes disponibles (con número de registros y fechas), vista previa con conteos (nuevos, a actualizar, ya en la v2, ya traídos, no reconocidos con su lista, rango de fechas y elecciones), botón "Traer" con confirmación, escritura en lotes de hasta 400 esperando al servidor ("Guardando… 400/812") y resumen. Al final guarda `usuarios/{uid}.migracionV1 = {fecha, origen, registros, elecciones}`. **Necesita señal** (lee del servidor para comparar); sin señal lo avisa y reintenta al volver la conexión. Las reglas no cambiaron: los migrados cumplen las mismas reglas que los registros normales.

**Aviso al entrar:** si este teléfono tiene registros en `rutina-log` y `usuarios/{uid}.migracionV1` no existe, la pantalla de los días muestra "Tienes registros de la v1.2 en este teléfono · Traer". Se puede cerrar (se recuerda en `gymbrosio-aviso-v1`).

**Antes de migrar, cada uno en la v1.2:** Progreso → Ajustes → "Sincronizar ahora" y "Descargar respaldo".
**Durante el desarrollo** se sigue entrenando con la v1.2. La importación se repite al final (hito 7) para traer lo más reciente: lo ya traído no se duplica y lo cambiado en la v1.2 se actualiza.

## 8. Hitos (cada uno = una sesión de Claude Code + un PR)
| Hito | Qué | Se considera listo cuando… |
|---|---|---|
| **H1** | Carpeta `v2/`, conexión con Firebase, login con Google, pantalla de inicio con tu nombre y foto, aviso para navegadores internos | Pedro entra con Google desde su teléfono en `/rutina/v2/` |
| **H2** | `firestore.rules` y `admin.html`, que carga en Firestore los datos semilla **ya preparados** en `v2/data/` (`ejercicios.json`, `rutina.json`, `musculos.json`; ver `v2/data/README.md`). No regenerar los datos: si hace falta cambiarlos, usar `tools/build_data.py` | La librería, la rutina y los músculos aparecen en la consola de Firestore |
| **H3** | Vista de día con la tarjeta desplegable, elecciones guardadas en la cuenta | Elegir una opción en un teléfono se ve en otro |
| **H4** | Registro por serie por ejercicio (según `tipoRegistro`), barra de sesión con fecha y estado, "la vez pasada" en cualquier día y bloque, sugerencia con doble progresión o 1RM, cambio "solo hoy", "ver más alternativas", funcionamiento sin señal (caché de Firestore + service worker mínimo). Hechos en H4: **F-12, F-20, F-21 y F-24** | Se registra una sesión completa en modo avión y se sincroniza después |
| **H4.1** | Ajuste de la tarjeta abierta: secciones Recomendados / Último hecho / Favoritos / Ver más, favoritos en el perfil (con favorito automático al elegir "Siempre"), vista previa del ejercicio y filtro por equipo. Hechos: **F-25, F-26, F-27 y F-28**. Sin cambios en las reglas | Elegir "Siempre" un ejercicio de "Ver más" y cambiar después a otro deja el primero en "Favoritos" |
| **H5** | Progreso (Yo / Ajustes), Por músculo, Claves (`config/claves`, cargado desde `admin.html`) y Ajustes (nombre visible, equipo del gimnasio y cuenta). Hechos: **F-16 y F-22**. Sin cambios en las reglas | Cada uno ve su resumen semanal y sus tarjetas en Progreso, y Claves aparece tras volver a cargar los datos |
| **H5.1** | Grupos: crear e invitar con link (`?grupo=`, invitación pendiente si no hay sesión), vista Grupo con tarjeta semanal por miembro, comparador por ejercicio con orden de turnos y `grupoId` en todos los registros propios al crear, unirse o salir. **Reglas cambiadas** (`grupos`: campos al crear, nombre de 1–40 y `get`/`list` separados; `grupoId` válido en perfiles y registros). Hecho en v2.0.0-alfa.9 | Los 4 ven sus tarjetas en Grupo |
| **H6** | Migración (teléfono, hoja, .json): pantalla en Ajustes con vista previa y conteos, traducción con `migracion_v1.json`, sin duplicar ni pisar lo anotado en la v2, elecciones solo donde no había (y a favoritos), `usuarios.migracionV1` y aviso en la pantalla de los días. Sin cambios en las reglas. Hecho en v2.0.0-alfa.10 | Cada uno ve en la v2 su historial de la v1.2 |
| **H8** | "En el gimnasio": semana del programa con fase y RPE (C-02, C-03), descarga con menos series y "+ serie", `usuarios.fechaInicio` (confirmar, cambiar, reiniciar), `registros.fase` y descarga fuera de "mejoró" y la tendencia, calentamiento con series de aproximación (C-01), temporizador de descanso y pantalla encendida (F-03), Claves → Programa y `config/programa` cargado desde `admin.html`. Sin cambios en las reglas. Hecho en v2.0.0-alfa.11 | La barra muestra la semana y la fase, y el descanso arranca solo al completar una serie |
| **H8.1** | Rutinas por persona y renovación (F-34): `v2/data/rutinas/` (índice + un archivo por rutina) cargado desde `admin.html` con `config/rutinas.recomendada`, tarjeta "Rutina nueva" (Ver ejercicios, Empezar, Ahora no), empezar y volver a una rutina anterior sin tocar registros ni elecciones, `usuarios.historialRutinas`, Ajustes → Mi rutina, aviso de fin de bloque, día del registro según su rutina en Progreso y días previstos de cada miembro según su rutina en Grupo. Sin cambios en las reglas. Hecho en v2.0.0-alfa.12 | Cada uno empieza el Bloque 2 cuando aparece la tarjeta y sigue viendo su historial |
| **H7** | Prueba de los 4, migración final, v2 a la raíz y v1.2 a `v1/` | Una semana de uso sin errores graves |

Después de la v2.0: librería ampliada (C-06), miniaturas (F-08), gráfico de araña (F-17), PWA instalable (T-01) y **app nativa** (sección 10). (Temporizador F-03, semana del programa y RPE C-02 y C-03 y calentamiento C-01: hechos en H8.)

## 9. Pasos manuales que hace Pedro (Claude Code no puede)
1. Crear el release `v1.2` en GitHub.
2. Crear el proyecto de Firebase, activar el login con Google, crear Firestore y copiar la configuración web.
   En Authentication → Configuración → **Dominios autorizados**, agregar `pedroklie21.github.io` (si no, el login falla con `auth/unauthorized-domain`).
3. Pegar las reglas de `firestore.rules` en la consola (pestaña Reglas → Publicar) cada vez que cambien.
4. Revisar y fusionar cada PR en GitHub.
5. Probar en el teléfono después de cada hito.

## 10. Camino a la app nativa
### 10.1 Cómo se hace
- **Capacitor** (gratis, de código abierto) mete la misma web de `v2/` dentro de una app real de Android y de iOS, que se publica en las tiendas. No se reescribe la app en otro lenguaje: la web y la app comparten el código.
- Desde la app nativa se usan funciones del teléfono mediante *plugins* (piezas que conectan el JavaScript con el sistema): login nativo de Google, compartir, vibración, notificaciones del temporizador con la pantalla apagada y la cámara.
- La **versión web** sigue en GitHub Pages para quien no instale la app, y como respaldo.

### 10.2 Reglas desde ahora (para no rehacer nada después)
1. **Rutas relativas.** Nada depende de la dirección `/rutina/v2/`; dentro de la app la dirección es otra.
2. **Un solo módulo de plataforma** (`js/plataforma.js`): todo lo que cambia entre web y app nativa pasa por ahí (login, compartir, instalar, vibrar, notificaciones). El resto del código no pregunta en qué plataforma está.
3. **Login:** en la web, `signInWithPopup`; en la app nativa no funciona, así que ahí se usa el plugin `@capacitor-firebase/authentication` (login nativo de Google) y luego `signInWithCredential` con el mismo Firebase. El resto de la app no cambia.
4. **Service worker y aviso de versión nueva: solo en la web.** En la app nativa las actualizaciones llegan por la tienda.
5. **Compartir:** usar `navigator.share` a través de `plataforma.js`, para que en la app nativa se cambie por el plugin de compartir.
6. **SDK de Firebase:** en la web sigue desde la CDN con la versión fija. En la app nativa se copia dentro del paquete (para que abra sin señal desde el primer uso).
7. **Datos solo en Firestore o en el paquete**, nunca en archivos del servidor que la app no tenga.

### 10.3 Etapas
| Etapa | Qué | Costo |
|---|---|---|
| H11 · PWA instalable | Manifest, ícono y botón "Instalar". Sirve ya y reutiliza el ícono en la app nativa | Gratis |
| N1 · Prueba Android | Proyecto Capacitor, login nativo, sin señal, ícono. Se instala un APK de prueba en los 4 teléfonos, sin publicar | Gratis |
| N2 · Google Play | Cuenta de desarrollador, ficha de la tienda, política de privacidad, pruebas cerradas | 25 USD, un solo pago |
| N3 · iOS | Proyecto iOS y App Store | 99 USD al año + una Mac (propia, prestada o un servicio de compilación en la nube) |

### 10.4 Límites a tener en cuenta
- **Claude Code en la nube no puede generar la app firmada ni probarla en el teléfono.** Para Android, Pedro necesita Android Studio en su PC con Windows (gratis); Claude Code prepara el proyecto y las instrucciones. Más adelante se puede automatizar la compilación con GitHub Actions.
- **iOS exige una Mac** para compilar y publicar.
- **Google Play:** para cuentas personales nuevas pide verificar identidad y una prueba cerrada con testers antes de publicar. No acepta tarjetas prepagadas.
- Firebase necesita registrar la app de Android y la de iOS en la consola (gratis), con la huella SHA-1 de la firma para el login de Google en Android.
