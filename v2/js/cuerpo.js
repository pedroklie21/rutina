// Peso corporal y cintura (H9, F-05).
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// La guía pide comparar PROMEDIOS semanales del peso, no días sueltos.
// Las medidas son SOLO de la persona. Si comparte su progreso corporal, el
// teléfono calcula el cambio (resumenCompartido) y publica solo eso en
// cuerpoCompartido/{uid}: el grupo nunca puede leer el peso ni la cintura.
import { semanaDe } from "./progreso.js";

export const LIMITES = { pesoKg: [20, 400], cinturaCm: [30, 250] };

/** "78,4" → 78.4 (un decimal). Vacío → null. Fuera de rango o inválido → NaN. */
export function leerMedida(texto, campo) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  const [lo, hi] = LIMITES[campo];
  if (!Number.isFinite(n) || n < lo || n > hi) return NaN;
  return Math.round(n * 10) / 10;
}

/** 78.4 → "78,4" */
export const f1 = (n) => String(Math.round(n * 10) / 10).replace(".", ",");

const aDia = (s) => { const [a, m, d] = String(s).split("-").map(Number); return Date.UTC(a, m - 1, d) / 86400000; };

/** Medidas ordenadas por fecha (las válidas). */
const ordenadas = (medidas) => [...medidas].filter((m) => m && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha)).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

/** Promedio del peso por semana (lunes a domingo): [{ini, prom, n}], de la más vieja a la más nueva. */
export function pesoSemanal(medidas) {
  const m = new Map();
  for (const x of ordenadas(medidas)) {
    if (typeof x.pesoKg !== "number") continue;
    const { ini } = semanaDe(x.fecha);
    const s = m.get(ini) || { ini, suma: 0, n: 0 };
    s.suma += x.pesoKg; s.n++;
    m.set(ini, s);
  }
  return [...m.values()].map((s) => ({ ini: s.ini, prom: Math.round((s.suma / s.n) * 10) / 10, n: s.n }));
}

/** Medidas de cintura: [{fecha, cm}], de la más vieja a la más nueva. */
export function cinturas(medidas) {
  return ordenadas(medidas).filter((x) => typeof x.cinturaCm === "number").map((x) => ({ fecha: x.fecha, cm: x.cinturaCm }));
}

/**
 * Recta de tendencia (mínimos cuadrados) de puntos [{x, y}].
 * Devuelve {a, b} con y = a + b·x, o null con menos de 2 puntos distintos.
 */
export function tendenciaLineal(puntos) {
  const n = puntos.length;
  if (n < 2) return null;
  const mx = puntos.reduce((s, p) => s + p.x, 0) / n, my = puntos.reduce((s, p) => s + p.y, 0) / n;
  let num = 0, den = 0;
  for (const p of puntos) { num += (p.x - mx) * (p.y - my); den += (p.x - mx) ** 2; }
  if (!den) return null;
  const b = num / den;
  return { a: my - b * mx, b };
}

/** Puntos para las gráficas (x = días). */
export const puntosPeso = (semanas) => semanas.map((s) => ({ x: aDia(s.ini), y: s.prom, fecha: s.ini }));
export const puntosCintura = (lista) => lista.map((c) => ({ x: aDia(c.fecha), y: c.cm, fecha: c.fecha }));

/**
 * Resumen para la sección Cuerpo.
 * @returns {{semanas, cintura, esta, anterior, cambioSemana, ultimaCintura, cambioCintura}}
 */
export function resumenCuerpo(medidas, hoy) {
  const semanas = pesoSemanal(medidas);
  const cint = cinturas(medidas);
  const { ini } = semanaDe(hoy);
  const esta = semanas.find((s) => s.ini === ini) || null;
  const previas = semanas.filter((s) => s.ini < ini);
  const anterior = previas[previas.length - 1] || null;
  const ultimaCintura = cint[cint.length - 1] || null;
  const previaCintura = cint[cint.length - 2] || null;
  return {
    semanas, cintura: cint, esta, anterior,
    cambioSemana: esta && anterior ? Math.round((esta.prom - anterior.prom) * 10) / 10 : null,
    ultimaCintura,
    cambioCintura: ultimaCintura && previaCintura ? Math.round((ultimaCintura.cm - previaCintura.cm) * 10) / 10 : null
  };
}

/** "−1,2 kg", "+0,4 kg", "0 kg". */
export function conSigno(d, unidad) {
  if (!d) return `0 ${unidad}`;
  return `${d > 0 ? "+" : "−"}${f1(Math.abs(d))} ${unidad}`;
}

const VENTANA_SEMANAS = 12;
const aTexto = (dia) => new Date(dia * 86400000).toISOString().slice(0, 10);

/**
 * Lo único que se comparte con el grupo (cuerpoCompartido/{uid}): el cambio
 * en las últimas 12 semanas. Peso: primer contra último promedio semanal.
 * Cintura: primera contra última medida. Hacen falta 2 datos o más de cada uno.
 * @returns {{cambioPesoKg: number|null, cambioCinturaCm: number|null, semanas: number, desde: string}|null}
 *   desde = fecha del primer dato usado (null = sin datos suficientes)
 */
export function resumenCompartido(medidas, hoy) {
  const limite = aDia(semanaDe(hoy).ini) - (VENTANA_SEMANAS - 1) * 7;
  const enVentana = [...medidas].filter((m) => m && m.fecha && aDia(m.fecha) >= limite && m.fecha <= hoy);
  const semanas = pesoSemanal(enVentana);
  const cint = cinturas(enVentana);
  let cambioPesoKg = null, cambioCinturaCm = null, ini = Infinity, fin = -Infinity;
  if (semanas.length >= 2) {
    const a = semanas[0], b = semanas[semanas.length - 1];
    cambioPesoKg = Math.round((b.prom - a.prom) * 10) / 10;
    ini = Math.min(ini, aDia(a.ini)); fin = Math.max(fin, aDia(b.ini));
  }
  if (cint.length >= 2) {
    const a = cint[0], b = cint[cint.length - 1];
    cambioCinturaCm = Math.round((b.cm - a.cm) * 10) / 10;
    ini = Math.min(ini, aDia(a.fecha)); fin = Math.max(fin, aDia(b.fecha));
  }
  if (cambioPesoKg == null && cambioCinturaCm == null) return null;
  return { cambioPesoKg, cambioCinturaCm, semanas: Math.max(1, Math.round((fin - ini) / 7)), desde: aTexto(ini) };
}

/** "−1,2 kg y −2 cm en 4 semanas" (de resumenCompartido o de un documento de cuerpoCompartido). */
export function textoCambio(r) {
  if (!r) return null;
  const partes = [];
  if (typeof r.cambioPesoKg === "number") partes.push(conSigno(r.cambioPesoKg, "kg"));
  if (typeof r.cambioCinturaCm === "number") partes.push(conSigno(r.cambioCinturaCm, "cm"));
  if (!partes.length) return null;
  const sem = Math.max(1, Math.round(Number(r.semanas) || 1));
  return `${partes.join(" y ")} en ${sem} ${sem === 1 ? "semana" : "semanas"}`;
}

/** El texto del cambio calculado de las medidas propias. */
export const cambioCorporal = (medidas, hoy) => textoCambio(resumenCompartido(medidas, hoy));

/** Edad aproximada a partir del año de nacimiento (año actual − año). */
export function edadDe(anio, hoy) {
  const a = Number(anio), y = Number(String(hoy).slice(0, 4));
  return Number.isInteger(a) && a > 1900 && a <= y ? y - a : null;
}

/** Último peso anotado: {fecha, pesoKg} o null (H10, F-57). */
export function ultimoPeso(medidas) {
  const l = ordenadas(medidas).filter((x) => typeof x.pesoKg === "number");
  return l.length ? { fecha: l[l.length - 1].fecha, pesoKg: l[l.length - 1].pesoKg } : null;
}

/** Peso inicial = el primer peso anotado: {fecha, pesoKg} o null (H10, F-57). */
export function pesoInicial(medidas) {
  const x = ordenadas(medidas).find((m) => typeof m.pesoKg === "number");
  return x ? { fecha: x.fecha, pesoKg: x.pesoKg } : null;
}
