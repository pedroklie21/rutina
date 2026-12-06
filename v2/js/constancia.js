// Constancia (H11, F-14): semanas cumplidas y rachas.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node:
// tests/constancia.test.mjs).
//
// Semana = lunes a domingo. Se cumple si la persona entrenó (fechas distintas
// con alguna serie válida) al menos tantos días como los previstos en SU rutina
// (previstosDe, igual que Progreso). La semana en curso no rompe la racha:
// cuenta solo si ya se cumplió.
import { seriesValidas, tipoDe } from "./registro.js";
import { semanaDe } from "./progreso.js";

const MAX_SEMANAS = 520;

const aFecha = (s) => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, m - 1, d); };
const textoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const semanaAntes = (ini, n = 1) => { const d = aFecha(ini); d.setDate(d.getDate() - 7 * n); return textoDe(d); };

/**
 * (H16) Fechas entrenadas (fechas distintas con alguna serie válida, hasta hoy),
 * de la más vieja a la más nueva. Es la "sesión" de la constancia, el resumen y
 * las insignias.
 */
export function fechasEntrenadas(registros, ejercicios, hoy) {
  const fechas = new Set();
  for (const r of registros || []) {
    if (!r?.fecha || r.fecha > hoy || fechas.has(r.fecha)) continue;
    if (seriesValidas(r.series, tipoDe(ejercicios?.get?.(r.ejercicioId))).length) fechas.add(r.fecha);
  }
  return [...fechas].sort();
}

/**
 * Días entrenados por semana: Map lunes → número de fechas distintas con
 * alguna serie válida (hasta hoy).
 */
export function diasPorSemana(registros, ejercicios, hoy) {
  const fechas = fechasEntrenadas(registros, ejercicios, hoy);
  const m = new Map();
  for (const f of fechas) {
    const { ini } = semanaDe(f);
    m.set(ini, (m.get(ini) || 0) + 1);
  }
  return m;
}

const primera = (m) => [...m.keys()].sort()[0] || null;

/**
 * Racha: semanas cumplidas seguidas hacia atrás desde la actual. La semana en
 * curso suma si ya se cumplió; si no, se salta (no corta la racha).
 * @param {Map} dias  de diasPorSemana()
 */
export function racha(dias, previstos, hoy) {
  if (!(previstos > 0)) return null;
  const desde = primera(dias);
  let ini = semanaDe(hoy).ini, n = 0;
  if ((dias.get(ini) || 0) >= previstos) n++;
  ini = semanaAntes(ini);
  for (let k = 0; k < MAX_SEMANAS && desde && ini >= desde; k++, ini = semanaAntes(ini)) {
    if ((dias.get(ini) || 0) >= previstos) n++;
    else break;
  }
  return n;
}

/**
 * Constancia de una persona: las últimas `n` semanas (de la más vieja a la
 * actual) y su racha.
 * @returns {{previstos, semanas: Array<{ini, dias, estado: "cumplida"|"no"|"encurso"}>, racha}|null}
 *   null = no se conocen los días previstos (rutina sin cargar)
 */
export function constanciaDe({ registros, ejercicios, previstos, hoy, n = 8 }) {
  if (!(previstos > 0)) return null;
  const dias = diasPorSemana(registros, ejercicios, hoy);
  const actual = semanaDe(hoy).ini;
  const semanas = [];
  for (let k = n - 1; k >= 0; k--) {
    const ini = semanaAntes(actual, k);
    const d = dias.get(ini) || 0;
    semanas.push({ ini, dias: d, estado: d >= previstos ? "cumplida" : ini === actual ? "encurso" : "no" });
  }
  return { previstos, semanas, racha: racha(dias, previstos, hoy), dias };
}

/**
 * Racha del grupo: semanas seguidas en que TODOS cumplieron. La semana en curso
 * suma si ya cumplieron todos; si no, se salta.
 * @param {Array<{dias: Map, previstos: number}|null>} miembros  de constanciaDe() (null = sin datos)
 * @returns {number|null} null si falta la información de alguien
 */
export function rachaGrupo(miembros, hoy) {
  if (!miembros.length || miembros.some((m) => !m || !(m.previstos > 0))) return null;
  const cumple = (ini) => miembros.every((m) => (m.dias.get(ini) || 0) >= m.previstos);
  const desdes = miembros.map((m) => primera(m.dias)).filter(Boolean).sort();
  const desde = desdes[desdes.length - 1] || null; // antes de que alguien anotara algo, no hay racha
  let ini = semanaDe(hoy).ini, n = 0;
  if (cumple(ini)) n++;
  ini = semanaAntes(ini);
  for (let k = 0; k < MAX_SEMANAS && desde && ini >= semanaDe(desde).ini; k++, ini = semanaAntes(ini)) {
    if (cumple(ini)) n++;
    else break;
  }
  return n;
}

/**
 * (H16) Racha semana a semana, de la primera semana con registros a la actual
 * (de la más vieja a la más nueva). Misma regla que racha(): la semana en curso
 * sin cumplir no corta la racha (queda con la racha de la anterior).
 * @param {Map} dias  de diasPorSemana()
 * @returns {Array<{ini, dias, cumplida, racha}>}  [] si no se conocen los días previstos
 */
export function historialRacha(dias, previstos, hoy) {
  if (!(previstos > 0)) return [];
  const desde = primera(dias);
  if (!desde) return [];
  const actual = semanaDe(hoy).ini;
  const semanas = [];
  for (let ini = actual, k = 0; k < MAX_SEMANAS && ini >= desde; k++, ini = semanaAntes(ini)) semanas.push(ini);
  semanas.reverse();
  let n = 0;
  return semanas.map((ini) => {
    const d = dias.get(ini) || 0;
    const cumplida = d >= previstos;
    if (cumplida) n++;
    else if (ini !== actual) n = 0;
    return { ini, dias: d, cumplida, racha: n };
  });
}

/** (H16) La mejor racha de la historia (semanas cumplidas seguidas). null sin días previstos. */
export function mejorRacha(dias, previstos, hoy) {
  if (!(previstos > 0)) return null;
  return historialRacha(dias, previstos, hoy).reduce((m, s) => Math.max(m, s.racha), 0);
}
