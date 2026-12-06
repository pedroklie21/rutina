// Acceso a Firestore para la app: perfil, contenido (rutina, librería,
// músculos) y elecciones de cada persona.
// Misma versión FIJA del SDK que firebase.js y auth.js.
import {
  doc, collection, getDoc, getDocs, getDocFromCache, getDocsFromCache,
  getDocFromServer, getDocsFromServer, setDoc, deleteDoc, onSnapshot, serverTimestamp, deleteField,
  query, where, arrayUnion, arrayRemove, writeBatch, updateDoc
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { almacen } from "./util.js";
import { limpiarHistorial, historialInicial } from "./rutinas.js";

// Rutina que se asigna a quien entra por primera vez.
export const RUTINA_POR_DEFECTO = "rutina-5-dias";

const sinError = (e) => console.warn("Firestore:", e?.code || e);

// ---------- Perfil: usuarios/{uid} ----------

/**
 * Crea o actualiza usuarios/{uid} sin borrar campos que ya existan.
 * Devuelve { rutinaId, grupoId, historialRutinas } de la persona.
 * H8.1: si falta historialRutinas, se crea con la rutina actual y su fechaInicio.
 */
export async function guardarPerfil(usuario) {
  const ref = doc(db, "usuarios", usuario.uid);
  // Solo se copian los datos de Google. nombreVisible, favoritos y
  // equipoNoDisponible los cambia la persona en la app: aquí no se tocan.
  const base = {
    nombre: usuario.displayName || "",
    email: usuario.email || "",
    foto: usuario.photoURL || ""
  };

  // Primero lo guardado en el teléfono (rápido y sin señal); si no está, el servidor.
  let snap = null;
  try { snap = await getDocFromCache(ref); } catch { /* no está en la caché */ }
  if (!snap || !snap.exists()) {
    try { snap = await getDoc(ref); } catch (e) {
      if (e?.code === "permission-denied") throw e;
      snap = null; // sin señal y sin caché: se escribe lo básico y se sigue
    }
  }

  if (!snap) {
    // No sabemos si existe: merge solo con datos que no pisan nada importante.
    setDoc(ref, base, { merge: true }).catch(sinError);
    return { rutinaId: RUTINA_POR_DEFECTO, grupoId: null, historialRutinas: [] };
  }

  const actual = snap.exists() ? snap.data() : {};
  const cambios = {};
  for (const k of Object.keys(base)) if (actual[k] !== base[k]) cambios[k] = base[k];
  const rutinaId = actual.rutinaId || RUTINA_POR_DEFECTO;
  if (!actual.rutinaId) cambios.rutinaId = rutinaId;
  if (!actual.creado) cambios.creado = serverTimestamp();
  let historialRutinas = limpiarHistorial(actual.historialRutinas);
  if (!Array.isArray(actual.historialRutinas)) {
    historialRutinas = historialInicial(rutinaId, actual.fechaInicio);
    cambios.historialRutinas = historialRutinas;
  }
  // Las escrituras no se esperan: sin señal quedan en cola y se suben solas.
  if (Object.keys(cambios).length) setDoc(ref, cambios, { merge: true }).catch(sinError);
  return { rutinaId, grupoId: actual.grupoId || null, historialRutinas };
}

// ---------- Perfil en vivo: usuarios/{uid} ----------
// Una sola escucha del perfil para lo que la persona cambia en la app:
//  - favoritos (H4.1): lista de ejercicioId
//  - nombreVisible (H5): el nombre que se muestra; si no hay, el de Google
//  - equipoNoDisponible (H5, F-22): valores de `equipo` que no hay en su gimnasio
//  - migracionV1 (H6): si ya trajo sus datos de la v1.2 (solo se mira si existe)
//  - fechaInicio (H8): inicio del programa, "AAAA-MM-DD"
//  - rutinaId e historialRutinas (H8.1): la rutina que sigue y las que usó
//  - discosDisponibles (H13, F-41): discos de su gimnasio (lista de kg; ausente = los de por defecto)
// Las listas se escriben con arrayUnion/arrayRemove y el resto con merge,
// sin pisar los demás campos del perfil.

/**
 * Llama a fn({favoritos: Set, nombreVisible, equipoNoDisponible: Set, grupoId, migracionV1, fechaInicio,
 * rutinaId, historialRutinas, discosDisponibles, confirmado})
 * al inicio y con cada cambio. `confirmado` = el dato viene del servidor y no
 * hay escrituras pendientes (H5.1: solo entonces se corrigen los registros).
 */
export function escucharPerfil(uid, fn, alFallar) {
  const lista = (v) => new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  return onSnapshot(
    doc(db, "usuarios", uid),
    { includeMetadataChanges: true },
    (s) => {
      const d = s.exists() ? s.data() : {};
      const nv = typeof d.nombreVisible === "string" ? d.nombreVisible.trim() : "";
      fn({
        favoritos: lista(d.favoritos), nombreVisible: nv || null, equipoNoDisponible: lista(d.equipoNoDisponible),
        grupoId: typeof d.grupoId === "string" && d.grupoId ? d.grupoId : null,
        migracionV1: !!d.migracionV1,
        // H8: fecha de inicio del programa ("AAAA-MM-DD"); null = sin confirmar.
        fechaInicio: typeof d.fechaInicio === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.fechaInicio) ? d.fechaInicio : null,
        // H8.1: rutina que sigue (null = aún no se sabe) y su historial.
        rutinaId: typeof d.rutinaId === "string" && d.rutinaId ? d.rutinaId : null,
        historialRutinas: limpiarHistorial(d.historialRutinas),
        // H13: discos del gimnasio (null = no los cambió: se usan los de por defecto).
        discosDisponibles: Array.isArray(d.discosDisponibles) ? d.discosDisponibles.filter((n) => typeof n === "number") : null,
        confirmado: !s.metadata.fromCache && !s.metadata.hasPendingWrites
      });
    },
    (e) => { sinError(e); alFallar?.(e); }
  );
}

/** Marca (si = true) o desmarca un ejercicio como favorito. No se espera: sin señal queda en cola. */
export function marcarFavorito(uid, ejercicioId, si) {
  const ref = doc(db, "usuarios", uid);
  return setDoc(ref, { favoritos: si ? arrayUnion(ejercicioId) : arrayRemove(ejercicioId) }, { merge: true }).catch(sinError);
}

/** Guarda el nombre visible. Vacío = se borra y vuelve a usarse el nombre de Google. */
export function guardarNombreVisible(uid, nombre) {
  const ref = doc(db, "usuarios", uid);
  return setDoc(ref, { nombreVisible: nombre ? nombre : deleteField() }, { merge: true }).catch(sinError);
}

/**
 * Guarda la fecha de inicio del programa ("AAAA-MM-DD") y, si se pasa, el
 * historial con la fecha de la rutina actual ajustada (H8.1). No se espera.
 */
export function guardarFechaInicio(uid, fecha, historialRutinas = null) {
  const datos = historialRutinas ? { fechaInicio: fecha, historialRutinas } : { fechaInicio: fecha };
  return setDoc(doc(db, "usuarios", uid), datos, { merge: true }).catch(sinError);
}

/**
 * Cambia de rutina (H8.1): rutinaId, fechaInicio e historialRutinas en una
 * sola escritura. No toca registros ni elecciones. No se espera: sin señal
 * queda en cola y se sube sola.
 */
export function cambiarRutina(uid, { rutinaId, fechaInicio, historialRutinas }) {
  return setDoc(doc(db, "usuarios", uid), { rutinaId, fechaInicio, historialRutinas }, { merge: true }).catch(sinError);
}

/**
 * H13 (F-41): discos de su gimnasio, lista completa de kg (reemplaza la anterior).
 * No se espera: sin señal queda en cola y se sube sola. Las reglas no limitan las
 * claves de usuarios/{uid}: no hace falta cambiarlas.
 */
export function guardarDiscos(uid, lista) {
  return setDoc(doc(db, "usuarios", uid), { discosDisponibles: lista }, { merge: true }).catch(sinError);
}

/** Marca un tipo de equipo como no disponible (no = true) o disponible otra vez. */
export function marcarEquipo(uid, equipo, no) {
  const ref = doc(db, "usuarios", uid);
  return setDoc(ref, { equipoNoDisponible: no ? arrayUnion(equipo) : arrayRemove(equipo) }, { merge: true }).catch(sinError);
}

// ---------- Contenido: rutina, librería, músculos, claves, programa y fuerza ----------

async function leerDoc(ref, { servidor = false } = {}) {
  if (servidor) return getDocFromServer(ref);
  try {
    const s = await getDocFromCache(ref);
    if (s.exists()) return s;
  } catch { /* no está en la caché */ }
  return getDoc(ref);
}

async function leerColeccion(ref, { servidor = false } = {}) {
  if (servidor) return getDocsFromServer(ref);
  try {
    const s = await getDocsFromCache(ref);
    if (!s.empty) return s;
  } catch { /* no está en la caché */ }
  return getDocs(ref);
}

async function leerTodo(rutinaId, op) {
  const [r, ej, mu, cl, pr, rs, fz] = await Promise.all([
    leerDoc(doc(db, "rutinas", rutinaId), op),
    leerColeccion(collection(db, "ejercicios"), op),
    leerDoc(doc(db, "config", "musculos"), op).catch((e) => {
      if (e?.code === "permission-denied") throw e;
      return null; // sin mapa muscular la vista sigue funcionando
    }),
    // Claves (H5): si no está cargada todavía, la pestaña lo avisa.
    leerDoc(doc(db, "config", "claves"), op).catch((e) => { sinError(e); return null; }),
    // Programa (H8): fases, RPE y calentamiento. Sin él, la vista de día sigue sin esas partes.
    leerDoc(doc(db, "config", "programa"), op).catch((e) => { sinError(e); return null; }),
    // Rutina recomendada (H8.1). Sin ella no se ofrece "Rutina nueva".
    leerDoc(doc(db, "config", "rutinas"), op).catch((e) => { sinError(e); return null; }),
    // Equivalencias de fuerza (H10). Sin ellas no hay sugerencia desde un ejercicio parecido.
    leerDoc(doc(db, "config", "fuerza"), op).catch((e) => { sinError(e); return null; })
  ]);
  const rec = rs && rs.exists() ? rs.data()?.recomendada : null;
  const ejercicios = new Map();
  ej.forEach((d) => ejercicios.set(d.id, { id: d.id, ...d.data() }));
  const musculos = new Map();
  const dm = mu && mu.exists() ? mu.data() : null;
  (dm?.musculos || []).forEach((m) => musculos.set(m.id, m));
  return {
    rutinaId,
    rutina: r.exists() ? { id: r.id, ...r.data() } : null,
    ejercicios,
    musculos,
    grupos: Array.isArray(dm?.grupos) ? dm.grupos : [],
    // H11.1: regiones del cuerpo (vista simple del gráfico de araña) y forma de contar el volumen.
    regiones: Array.isArray(dm?.regiones) ? dm.regiones.filter((x) => x && typeof x.id === "string") : [],
    volumenMus: dm?.volumen && typeof dm.volumen === "object" ? dm.volumen : null,
    claves: cl && cl.exists() ? cl.data() : null,
    programa: pr && pr.exists() ? pr.data() : null,
    fuerza: fz && fz.exists() ? fz.data() : null,
    recomendada: typeof rec === "string" && rec ? rec : null,
    desdeCache: !!(r.metadata?.fromCache || ej.metadata?.fromCache)
  };
}

const CLAVE_SEMILLA = "gymbrosio-semilla";
const sello = (s) => (s && s.exists() ? s.data()?.cargadoEn?.toMillis?.() ?? null : null);

/**
 * Lee la rutina, la librería, los músculos y las claves. Usa la caché del teléfono si
 * ya los tiene (abre rápido y sin señal). En segundo plano revisa
 * config/semilla: si el admin cargó datos nuevos, los vuelve a leer del
 * servidor y llama a `alActualizar(contenido)`.
 * `rutinaId` puede ser una función (H8.1): la relectura usa la rutina que la
 * persona tenga EN ESE MOMENTO (pudo cambiarla mientras tanto).
 */
export async function cargarContenido(rutinaId, alActualizar) {
  const idActual = () => (typeof rutinaId === "function" ? rutinaId() : rutinaId);
  const contenido = await leerTodo(idActual());
  getDocFromServer(doc(db, "config", "semilla"))
    .then(async (s) => {
      const nuevo = sello(s);
      const guardado = almacen.leer(CLAVE_SEMILLA);
      if (!contenido.desdeCache || nuevo === guardado) { almacen.guardar(CLAVE_SEMILLA, nuevo); return; }
      const fresco = await leerTodo(idActual(), { servidor: true });
      almacen.guardar(CLAVE_SEMILLA, nuevo);
      alActualizar?.(fresco);
    })
    .catch(() => { /* sin señal: se revisa la próxima vez */ });
  return contenido;
}

// ---------- Elecciones: usuarios/{uid}/elecciones/{rutinaId} ----------
// El documento es un mapa plano bloqueId → ejercicioId (la elección habitual,
// puede ser cualquier ejercicio de la librería) y, aparte, el campo
// soloHoy: {fecha, mapa: {bloqueId → ejercicioId}} para los cambios de un día.
// H14 (F-56): superseries: {fecha, pares: [bloqueId de A1…]}, también de un día.

/**
 * Llama a fn({mapa, soloHoy, superseries}) al inicio y cada vez que cambian
 * (también desde otro teléfono). `soloHoy` y `superseries` nunca aparecen dentro de `mapa`.
 */
export function escucharElecciones(uid, rutinaId, fn, alFallar) {
  return onSnapshot(
    doc(db, "usuarios", uid, "elecciones", rutinaId),
    (s) => {
      const { soloHoy = null, superseries = null, ...mapa } = s.exists() ? s.data() : {};
      fn({ mapa, soloHoy, superseries });
    },
    (e) => { sinError(e); alFallar?.(e); }
  );
}

/** Guarda la elección habitual de un bloque. ejercicioId null = volver a la opción por defecto. */
export function guardarEleccion(uid, rutinaId, bloqueId, ejercicioId) {
  const ref = doc(db, "usuarios", uid, "elecciones", rutinaId);
  return setDoc(ref, { [bloqueId]: ejercicioId ?? deleteField() }, { merge: true }).catch(sinError);
}

/** Reemplaza el campo soloHoy completo ({fecha, mapa}). */
export function guardarSoloHoy(uid, rutinaId, soloHoy) {
  const ref = doc(db, "usuarios", uid, "elecciones", rutinaId);
  return setDoc(ref, { soloHoy }, { mergeFields: ["soloHoy"] }).catch(sinError);
}

/** H14: reemplaza el campo superseries completo ({fecha, pares}). */
export function guardarSuperseries(uid, rutinaId, superseries) {
  const ref = doc(db, "usuarios", uid, "elecciones", rutinaId);
  return setDoc(ref, { superseries }, { mergeFields: ["superseries"] }).catch(sinError);
}

// ---------- Registros: registros/{uid}_{fecha}_{bloqueId} ----------
// Se escuchan TODOS los registros de la persona (where uid == …) y se filtran
// en el teléfono: así no hacen falta índices compuestos en Firestore.

/**
 * Llama a fn(registros, {pendientes, desdeCache}) al inicio y con cada cambio.
 * `pendientes` = hay escrituras que todavía no llegaron al servidor.
 */
export function escucharRegistros(uid, fn, alFallar) {
  const q = query(collection(db, "registros"), where("uid", "==", uid));
  return onSnapshot(q, { includeMetadataChanges: true }, (s) => {
    const lista = [];
    s.forEach((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      lista.push({ ...x, id: d.id, _ms: x.actualizado?.toMillis?.() ?? 0 });
    });
    fn(lista, { pendientes: s.metadata.hasPendingWrites, desdeCache: s.metadata.fromCache });
  }, (e) => { sinError(e); alFallar?.(e); });
}

/** Crea o reemplaza un registro. No se espera: sin señal queda en cola. */
export function guardarRegistro(id, datos) {
  return setDoc(doc(db, "registros", id), { ...datos, actualizado: serverTimestamp(), origen: "v2" }).catch(sinError);
}

export function borrarRegistro(id) {
  return deleteDoc(doc(db, "registros", id)).catch(sinError);
}

// ---------- Grupos (H5.1): grupos/{grupoId} ----------
// Una persona está en un solo grupo (usuarios/{uid}.grupoId). Las reglas solo
// dejan agregarse o quitarse a uno mismo de `miembros`. Las escrituras no se
// esperan: sin señal quedan en cola y Firestore las sube en el mismo orden.

const datosGrupo = (s) => {
  const d = s.data();
  return {
    id: s.id,
    nombre: typeof d.nombre === "string" ? d.nombre : "",
    creadoPor: d.creadoPor || null,
    miembros: Array.isArray(d.miembros) ? d.miembros.filter((x) => typeof x === "string") : []
  };
};

/** Llama a fn(grupo | null, {pendientes, desdeCache}). null = no existe. */
export function escucharGrupo(grupoId, fn, alFallar) {
  return onSnapshot(doc(db, "grupos", grupoId), { includeMetadataChanges: true }, (s) => {
    fn(s.exists() ? datosGrupo(s) : null, { pendientes: s.metadata.hasPendingWrites, desdeCache: s.metadata.fromCache });
  }, (e) => { sinError(e); alFallar?.(e); });
}

/** Lee un grupo (servidor; sin señal, la caché). null = no existe. Falla si no hay señal ni caché. */
export async function leerGrupo(grupoId) {
  const s = await getDoc(doc(db, "grupos", grupoId));
  return s.exists() ? datosGrupo(s) : null;
}

// Orden de las escrituras (lo exigen las reglas: un grupoId en el perfil o en
// un registro solo vale si la persona YA es miembro en el servidor):
//  - crear / unirse: primero grupos/{id}.miembros y se ESPERA la confirmación
//    del servidor; después el perfil y los registros (ver rutina.js).
//  - salir: primero los registros y el perfil a null; al final, quitarse de miembros.

/**
 * Crea un grupo con uno mismo como único miembro y espera a que el servidor
 * lo confirme. Devuelve su id (aleatorio). Sin señal no termina: la vista
 * pide señal antes de llamar.
 */
export async function crearGrupo(uid, nombre) {
  const ref = doc(collection(db, "grupos"));
  await setDoc(ref, { nombre, creadoPor: uid, miembros: [uid], creado: serverTimestamp() });
  return ref.id;
}

/** Se agrega a miembros y espera la confirmación del servidor. */
export async function entrarAGrupo(uid, grupoId) {
  await updateDoc(doc(db, "grupos", grupoId), { miembros: arrayUnion(uid) });
}

/** Se quita de miembros (no se espera: sin señal queda en cola). */
export function quitarmeDeGrupo(uid, grupoId) {
  updateDoc(doc(db, "grupos", grupoId), { miembros: arrayRemove(uid) }).catch(sinError);
}

/** grupoId del perfil propio (null = sin grupo). No se espera. */
export function ponerGrupoEnPerfil(uid, grupoId) {
  setDoc(doc(db, "usuarios", uid), { grupoId }, { merge: true }).catch(sinError);
}

/** Cambia el nombre del grupo (cualquier miembro). */
export function renombrarGrupo(grupoId, nombre) {
  return updateDoc(doc(db, "grupos", grupoId), { nombre }).catch(sinError);
}

/** Pone `grupoId` (o null) en los registros propios indicados, en lotes de hasta 400 escrituras. */
export function ponerGrupoEnRegistros(ids, grupoId) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => lote.update(doc(db, "registros", id), { grupoId }));
    lote.commit().catch(sinError);
  }
}

/** Perfiles de las personas del grupo (where grupoId == …). fn(Map uid → {nombre, nombreVisible, foto, rutinaId}). */
export function escucharPerfilesGrupo(grupoId, fn, alFallar) {
  const q = query(collection(db, "usuarios"), where("grupoId", "==", grupoId));
  return onSnapshot(q, (s) => {
    const m = new Map();
    // Solo se toman el nombre, la foto, (H8.1) su rutina, para sus días previstos, y
    // (H16) su historial de rutinas, para sus insignias de bloque completo.
    s.forEach((d) => {
      const x = d.data();
      m.set(d.id, {
        nombre: x.nombre || "", nombreVisible: x.nombreVisible || "", foto: x.foto || "",
        rutinaId: typeof x.rutinaId === "string" ? x.rutinaId : null, historialRutinas: limpiarHistorial(x.historialRutinas)
      });
    });
    fn(m);
  }, (e) => { sinError(e); alFallar?.(e); });
}

/** Registros del grupo (where grupoId == …). fn(Array de registros). */
export function escucharRegistrosGrupo(grupoId, fn, alFallar) {
  const q = query(collection(db, "registros"), where("grupoId", "==", grupoId));
  return onSnapshot(q, (s) => {
    const lista = [];
    s.forEach((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      lista.push({ ...x, id: d.id, _ms: x.actualizado?.toMillis?.() ?? 0 });
    });
    fn(lista);
  }, (e) => { sinError(e); alFallar?.(e); });
}

// ---------- Migración de la v1.2 (H6) ----------
// Necesita señal: se lee del SERVIDOR lo que ya hay (para no duplicar ni
// pisar lo anotado en la v2) y se espera la confirmación de cada lote.

/**
 * Lo que ya hay en la v2: registros propios (id → {origen, v1Actualizado})
 * y la elección habitual de la rutina (sin soloHoy ni superseries). Falla sin señal.
 */
export async function leerParaMigrar(uid, rutinaId) {
  const [rs, el] = await Promise.all([
    getDocsFromServer(query(collection(db, "registros"), where("uid", "==", uid))),
    getDocFromServer(doc(db, "usuarios", uid, "elecciones", rutinaId))
  ]);
  const existentes = new Map();
  rs.forEach((d) => { const x = d.data(); existentes.set(d.id, { origen: x.origen || null, v1Actualizado: x.v1Actualizado || 0 }); });
  const { soloHoy, superseries, ...elecciones } = el.exists() ? el.data() : {};
  return { existentes, elecciones };
}

/** Lee un documento de rutina (primero la caché; con `servidor`, del servidor). null si no existe. */
export async function leerRutina(rutinaId, op) {
  const s = await leerDoc(doc(db, "rutinas", rutinaId), op);
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

/**
 * Escribe la migración y espera al servidor:
 *  1. registros, en lotes de hasta 400 (alAvanzar(hechos, total) tras cada uno);
 *  2. elecciones (solo bloques sin elección) y esos ejercicios a favoritos;
 *  3. usuarios/{uid}.migracionV1 = {fecha, origen, registros, elecciones}.
 * Si un lote falla, lanza el error con `e.hechos` = registros ya guardados.
 */
export async function escribirMigracion(uid, { rutinaId, registros, elecciones, origen }, alAvanzar) {
  const lista = [...registros];
  let hechos = 0;
  for (let i = 0; i < lista.length; i += 400) {
    const lote = writeBatch(db);
    lista.slice(i, i + 400).forEach(([id, datos]) => lote.set(doc(db, "registros", id), { ...datos, actualizado: serverTimestamp() }));
    try {
      await lote.commit();
    } catch (e) {
      e.hechos = hechos;
      throw e;
    }
    hechos = Math.min(lista.length, i + 400);
    alAvanzar?.(hechos, lista.length);
  }
  const ids = Object.values(elecciones);
  if (ids.length) {
    await setDoc(doc(db, "usuarios", uid, "elecciones", rutinaId), elecciones, { merge: true });
  }
  await setDoc(doc(db, "usuarios", uid), {
    ...(ids.length ? { favoritos: arrayUnion(...new Set(ids)) } : {}),
    migracionV1: { fecha: serverTimestamp(), origen, registros: lista.length, elecciones: ids.length }
  }, { merge: true });
}

// ---------- Seguimiento y perfil (H9) ----------
// Todo lo privado va en subcolecciones del perfil (usuarios/{uid}/…), que solo
// lee su dueño; usuarios/{uid} lo leen también los miembros del grupo.

/**
 * Perfil privado: usuarios/{uid}/privado/perfil (solo el dueño lo lee).
 * fn({anioNacimiento, sexo, estaturaCm, molestias: Set, compartirCuerpo, compartirFuerza, existe, confirmado}).
 */
export function escucharPrivado(uid, fn, alFallar) {
  return onSnapshot(doc(db, "usuarios", uid, "privado", "perfil"), { includeMetadataChanges: true }, (s) => {
    const d = s.exists() ? s.data() : {};
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    fn({
      anioNacimiento: num(d.anioNacimiento),
      sexo: ["hombre", "mujer", "nd"].includes(d.sexo) ? d.sexo : null,
      estaturaCm: num(d.estaturaCm),
      molestias: new Set(Array.isArray(d.molestias) ? d.molestias.filter((x) => typeof x === "string") : []),
      compartirCuerpo: d.compartirCuerpo === true,
      compartirFuerza: d.compartirFuerza === true, // H11
      existe: s.exists(),
      // Vino del servidor sin escrituras pendientes (solo entonces se alinean las medidas).
      confirmado: !s.metadata.fromCache && !s.metadata.hasPendingWrites
    });
  }, (e) => { sinError(e); alFallar?.(e); });
}

/** Guarda campos del perfil privado (merge). Un valor null borra el campo. No se espera. */
export function guardarPrivado(uid, campos) {
  const datos = { actualizado: serverTimestamp() };
  for (const [k, v] of Object.entries(campos)) datos[k] = v === null ? deleteField() : v;
  return setDoc(doc(db, "usuarios", uid, "privado", "perfil"), datos, { merge: true }).catch(sinError);
}

const cargaValida = (c) => (c === "placas" || c === "discos" ? c : null);

/**
 * Peso de barra y máquina: usuarios/{uid}/equipo/{ejercicioId}.
 * fn(Map ejercicioId → {pesoBaseKg, aplicarAAnteriores, carga}). H12.1: `carga`
 * = "placas" | "discos" | null (cómo se carga SU máquina; null = el de la librería).
 */
export function escucharEquipo(uid, fn, alFallar) {
  return onSnapshot(collection(db, "usuarios", uid, "equipo"), (s) => {
    const m = new Map();
    s.forEach((d) => {
      const x = d.data();
      m.set(d.id, {
        pesoBaseKg: typeof x.pesoBaseKg === "number" ? x.pesoBaseKg : null,
        aplicarAAnteriores: typeof x.aplicarAAnteriores === "boolean" ? x.aplicarAAnteriores : null,
        carga: cargaValida(x.carga)
      });
    });
    fn(m);
  }, (e) => { sinError(e); alFallar?.(e); });
}

/** Guarda el peso base (y, H12.1, cómo se carga la máquina). No se espera: sin señal queda en cola. */
export function guardarEquipo(uid, ejercicioId, { pesoBaseKg, aplicarAAnteriores, carga = null }) {
  const datos = { pesoBaseKg, aplicarAAnteriores, actualizado: serverTimestamp() };
  if (cargaValida(carga)) datos.carga = carga;
  return setDoc(doc(db, "usuarios", uid, "equipo", ejercicioId), datos).catch(sinError);
}

/**
 * Lo que anotó otra persona del grupo para un ejercicio (caché primero):
 * {carga, kg} (kg = peso base o null). null si no hay documento.
 */
export async function leerEquipoDe(uid, ejercicioId) {
  try {
    const s = await leerDoc(doc(db, "usuarios", uid, "equipo", ejercicioId));
    const x = s.exists() ? s.data() : null;
    if (!x) return null;
    return { carga: cargaValida(x.carga), kg: typeof x.pesoBaseKg === "number" ? x.pesoBaseKg : null };
  } catch {
    return null; // sin permiso, sin señal o sin caché
  }
}

/** Notas por ejercicio: usuarios/{uid}/notas/{ejercicioId}. fn(Map ejercicioId → texto). */
export function escucharNotas(uid, fn, alFallar) {
  return onSnapshot(collection(db, "usuarios", uid, "notas"), (s) => {
    const m = new Map();
    s.forEach((d) => { const t = d.data().texto; if (typeof t === "string" && t) m.set(d.id, t); });
    fn(m);
  }, (e) => { sinError(e); alFallar?.(e); });
}

/** Guarda la nota de un ejercicio (vacía = se borra). No se espera. */
export function guardarNota(uid, ejercicioId, texto) {
  const ref = doc(db, "usuarios", uid, "notas", ejercicioId);
  return (texto ? setDoc(ref, { texto, actualizado: serverTimestamp() }) : deleteDoc(ref)).catch(sinError);
}

// ---------- Medidas: medidas/{uid}_{fecha} ----------
// SOLO del dueño (las reglas no dejan leerlas a nadie más). Lo que ve el grupo
// va aparte, en cuerpoCompartido/{uid}: solo el cambio.

const datosMedida = (d) => {
  const x = d.data();
  return {
    id: d.id, uid: x.uid, fecha: x.fecha,
    pesoKg: typeof x.pesoKg === "number" ? x.pesoKg : null,
    cinturaCm: typeof x.cinturaCm === "number" ? x.cinturaCm : null
  };
};

/** Medidas propias (where uid == …). fn(Array). */
export function escucharMedidas(uid, fn, alFallar) {
  const q = query(collection(db, "medidas"), where("uid", "==", uid));
  return onSnapshot(q, (s) => { const l = []; s.forEach((d) => l.push(datosMedida(d))); fn(l); },
    (e) => { sinError(e); alFallar?.(e); });
}

/** Crea o reemplaza la medida de una fecha. No se espera: sin señal queda en cola. */
export function guardarMedida(uid, { fecha, pesoKg, cinturaCm }) {
  return setDoc(doc(db, "medidas", `${uid}_${fecha}`), { uid, fecha, pesoKg, cinturaCm, actualizado: serverTimestamp() }).catch(sinError);
}

export function borrarMedida(id) {
  return deleteDoc(doc(db, "medidas", id)).catch(sinError);
}

// ---------- Progreso corporal compartido: cuerpoCompartido/{uid} ----------
// {uid, grupoId, cambioPesoKg, cambioCinturaCm, semanas, desde, actualizado}.
// Lo escribe el teléfono del dueño (ver cuerpo.js → resumenCompartido) y lo
// leen los miembros de su grupo. Nunca lleva el peso ni la cintura exactos.

/** Publica el cambio (set completo). No se espera: sin señal queda en cola. */
export function guardarCuerpoCompartido(uid, { grupoId, cambioPesoKg, cambioCinturaCm, semanas, desde }) {
  return setDoc(doc(db, "cuerpoCompartido", uid),
    { uid, grupoId, cambioPesoKg, cambioCinturaCm, semanas, desde, actualizado: serverTimestamp() }).catch(sinError);
}

/** Deja de compartir: borra el documento. No se espera. */
export function borrarCuerpoCompartido(uid) {
  return deleteDoc(doc(db, "cuerpoCompartido", uid)).catch(sinError);
}

/** Cambios corporales que comparten los miembros del grupo (where grupoId == …). fn(Map uid → datos). */
export function escucharCuerpoGrupo(grupoId, fn, alFallar) {
  const q = query(collection(db, "cuerpoCompartido"), where("grupoId", "==", grupoId));
  return onSnapshot(q, (s) => {
    const m = new Map();
    s.forEach((d) => {
      const x = d.data();
      m.set(d.id, {
        grupoId: x.grupoId,
        cambioPesoKg: typeof x.cambioPesoKg === "number" ? x.cambioPesoKg : null,
        cambioCinturaCm: typeof x.cambioCinturaCm === "number" ? x.cambioCinturaCm : null,
        semanas: typeof x.semanas === "number" ? x.semanas : 1
      });
    });
    fn(m);
  }, (e) => { sinError(e); alFallar?.(e); });
}

// ---------- Puntos de fuerza compartidos: fuerzaCompartida/{uid} (H11) ----------
// {uid, grupoId, puntos: {grupoMuscular: entero 0–1000}, nivel, actualizado}.
// Los puntos dejan adivinar el peso corporal: solo existe si la persona activa
// "Compartir mis puntos de fuerza con el grupo". Lo calcula y escribe su teléfono.

/** Publica los puntos (set completo). No se espera: sin señal queda en cola. */
export function guardarFuerzaCompartida(uid, { grupoId, puntos, nivel }) {
  return setDoc(doc(db, "fuerzaCompartida", uid), { uid, grupoId, puntos, nivel, actualizado: serverTimestamp() }).catch(sinError);
}

/** Deja de compartir: borra el documento. No se espera. */
export function borrarFuerzaCompartida(uid) {
  return deleteDoc(doc(db, "fuerzaCompartida", uid)).catch(sinError);
}

/** Puntos que comparten los miembros del grupo (where grupoId == …). fn(Map uid → {grupoId, puntos, nivel}). */
export function escucharFuerzaGrupo(grupoId, fn, alFallar) {
  const q = query(collection(db, "fuerzaCompartida"), where("grupoId", "==", grupoId));
  return onSnapshot(q, (s) => {
    const m = new Map();
    s.forEach((d) => {
      const x = d.data();
      const puntos = {};
      if (x.puntos && typeof x.puntos === "object") {
        for (const [g, v] of Object.entries(x.puntos)) if (Number.isInteger(v) && v >= 0 && v <= 1000) puntos[g] = v;
      }
      m.set(d.id, { grupoId: x.grupoId, puntos, nivel: typeof x.nivel === "string" ? x.nivel : null });
    });
    fn(m);
  }, (e) => { sinError(e); alFallar?.(e); });
}

/**
 * H11.1: cambia el ejercicio de un registro (mismo documento, misma fecha y
 * series). Se quita el peso base guardado (vale "aplicar a los anteriores" del
 * ejercicio nuevo) y la marca "Es correcto" (era del ejercicio anterior).
 * No se espera: sin señal queda en cola.
 */
export function cambiarEjercicioRegistro(id, { ejercicioId, grupoId }) {
  return updateDoc(doc(db, "registros", id), {
    ejercicioId, grupoId: grupoId ?? null, origen: "v2", actualizado: serverTimestamp(),
    pesoBaseKg: deleteField(), confirmado: deleteField()
  }).catch(sinError);
}

/** H11.1: "Es correcto" en un registro que parecía un error (o lo quita con si = false). */
export function confirmarRegistro(id, grupoId, si = true) {
  return updateDoc(doc(db, "registros", id), { confirmado: si ? true : deleteField(), grupoId: grupoId ?? null }).catch(sinError);
}

/**
 * "Deshacer" de un borrado del historial: vuelve a escribir los registros tal
 * como estaban (con el grupo actual). No se espera.
 */
export function restaurarRegistros(lista, grupoId) {
  const lote = writeBatch(db);
  for (const r of lista) {
    const { id, _ms, ...datos } = r;
    lote.set(doc(db, "registros", id), { ...datos, grupoId, actualizado: datos.actualizado || serverTimestamp() });
  }
  return lote.commit().catch(sinError);
}
