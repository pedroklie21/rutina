// Programa (H8): semana, fase, esfuerzo (RPE), descarga, calentamiento y descanso.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
// Los datos salen de config/programa (semilla en v2/data/programa.json).
import { redondear, seriesValidas } from "./registro.js";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const fechaValida = (s) => typeof s === "string" && FECHA.test(s) && !Number.isNaN(aFecha(s).getTime());

const aFecha = (s) => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, m - 1, d); };
const aTexto = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Lunes de la semana de `fecha` ("AAAA-MM-DD"). */
export function lunesDe(fecha) {
  const d = aFecha(fecha);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return aTexto(d);
}

/** Días entre dos fechas "AAAA-MM-DD" (sin problemas con el cambio de hora). */
const dias = (a, b) => Math.round((Date.UTC(...partes(b)) - Date.UTC(...partes(a))) / 86400000);
const partes = (s) => { const [y, m, d] = String(s).split("-").map(Number); return [y, m - 1, d]; };

/**
 * Semana del programa para la fecha de la sesión: semanas completas desde el
 * lunes de la semana de `fechaInicio`, + 1. 0 o menos = antes del inicio.
 * null si alguna fecha no es válida.
 */
export function semanaDelPrograma(fechaInicio, fechaSesion) {
  if (!fechaValida(fechaInicio) || !fechaValida(fechaSesion)) return null;
  return Math.floor(dias(lunesDe(fechaInicio), lunesDe(fechaSesion)) / 7) + 1;
}

const fasesDe = (programa) => (Array.isArray(programa?.fases) ? programa.fases.filter((f) => f && f.id) : []);

/** Fase de la semana N (o null). Desde ciclo.desdeSemana se repite el ciclo. */
export function faseDe(programa, n) {
  if (!programa || !Number.isFinite(n) || n < 1) return null;
  const fases = fasesDe(programa);
  const c = programa.ciclo;
  const lista = Array.isArray(c?.fasesPorSemanaDelCiclo) ? c.fasesPorSemanaDelCiclo : [];
  if (c && Number.isFinite(c.desdeSemana) && n >= c.desdeSemana && lista.length) {
    const largo = Number.isFinite(c.longitud) && c.longitud > 0 ? c.longitud : lista.length;
    const id = lista[(n - c.desdeSemana) % largo];
    return fases.find((f) => f.id === id) || null;
  }
  return fases.find((f) => Array.isArray(f.semanas) && n >= f.semanas[0] && n <= (f.semanas[1] ?? f.semanas[0])) || null;
}

/** Semana y fase de una sesión: {n, fase} (fase null antes del inicio o sin programa). */
export function faseDeSesion(programa, fechaInicio, fechaSesion) {
  const n = semanaDelPrograma(fechaInicio, fechaSesion);
  return { n, fase: n != null ? faseDe(programa, n) : null };
}

/** ¿Es una fase de descarga? (menos series: 0 < factorSeries < 1) */
export const esDescarga = (fase) => !!fase && Number(fase.factorSeries) > 0 && Number(fase.factorSeries) < 1;

/** Ids de las fases de descarga del programa. */
export const idsDescarga = (programa) => new Set(fasesDe(programa).filter(esDescarga).map((f) => f.id));

/** Casillas del bloque en la fase: ceil(series × factorSeries), mínimo 1. */
export function casillasObjetivo(b, fase) {
  const n = Math.max(1, Number(b?.series) || 1);
  return esDescarga(fase) ? Math.max(1, Math.ceil(n * Number(fase.factorSeries))) : n;
}

/** RPE objetivo como texto: {series, ultima} ("7–8", "8–9"); null sin fase. */
export function rpeDe(fase) {
  if (!fase || fase.rpeSeries == null) return null;
  const series = String(fase.rpeSeries);
  const ultima = fase.rpeUltimaSerie == null ? series : String(fase.rpeUltimaSerie);
  return { series, ultima };
}

/**
 * Descanso del bloque en segundos: el número MENOR del rango.
 * "2–3 min" → 120, "1,5–2 min" → 90, "1 min" → 60, "90 s" → 90. null si no se entiende.
 */
export function segundosDescanso(texto) {
  const t = String(texto ?? "").toLowerCase();
  const m = t.match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!(n > 0)) return null;
  const seg = /\bs(eg)?\b|segundo/.test(t) && !/min/.test(t);
  return Math.round(seg ? n : n * 60);
}

/** Kg de trabajo de una sesión: la serie más pesada (0 si no hay). */
export function kgTrabajo(series) {
  return Math.max(0, ...seriesValidas(series, "peso").map((s) => s.kg || 0));
}

/**
 * Series de aproximación: [{porcentaje, reps, nota, kg}] con kg redondeado a
 * `inc` (null sin historial o si el redondeo da 0: entonces solo el %).
 */
export function aproximacion(pasos, kg, inc) {
  return (Array.isArray(pasos) ? pasos : []).filter((p) => p && Number.isFinite(Number(p.porcentaje))).map((p) => {
    const v = kg > 0 ? redondear((kg * Number(p.porcentaje)) / 100, inc) : 0;
    return { porcentaje: Number(p.porcentaje), reps: p.reps ?? null, nota: p.nota || "", kg: v > 0 ? v : null };
  });
}

/** Fecha propuesta para el inicio: la del primer registro con series, si no hoy. */
export function fechaPropuesta(registros, hoy, tipoDeRegistro = () => "peso") {
  let min = null;
  for (const r of registros) {
    if (!fechaValida(r?.fecha) || r.fecha > hoy) continue;
    if (!seriesValidas(r.series, tipoDeRegistro(r)).length) continue;
    if (!min || r.fecha < min) min = r.fecha;
  }
  return min || hoy;
}
