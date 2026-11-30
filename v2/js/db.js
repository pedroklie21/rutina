// Acceso a Firestore para la app: perfil, contenido (rutina, librería,
// músculos) y elecciones de cada persona.
// Misma versión FIJA del SDK que firebase.js y auth.js.
import {
  doc, collection, getDoc, getDocs, getDocFromCache, getDocsFromCache,
  getDocFromServer, getDocsFromServer, setDoc, deleteDoc, onSnapshot, serverTimestamp, deleteField,
  query, where, arrayUnion, arrayRemove
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { almacen } from "./util.js";

// Rutina que se asigna a quien entra por primera vez.
export const RUTINA_POR_DEFECTO = "rutina-5-dias";

const sinError = (e) => console.warn("Firestore:", e?.code || e);

// ---------- Perfil: usuarios/{uid} ----------

/**
 * Crea o actualiza usuarios/{uid} sin borrar campos que ya existan.
 * Devuelve { rutinaId, grupoId } de la persona.
 */
export async function guardarPerfil(usuario) {
  const ref = doc(db, "usuarios", usuario.uid);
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
    return { rutinaId: RUTINA_POR_DEFECTO, grupoId: null };
  }

  const actual = snap.exists() ? snap.data() : {};
  const cambios = {};
  for (const k of Object.keys(base)) if (actual[k] !== base[k]) cambios[k] = base[k];
  if (!actual.rutinaId) cambios.rutinaId = RUTINA_POR_DEFECTO;
  if (!actual.creado) cambios.creado = serverTimestamp();
  // Las escrituras no se esperan: sin señal quedan en cola y se suben solas.
  if (Object.keys(cambios).length) setDoc(ref, cambios, { merge: true }).catch(sinError);
  return { rutinaId: actual.rutinaId || RUTINA_POR_DEFECTO, grupoId: actual.grupoId || null };
}

// ---------- Favoritos: campo favoritos de usuarios/{uid} ----------
// Lista de ejercicioId. Se escribe con arrayUnion/arrayRemove (sin pisar el
// resto del perfil) y se escucha para verlo igual en todos los teléfonos.

/** Llama a fn(Set de ejercicioId) al inicio y cada vez que cambian. */
export function escucharFavoritos(uid, fn, alFallar) {
  return onSnapshot(
    doc(db, "usuarios", uid),
    (s) => {
      const lista = s.exists() ? s.data().favoritos : null;
      fn(new Set(Array.isArray(lista) ? lista : []));
    },
    (e) => { sinError(e); alFallar?.(e); }
  );
}

/** Marca (si = true) o desmarca un ejercicio como favorito. No se espera: sin señal queda en cola. */
export function marcarFavorito(uid, ejercicioId, si) {
  const ref = doc(db, "usuarios", uid);
  return setDoc(ref, { favoritos: si ? arrayUnion(ejercicioId) : arrayRemove(ejercicioId) }, { merge: true }).catch(sinError);
}

// ---------- Contenido: rutina, librería y músculos ----------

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
  const [r, ej, mu] = await Promise.all([
    leerDoc(doc(db, "rutinas", rutinaId), op),
    leerColeccion(collection(db, "ejercicios"), op),
    leerDoc(doc(db, "config", "musculos"), op).catch((e) => {
      if (e?.code === "permission-denied") throw e;
      return null; // sin mapa muscular la vista sigue funcionando
    })
  ]);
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
    desdeCache: !!(r.metadata?.fromCache || ej.metadata?.fromCache)
  };
}

const CLAVE_SEMILLA = "gymbrosio-semilla";
const sello = (s) => (s && s.exists() ? s.data()?.cargadoEn?.toMillis?.() ?? null : null);

/**
 * Lee la rutina, la librería y los músculos. Usa la caché del teléfono si
 * ya los tiene (abre rápido y sin señal). En segundo plano revisa
 * config/semilla: si el admin cargó datos nuevos, los vuelve a leer del
 * servidor y llama a `alActualizar(contenido)`.
 */
export async function cargarContenido(rutinaId, alActualizar) {
  const contenido = await leerTodo(rutinaId);
  getDocFromServer(doc(db, "config", "semilla"))
    .then(async (s) => {
      const nuevo = sello(s);
      const guardado = almacen.leer(CLAVE_SEMILLA);
      if (!contenido.desdeCache || nuevo === guardado) { almacen.guardar(CLAVE_SEMILLA, nuevo); return; }
      const fresco = await leerTodo(rutinaId, { servidor: true });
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

/**
 * Llama a fn({mapa, soloHoy}) al inicio y cada vez que cambian (también desde
 * otro teléfono). `soloHoy` nunca aparece dentro de `mapa`.
 */
export function escucharElecciones(uid, rutinaId, fn, alFallar) {
  return onSnapshot(
    doc(db, "usuarios", uid, "elecciones", rutinaId),
    (s) => {
      const { soloHoy = null, ...mapa } = s.exists() ? s.data() : {};
      fn({ mapa, soloHoy });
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
