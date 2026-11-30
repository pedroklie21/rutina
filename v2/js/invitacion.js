// Invitación a un grupo (H5.1): link .../v2/?grupo={grupoId}.
// Si se abre sin sesión, la invitación queda guardada en el teléfono
// (clave gymbrosio-invitacion) y se aplica después de entrar con Google.
import { almacen } from "./util.js";

const CLAVE = "gymbrosio-invitacion";
// Los ids de Firestore que crea la app son 20 letras y números.
const VALIDO = /^[A-Za-z0-9]{1,40}$/;

let enMemoria = null; // por si el teléfono no deja guardar en localStorage

/**
 * Lee ?grupo= de la dirección. Devuelve el id, "" si viene pero no es
 * válido, o null si no hay.
 */
export function leerDeURL() {
  const v = new URL(location.href).searchParams.get("grupo");
  if (v === null) return null;
  const id = v.trim();
  return VALIDO.test(id) ? id : "";
}

/** Quita ?grupo= de la dirección (sin recargar y sin tocar el resto). */
export function quitarDeURL() {
  const u = new URL(location.href);
  if (!u.searchParams.has("grupo")) return;
  u.searchParams.delete("grupo");
  history.replaceState(history.state, "", u.pathname + u.search + u.hash);
}

export function guardar(grupoId) {
  enMemoria = { grupoId, guardada: new Date().toISOString() };
  almacen.guardar(CLAVE, enMemoria);
}

/** id del grupo de la invitación pendiente, o null. */
export function pendiente() {
  const g = almacen.leer(CLAVE) || enMemoria;
  return g && typeof g.grupoId === "string" && VALIDO.test(g.grupoId) ? g.grupoId : null;
}

export function borrar() {
  enMemoria = null;
  try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}

/** Link de invitación para compartir (misma carpeta que la app). */
export function linkDe(grupoId) {
  const u = new URL("./", location.href);
  u.search = "?grupo=" + encodeURIComponent(grupoId);
  u.hash = "";
  return u.href;
}
