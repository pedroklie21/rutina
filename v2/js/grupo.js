// Grupo (H5.1): cálculos para la vista Grupo y el comparador por ejercicio.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// Cada miembro se compara SOLO consigo mismo (misma lógica de Progreso → Yo).
// Aquí no entra el peso corporal ni otros datos personales: solo entrenamientos.
import { seriesValidas, textoSeries, tipoDe } from "./registro.js";
import { progresoDe, sesionesPorEjercicio, sesionesQueCuentan, claseDe, valorDe, textoMetrica, tendencia } from "./progreso.js";

const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");

/**
 * Miembros a mostrar: SOLO los uid que están en grupo.miembros. (Cualquiera
 * puede escribir un grupoId en su propio perfil o registros y aparecer en la
 * consulta "where grupoId == …"; eso no lo hace miembro.)
 * Orden: tú primero, después por nombre.
 * @param {object} op
 * @param {{miembros: string[]}} op.grupo
 * @param {Map} op.perfiles  uid → {nombre, nombreVisible, foto}
 * @param {string} op.uid    uid propio
 * @param {{nombre, foto}} op.propio  nombre y foto propios (lo más reciente)
 * @returns {Array<{uid, nombre, foto, esYo}>}
 */
export function miembrosDe({ grupo, perfiles, uid, propio }) {
  const lista = [];
  for (const id of new Set(Array.isArray(grupo?.miembros) ? grupo.miembros : [])) {
    if (typeof id !== "string") continue;
    if (id === uid) { lista.push({ uid: id, nombre: propio?.nombre || "Tú", foto: propio?.foto || "", esYo: true }); continue; }
    const p = perfiles?.get(id) || {};
    const nv = typeof p.nombreVisible === "string" ? p.nombreVisible.trim() : "";
    lista.push({ uid: id, nombre: nv || p.nombre || "Sin nombre", foto: p.foto || "", esYo: false });
  }
  return lista.sort((a, b) => (a.esYo ? -1 : b.esYo ? 1 : porNombre(a, b)));
}

/**
 * Resumen de la semana de un miembro (igual que Progreso → Yo):
 * {ini, fin, sesiones, previstos, series, mejoraron, comparados, dias}.
 */
export function resumenMiembro({ registros, ejercicios, rutina, hoy, descarga = null }) {
  return progresoDe({ registros, ejercicios, rutina, hoy, descarga }).semana;
}

const nombreEj = (id, ejercicios) =>
  ejercicios.get(id)?.nombre || String(id).replace(/-/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es"));

/**
 * Ejercicios que alguien del grupo registró (con alguna serie hecha), por nombre.
 * @param {Map} registrosPorUid uid → Array de registros
 * @returns {Array<{id, nombre}>}
 */
export function ejerciciosDelGrupo(registrosPorUid, ejercicios) {
  const ids = new Set();
  for (const lista of registrosPorUid.values()) {
    for (const r of lista) {
      if (!r?.ejercicioId || ids.has(r.ejercicioId)) continue;
      if (seriesValidas(r.series, tipoDe(ejercicios.get(r.ejercicioId))).length) ids.add(r.ejercicioId);
    }
  }
  return [...ids].map((id) => ({ id, nombre: nombreEj(id, ejercicios) })).sort(porNombre);
}

// Tipos en los que se ordena por kg (orden de turnos en la máquina).
const CON_KG = new Set(["peso", "lastrado", "asistido"]);

/**
 * kg de la última sesión para el orden de turnos: la serie más pesada
 * (peso y lastrado) o la de menos ayuda (asistido).
 */
function kgTurno(tipo, series) {
  const kg = series.map((s) => s.kg || 0);
  if (!kg.length) return 0;
  return tipo === "asistido" ? Math.min(...kg) : Math.max(...kg);
}

/**
 * Comparador de un ejercicio en el grupo.
 * @param {object} op
 * @param {string} op.ejercicioId
 * @param {Array} op.miembros         de miembrosDe()
 * @param {Map} op.registrosPorUid    uid → Array de registros
 * @param {Map} op.ejercicios         librería
 * @param {string} op.hoy
 * @param {Set} [op.descarga]         ids de fases de descarga (H8): no cuentan para la métrica ni la tendencia
 * @returns {{tipo, porTurnos: boolean, filas: Array, sinDatos: Array}}
 *   filas: {miembro, fecha, series (texto), metrica, tendencia, kg}
 */
export function compararEjercicio({ ejercicioId, miembros, registrosPorUid, ejercicios, hoy, descarga = null }) {
  const e = ejercicios.get(ejercicioId) || null;
  const tipo = tipoDe(e);
  const porTurnos = CON_KG.has(tipo);
  const filas = [], sinDatos = [];
  for (const m of miembros) {
    const regs = (registrosPorUid.get(m.uid) || []).filter((r) => r?.ejercicioId === ejercicioId);
    const ss = sesionesPorEjercicio(regs, ejercicios, descarga).get(ejercicioId) || [];
    if (!ss.length) { sinDatos.push(m); continue; }
    const cuentan = sesionesQueCuentan(ss); // sin las de descarga (H8)
    const clase = claseDe(tipo, cuentan);
    const ultima = ss[ss.length - 1];
    filas.push({
      miembro: m,
      fecha: ultima.fecha,
      series: textoSeries(ultima.series, tipo),
      metrica: textoMetrica(clase, valorDe(clase, cuentan[cuentan.length - 1].series)),
      tendencia: tendencia(clase, cuentan, hoy),
      kg: porTurnos ? kgTurno(tipo, ultima.series) : null
    });
  }
  filas.sort((a, b) => (porTurnos ? a.kg - b.kg : 0) || porNombre(a.miembro, b.miembro));
  return { tipo, porTurnos, filas, sinDatos };
}
