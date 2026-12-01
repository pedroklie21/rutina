// Músculos listos (H11, F-45): recuperación ESTIMADA de cada grupo muscular a
// partir de las sesiones de los últimos 7 días. Es una guía: nunca bloquea ni
// cambia la rutina. Solo lógica: sin pantalla y sin Firebase (se puede probar
// con Node: tests/recuperacion.test.mjs).
//
// Carga de una sesión en un grupo = series válidas de ejercicios con ese grupo
// como principal (× 1) + las de ejercicios que lo tienen como secundario (× 0,5).
// Tiempo necesario = recuperacionHoras del grupo × 0,5 (carga < 3), × 1 (3–8)
// o × 1,25 (> 8). Recuperación % = horas transcurridas ÷ tiempo necesario
// (máximo 100 %); la del grupo es la PEOR de sus sesiones de los últimos 7 días.
import { seriesValidas, tipoDe } from "./registro.js";
import { semanaDe } from "./progreso.js";
import { grupoDeEjercicio, seriesPorGrupo } from "./fuerza-grupos.js";

export const RECUP_DEF = 48;     // horas si el grupo no trae recuperacionHoras
const DIAS = 7;
const HORA_DEF = 18;             // si no se sabe la hora de la sesión: las 18:00 de esa fecha

export const ESTADOS = ["recuperando", "casi", "listo"]; // de peor a mejor
export const NOMBRE_ESTADO = { listo: "Listo", casi: "Casi listo", recuperando: "Recuperando" };

/** Horas de recuperación del grupo (12–168; si falta o no es válido, 48). */
export function recuperacionDe(g) {
  const h = Number(g?.recuperacionHoras);
  return Number.isFinite(h) && h >= 12 && h <= 168 ? h : RECUP_DEF;
}

/** Factor según la carga de la sesión. */
export const factorCarga = (c) => (c < 3 ? 0.5 : c > 8 ? 1.25 : 1);

/** Horas necesarias después de una sesión con esa carga. */
export const horasNecesarias = (recup, carga) => recup * factorCarga(carga);

/** "listo" (≥ 90 %), "casi" (60–89 %) o "recuperando" (< 60 %). */
export const estadoDe = (pct) => (pct >= 90 ? "listo" : pct >= 60 ? "casi" : "recuperando");

const aFecha = (s) => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, m - 1, d); };
const textoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const restar = (fecha, n) => { const d = aFecha(fecha); d.setDate(d.getDate() - n); return textoDe(d); };

/** Las 18:00 (hora local) de una fecha, en ms. */
export function horaPorDefecto(fecha) {
  const d = aFecha(fecha);
  d.setHours(HORA_DEF, 0, 0, 0);
  return d.getTime();
}

/**
 * Carga de cada sesión de los últimos 7 días, por grupo muscular.
 * Hora de la sesión = la del último registro de ese día (`_ms`, de
 * `actualizado`) si cae en esa misma fecha; si no se conoce, las 18:00.
 * @returns {Map<string, {fecha, ms, grupos: Map<string, {directas, indirectas, carga}>}>}
 */
export function cargasPorSesion({ registros, ejercicios, musculos, hoy }) {
  const desde = restar(hoy, DIAS - 1);
  const out = new Map();
  for (const r of registros || []) {
    if (!r?.fecha || r.fecha < desde || r.fecha > hoy) continue;
    const ej = ejercicios?.get?.(r.ejercicioId);
    const n = seriesValidas(r.series, tipoDe(ej)).length;
    if (!n || !ej) continue;
    if (!out.has(r.fecha)) out.set(r.fecha, { fecha: r.fecha, ms: 0, grupos: new Map() });
    const s = out.get(r.fecha);
    if (r._ms > 0 && textoDe(new Date(r._ms)) === r.fecha && r._ms > s.ms) s.ms = r._ms;
    const suma = (g, k) => {
      if (!s.grupos.has(g)) s.grupos.set(g, { directas: 0, indirectas: 0, carga: 0 });
      const x = s.grupos.get(g);
      x[k] += n;
      x.carga = x.directas + 0.5 * x.indirectas;
    };
    const principal = grupoDeEjercicio(ej, musculos);
    if (principal) suma(principal, "directas");
    const sec = new Set();
    for (const m of Array.isArray(ej.musculosSecundarios) ? ej.musculosSecundarios : []) {
      const g = musculos?.get?.(m)?.grupo;
      if (g && g !== principal) sec.add(g);
    }
    for (const g of sec) suma(g, "indirectas");
  }
  for (const s of out.values()) if (!s.ms) s.ms = horaPorDefecto(s.fecha);
  return out;
}

/**
 * Estado de cada grupo de config/musculos (en su orden).
 * @param {object} op
 * @param {Iterable} op.registros  registros propios
 * @param {Map} op.ejercicios
 * @param {Map} op.musculos        id → {grupo}
 * @param {Array} op.grupos        config/musculos.grupos
 * @param {string} op.hoy          "AAAA-MM-DD"
 * @param {number} op.ahoraMs
 * @param {number} [op.factor]     (H11.1) cuánto vale una serie indirecta en "Esta semana"
 *   (config/musculos.volumen.indirectas; 0,5 por defecto), igual que en la vista Volumen
 * @returns {Array<{id, nombre, estado, pct, sesion: {fecha, directas, indirectas, carga, horas, necesarias}|null, semana, semanaDetalle}>}
 *   semana = series de la semana actual (lunes a domingo): directas + indirectas × factor;
 *   semanaDetalle = {total, directas, indirectas}
 */
export function musculosListos({ registros, ejercicios, musculos, grupos, hoy, ahoraMs, factor = 0.5 }) {
  const lista = [...(registros || [])];
  const sesiones = cargasPorSesion({ registros: lista, ejercicios, musculos, hoy });
  const { ini, fin } = semanaDe(hoy);
  const semana = seriesPorGrupo({ registros: lista, ejercicios, musculos, desde: ini, hasta: fin, factor });
  return (Array.isArray(grupos) ? grupos : []).filter((g) => g?.id).map((g) => {
    const recup = recuperacionDe(g);
    let peor = null;
    for (const s of sesiones.values()) {
      const x = s.grupos.get(g.id);
      if (!x || !(x.carga > 0)) continue;
      const horas = Math.max(0, (ahoraMs - s.ms) / 3600000);
      const necesarias = horasNecesarias(recup, x.carga);
      const pct = Math.min(100, (horas / necesarias) * 100);
      if (!peor || pct < peor.pct) peor = { pct, fecha: s.fecha, directas: x.directas, indirectas: x.indirectas, carga: x.carga, horas, necesarias };
    }
    const pct = peor ? peor.pct : 100;
    return {
      id: g.id, nombre: g.nombre || g.id, estado: estadoDe(pct), pct,
      sesion: peor ? { fecha: peor.fecha, directas: peor.directas, indirectas: peor.indirectas, carga: peor.carga, horas: peor.horas, necesarias: peor.necesarias } : null,
      semana: semana.get(g.id)?.total || 0,
      semanaDetalle: semana.get(g.id) || { total: 0, directas: 0, indirectas: 0 }
    };
  });
}
