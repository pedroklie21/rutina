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
  maquina_selector: "Máquina",
  maquina_discos: "Máquina de discos",
  polea: "Polea",
  smith: "Smith",
  peso_corporal: "Peso corporal",
  banda: "Banda",
  fitball: "Fitball",
  otro: "Otro"
};
export const etiquetaEquipo = (e) => ETIQUETA_EQUIPO[e] || "Otro";

// Búsquedas de técnica (igual que la v1.2).
export const yt = (q) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q + " técnica correcta");
export const img = (q) => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(q + " ejercicio");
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
