// Rutinas por persona y renovación (H8.1, F-34).
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// Cada persona sigue SU rutina (usuarios/{uid}.rutinaId). config/rutinas dice
// cuál es la recomendada; si es distinta de la propia y ya está disponible, la
// vista de día ofrece "Rutina nueva". usuarios/{uid}.historialRutinas guarda
// las rutinas usadas: [{rutinaId, desde: "AAAA-MM-DD" | null}].
import { fechaValida } from "./programa.js";

/** ¿La rutina ya se puede empezar? (sin `disponibleDesde`, o hoy ≥ esa fecha) */
export function disponible(rutina, hoy) {
  const d = rutina?.disponibleDesde;
  return !fechaValida(d) || hoy >= d;
}

/** "AAAA-MM-DD" + n días. */
export function sumarDias(fecha, n) {
  const [a, m, d] = String(fecha).split("-").map(Number);
  const x = new Date(a, m - 1, d + n);
  const p = (v) => String(v).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

/**
 * ¿Se muestra la tarjeta "Rutina nueva"? La recomendada debe ser distinta de
 * la propia, estar cargada, estar disponible hoy y no estar oculta con
 * "Ahora no" en este teléfono (`oculta` = {rutinaId, hasta}).
 */
export function rutinaNuevaPendiente({ recomendada, actualId, rutina, hoy, oculta = null }) {
  if (!recomendada || recomendada === actualId || !rutina || rutina.id !== recomendada) return false;
  if (!disponible(rutina, hoy)) return false;
  return !ocultaHoy(oculta, recomendada, hoy);
}

/** ¿"Ahora no" sigue vigente para esa rutina? */
export const ocultaHoy = (oculta, rutinaId, hoy) =>
  !!oculta && oculta.rutinaId === rutinaId && typeof oculta.hasta === "string" && hoy < oculta.hasta;

/** Valor que guarda "Ahora no": se oculta 3 días en este teléfono. */
export const ahoraNo = (rutinaId, hoy, dias = 3) => ({ rutinaId, hasta: sumarDias(hoy, dias) });

/** Lista limpia de {rutinaId, desde} (lo que venga de Firestore puede ser cualquier cosa). */
export function limpiarHistorial(v) {
  return (Array.isArray(v) ? v : [])
    .filter((x) => x && typeof x.rutinaId === "string" && x.rutinaId)
    .map((x) => ({ rutinaId: x.rutinaId, desde: fechaValida(x.desde) ? x.desde : null }));
}

/** Historial para quien todavía no lo tiene: la rutina actual con su fecha de inicio. */
export const historialInicial = (rutinaId, fechaInicio) => [{ rutinaId, desde: fechaValida(fechaInicio) ? fechaInicio : null }];

/** Agrega el cambio de rutina al final del historial (no borra nada). */
export const agregarAlHistorial = (historial, rutinaId, desde) => [...limpiarHistorial(historial), { rutinaId, desde }];

/**
 * Al cambiar la fecha de inicio, la entrada actual (la última, si es de esta
 * rutina) toma esa fecha. Si el historial está vacío o la última es de otra
 * rutina, se agrega la actual.
 */
export function ajustarDesdeActual(historial, rutinaId, fecha) {
  const h = limpiarHistorial(historial);
  const u = h[h.length - 1];
  if (u && u.rutinaId === rutinaId) return [...h.slice(0, -1), { rutinaId, desde: fecha }];
  return [...h, { rutinaId, desde: fecha }];
}

/**
 * Rutinas anteriores para "Volver a una rutina anterior": sin la actual y sin
 * repetir (la entrada más reciente de cada una), de la más nueva a la más vieja.
 */
export function anteriores(historial, actualId) {
  const vistas = new Set([actualId]);
  const lista = [];
  const h = limpiarHistorial(historial);
  for (let i = h.length - 1; i >= 0; i--) {
    if (vistas.has(h[i].rutinaId)) continue;
    vistas.add(h[i].rutinaId);
    lista.push(h[i]);
  }
  return lista;
}

/** ¿Terminó el bloque? (la semana del programa pasó las `semanas` de la rutina) */
export const finDeBloque = (n, semanas) => Number.isInteger(semanas) && semanas > 0 && Number.isFinite(n) && n > semanas;
