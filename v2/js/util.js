// Utilidades compartidas por las vistas de la v2 (sin Firebase).

/** Evita que un texto con símbolos rompa el HTML. */
export const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** "3 × 6–8" (o "3 × 10" si el rango es un solo número). */
export function formatoSeries(b) {
  const n = b.series ?? "?";
  const lo = b.repsMin, hi = b.repsMax;
  if (lo == null && hi == null) return `${n} series`;
  if (lo == null || hi == null || lo === hi) return `${n} × ${lo ?? hi}`;
  return `${n} × ${lo}–${hi}`;
}

// Color de "disco" según el equipo, como en la v1.2:
// m = azul (máquinas y poleas), d = amarillo (pesos libres de mano), a = verde (el resto).
const AZUL = new Set(["maquina_selector", "maquina_discos", "polea", "smith"]);
const AMARILLO = new Set(["mancuernas", "kettlebell"]);
export function discoDe(equipo) {
  return AZUL.has(equipo) ? "m" : AMARILLO.has(equipo) ? "d" : "a";
}

// Nombres en español de los valores del campo `equipo` (esquema, plan sección 5).
export const ETIQUETA_EQUIPO = {
  barra: "Barra",
  barra_z: "Barra Z",
  mancuernas: "Mancuernas",
  kettlebell: "Kettlebell",
  maquina_selector: "Máquina de placas",
  maquina_discos: "Máquina de discos",
  polea: "Polea",
  smith: "Smith",
  peso_corporal: "Peso corporal",
  banda: "Banda",
  fitball: "Fitball",
  otro: "Otro"
};
export const etiquetaEquipo = (e) => ETIQUETA_EQUIPO[e] || "Otro";

// Casillas de "Equipo de mi gimnasio" (Ajustes, F-22), con nombres más claros.
// El peso corporal no está: siempre está disponible.
export const EQUIPO_AJUSTES = [
  { id: "maquina_selector", txt: "Máquina de placas" },
  { id: "maquina_discos", txt: "Máquina de discos" },
  { id: "polea", txt: "Polea" },
  { id: "smith", txt: "Smith" },
  { id: "barra", txt: "Barra" },
  { id: "barra_z", txt: "Barra Z" },
  { id: "mancuernas", txt: "Mancuernas" },
  { id: "kettlebell", txt: "Kettlebell" },
  { id: "banda", txt: "Banda" },
  { id: "fitball", txt: "Fitball" },
  { id: "otro", txt: "Otro" }
];

/**
 * ¿El ejercicio se puede hacer con el equipo del gimnasio? `noDisponible` =
 * Set de valores de `equipo`. Un valor desconocido cuenta como "otro".
 */
export function equipoDisponible(e, noDisponible) {
  if (!e || e.equipo === "peso_corporal" || !noDisponible?.size) return true;
  return !noDisponible.has(ETIQUETA_EQUIPO[e.equipo] ? e.equipo : "otro");
}

/**
 * Búsquedas de técnica (botones Video e Imágenes). H12.1: si el ejercicio trae
 * `busqueda` (texto en inglés que encuentra la máquina correcta), Imágenes la
 * usa tal cual y Video le suma " technique"; si no, el nombre, como en la v1.2.
 * @returns {{video: string, imagenes: string}}
 */
export function enlacesTecnica(e) {
  const b = typeof e?.busqueda === "string" ? e.busqueda.trim() : "";
  const n = String(e?.nombre ?? "");
  return {
    video: "https://www.youtube.com/results?search_query=" + encodeURIComponent(b ? `${b} technique` : `${n} técnica correcta`),
    imagenes: "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(b || `${n} ejercicio`)
  };
}
export const ICON_PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 2l7 4-7 4z" fill="currentColor"/></svg>';
export const ICON_IMG = '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="1" y="2" width="10" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.5 9l2.5-3 2 2 1.2-1.3L10 9z" fill="currentColor"/></svg>';

/** Fecha local "AAAA-MM-DD". */
export function hoyStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** localStorage sin errores (modo privado, almacenamiento bloqueado…). Solo claves "gymbrosio-*". */
export const almacen = {
  leer(k, def = null) {
    try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch { return def; }
  },
  guardar(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento: no pasa nada */ }
  }
};

// Filtro de molestias (H9, F-23): claves de `cargaArticular` de la librería
// (plan, sección 5) y cómo se llaman en la pantalla.
export const ARTICULACIONES = [
  { id: "hombro", txt: "Hombro" },
  { id: "codo", txt: "Codo" },
  { id: "muneca", txt: "Muñeca" },
  { id: "lumbar", txt: "Espalda baja" },
  { id: "cadera", txt: "Cadera" },
  { id: "rodilla", txt: "Rodilla" }
];
export const nombreArticulacion = (id) => ARTICULACIONES.find((a) => a.id === id)?.txt || id;

/** Articulaciones del ejercicio que están en el filtro de molestias (lista de claves). */
export function cargasMolestas(e, molestias) {
  if (!e || !molestias?.size || !Array.isArray(e.cargaArticular)) return [];
  return e.cargaArticular.filter((c) => molestias.has(c));
}

/**
 * Equipo que se anota por unidad ("kg c/u"): mancuernas y kettlebell (H9).
 * H10: no los ejercicios con UNA sola mancuerna (`unaMancuerna: true`, p. ej.
 * sentadilla goblet): ahí se anota el peso que se mueve y la casilla dice "kg".
 */
export const porUnidad = (e) => (e?.equipo === "mancuernas" || e?.equipo === "kettlebell") && e?.unaMancuerna !== true;

/** "kg c/u" o "kg" según cómo se anota el peso del ejercicio (H10). */
export const unidadKg = (e) => (porUnidad(e) ? "kg c/u" : "kg");
