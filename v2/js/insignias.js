// Insignias (H16, F-44). Solo lógica: sin pantalla y sin Firebase (se puede
// probar con Node: tests/insignias.test.mjs).
//
// Se calculan con los registros que ya existen; no se guarda nada. Cada
// insignia lleva la FECHA en que se ganó (la de la sesión que cruzó el umbral)
// y el progreso hacia ella.
//   Sesiones  1, 10, 25, 50, 100, 250 fechas distintas con series que cuentan
//   Racha     4, 8, 12, 26, 52 semanas cumplidas seguidas (la mejor racha de la
//             historia, con los días previstos de la rutina actual, como Constancia)
//   Récords   1, 10, 50 sesiones récord (resumen-periodo.js, sin los dudosos)
//   Bloque    llegar a la última semana de una rutina (`semanas`) con el 75 % de
//             sus semanas cumplidas (una vez por rutina, con historialRutinas)
//   Kg        10, 50, 100, 500 toneladas (≈) en total
import { fechasEntrenadas, diasPorSemana, historialRacha } from "./constancia.js";
import { semanaDe, previstosDe } from "./progreso.js";
import { recordsDe, kgDeRegistro, equivalencia, fnum } from "./resumen-periodo.js";
import { semanaDelPrograma, fechaValida } from "./programa.js";
import { limpiarHistorial } from "./rutinas.js";

export const UMBRALES = {
  sesiones: [1, 10, 25, 50, 100, 250],
  racha: [4, 8, 12, 26, 52],
  records: [1, 10, 50],
  kg: [10, 50, 100, 500] // toneladas
};
export const BLOQUE_MINIMO = 0.75;

/** Grupos en el orden en que se muestran. */
export const GRUPOS = [
  { id: "sesiones", nombre: "Sesiones", emoji: "📅" },
  { id: "racha", nombre: "Racha", emoji: "🔥" },
  { id: "records", nombre: "Récords", emoji: "🏆" },
  { id: "bloque", nombre: "Bloques", emoji: "🧱" },
  { id: "kg", nombre: "Kg levantados", emoji: "🏋️" }
];

const plural = (n, uno, varios) => `${fnum(n)} ${n === 1 ? uno : varios}`;
const semanasTxt = (n) => plural(n, "semana", "semanas");

/**
 * Todas las insignias de una persona.
 * @param {object} op
 * @param {Iterable} op.registros   registros de la persona (tal como se guardan)
 * @param {Map} op.ejercicios
 * @param {object} op.rutina        rutina actual (días previstos; sin ella → null)
 * @param {Map} [op.rutinas]        id → rutina cargada (para los bloques de rutinas anteriores)
 * @param {Array} [op.historialRutinas]  [{rutinaId, desde}]
 * @param {string} op.hoy
 * @param {(r) => object} [op.total] registro con la carga total (cargaTotal)
 * @param {Set} [op.dudosos]        ids de registros dudosos (no cuentan como récord)
 * @returns {{lista: Array<{id, grupo, nombre, como, meta, fecha, ganada, actual, progreso, equivalencia, rutinaId}>,
 *   ganadas: number, proximas: Map<string, string>}|null}  null sin la rutina actual
 */
export function insigniasDe({ registros, ejercicios, rutina, rutinas = new Map(), historialRutinas = [], hoy, total = (x) => x, dudosos = null }) {
  if (!rutina) return null;
  const regs = [...(registros || [])].filter((r) => r?.fecha && r.fecha <= hoy);
  const fechas = fechasEntrenadas(regs, ejercicios, hoy);
  const lista = [];
  const item = (o) => lista.push({ ganada: !!o.fecha, equivalencia: null, rutinaId: null, ...o });

  // Sesiones.
  for (const n of UMBRALES.sesiones) {
    item({
      id: `sesiones-${n}`, grupo: "sesiones", meta: n, actual: fechas.length,
      nombre: n === 1 ? "Primera sesión" : `${n} sesiones`,
      como: n === 1 ? "Anota tu primera sesión" : `Entrena ${n} días distintos`,
      fecha: fechas[n - 1] || null,
      progreso: `${fnum(Math.min(fechas.length, n))} de ${plural(n, "sesión", "sesiones")}`
    });
  }

  // Racha: la mejor de la historia; se gana con la sesión que completó la semana que la llevó a N.
  const previstos = previstosDe(rutina);
  const hist = historialRacha(diasPorSemana(regs, ejercicios, hoy), previstos, hoy);
  const actual = hist.length ? hist[hist.length - 1].racha : 0;
  const mejor = hist.reduce((m, s) => Math.max(m, s.racha), 0);
  const fechaCompleta = (ini) => {
    const fin = semanaDe(ini).fin;
    return fechas.filter((f) => f >= ini && f <= fin)[previstos - 1] || null;
  };
  for (const n of UMBRALES.racha) {
    const s = hist.find((x) => x.racha >= n);
    item({
      id: `racha-${n}`, grupo: "racha", meta: n, actual,
      nombre: `Racha de ${semanasTxt(n)}`,
      como: `Cumple tus días ${n} semanas seguidas`,
      fecha: s ? fechaCompleta(s.ini) : null,
      progreso: `Racha actual: ${fnum(Math.min(actual, n))} de ${semanasTxt(n)}${mejor > actual && mejor < n ? ` · tu mejor: ${fnum(mejor)}` : ""}`
    });
  }

  // Récords.
  const recs = recordsDe({ registros: regs, ejercicios, total, dudosos });
  for (const n of UMBRALES.records) {
    item({
      id: `records-${n}`, grupo: "records", meta: n, actual: recs.length,
      nombre: n === 1 ? "Primer récord" : `${n} récords`,
      como: n === 1 ? "Supera tu mejor marca en un ejercicio" : `Supera tu mejor marca ${n} veces`,
      fecha: recs[n - 1]?.fecha || null,
      progreso: `${fnum(Math.min(recs.length, n))} de ${plural(n, "récord", "récords")}`
    });
  }

  // Bloque completo (una vez por rutina).
  for (const b of bloques({ fechas, rutina, rutinas, historialRutinas, hoy })) item(b);

  // Kg levantados (≈), acumulados por fecha.
  const kgPorFecha = new Map();
  for (const r of regs) {
    const kg = kgDeRegistro(r, ejercicios.get(r.ejercicioId), total);
    if (kg > 0) kgPorFecha.set(r.fecha, (kgPorFecha.get(r.fecha) || 0) + kg);
  }
  const acumulado = [];
  let suma = 0;
  for (const f of [...kgPorFecha.keys()].sort()) { suma += kgPorFecha.get(f); acumulado.push({ fecha: f, kg: suma }); }
  for (const t of UMBRALES.kg) {
    const x = acumulado.find((a) => a.kg >= t * 1000);
    const eq = equivalencia(t * 1000);
    item({
      id: `kg-${t}`, grupo: "kg", meta: t, actual: suma / 1000,
      nombre: `${fnum(t)} toneladas`,
      como: `Levanta ≈${fnum(t)} t en total${eq ? ` (${eq.texto})` : ""}`,
      fecha: x?.fecha || null, equivalencia: eq,
      progreso: `≈${fnum(Math.min(suma / 1000, t), 1)} de ${fnum(t)} t`
    });
  }

  // La próxima de cada grupo: la primera que falta.
  const proximas = new Map();
  for (const i of lista) if (!i.ganada && !proximas.has(i.grupo)) proximas.set(i.grupo, i.id);
  return { lista, ganadas: lista.filter((i) => i.ganada).length, proximas };
}

/**
 * Bloque completo: por cada rutina del historial con fecha de inicio, cargada y
 * con `semanas`, se gana si se cumplen al menos el 75 % de sus semanas (1…semanas,
 * con los días previstos de ESA rutina) y hay una sesión en su última semana (o
 * después) mientras se seguía con ella. Fecha: la primera sesión que cumple las dos
 * cosas. Una vez por rutina. La rutina actual, si aún no se gana, aparece con su progreso.
 */
function bloques({ fechas, rutina, rutinas, historialRutinas, hoy }) {
  const hist = limpiarHistorial(historialRutinas);
  const rutinaDe = (id) => (id === rutina?.id ? rutina : rutinas?.get?.(id) || null);
  const ganadas = new Map(); // rutinaId → insignia
  let pendiente = null;
  hist.forEach((h, i) => {
    const r = rutinaDe(h.rutinaId);
    const semanas = r?.semanas;
    const prev = r ? previstosDe(r) : 0;
    if (!fechaValida(h.desde) || !r || !Number.isInteger(semanas) || semanas <= 0 || !(prev > 0)) return;
    const fin = hist.slice(i + 1).find((x) => fechaValida(x.desde))?.desde || null;
    const umbral = Math.ceil(BLOQUE_MINIMO * semanas);
    const porSemana = new Map();
    let cumplidas = 0, fecha = null;
    for (const f of fechas) {
      if (f < h.desde || (fin && f >= fin)) continue;
      const n = semanaDelPrograma(h.desde, f);
      if (n >= 1 && n <= semanas) {
        porSemana.set(n, (porSemana.get(n) || 0) + 1);
        if (porSemana.get(n) === prev) cumplidas++;
      }
      if (n >= semanas && cumplidas >= umbral) { fecha = f; break; }
    }
    const nombre = `Bloque completo: ${r.nombre || r.id}`;
    const como = `Llega a la última semana de ${r.nombre || r.id} (${semanas}) con al menos ${umbral} de ${semanasTxt(semanas)} cumplidas`;
    const base = { id: `bloque-${h.rutinaId}`, grupo: "bloque", nombre, como, meta: umbral, actual: cumplidas, rutinaId: h.rutinaId };
    if (fecha) {
      const antes = ganadas.get(h.rutinaId);
      if (!antes || fecha < antes.fecha) ganadas.set(h.rutinaId, { ...base, fecha, progreso: `${cumplidas} de ${semanasTxt(semanas)} cumplidas` });
    } else if (i === hist.length - 1 && h.rutinaId === rutina?.id) {
      const n = Math.max(1, Math.min(semanaDelPrograma(h.desde, hoy) ?? 1, semanas));
      const terminado = (semanaDelPrograma(h.desde, hoy) ?? 0) > semanas;
      pendiente = { ...base, fecha: null, progreso: terminado ? `Terminó con ${cumplidas} de ${semanasTxt(semanas)} cumplidas (hacían falta ${umbral})` : `Semana ${n} de ${semanas} · ${cumplidas} de ${umbral} semanas cumplidas` };
    }
  });
  const out = [...ganadas.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  if (pendiente && !ganadas.has(pendiente.rutinaId)) out.push(pendiente);
  return out;
}

/** Insignias ganadas en `con` que no están ganadas en `sin` (p. ej. con y sin los registros de hoy). */
export function insigniasNuevas(con, sin) {
  const ya = new Set((sin?.lista || []).filter((i) => i.ganada).map((i) => i.id));
  return (con?.lista || []).filter((i) => i.ganada && !ya.has(i.id));
}

/** Para la tarjeta del Grupo: {n, ultima} (la ganada más reciente; si empatan, la última de la lista). */
export function resumenInsignias(res) {
  if (!res) return null;
  let ultima = null;
  for (const i of res.lista) if (i.ganada && (!ultima || i.fecha >= ultima.fecha)) ultima = i;
  return { n: res.ganadas, ultima };
}
