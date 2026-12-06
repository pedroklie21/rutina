// Resumen al terminar la sesión (H9, F-13).
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
// El texto para compartir NO lleva datos privados: ni peso corporal, ni
// perfil, ni correo. Solo el entrenamiento.
import { seriesValidas, textoConTipos, tipoDe } from "./registro.js";
import { sesionesPorEjercicio, comparar } from "./progreso.js";
import { etiquetasSuperserie } from "./superserie.js";

const nombreEj = (id, ejercicios) =>
  ejercicios.get(id)?.nombre || String(id || "").replace(/-/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es"));

/**
 * @param {object} op
 * @param {Iterable} op.registros  registros de la persona (tal como se guardan: kg = discos)
 * @param {Map} op.ejercicios
 * @param {string} op.fecha        fecha de la sesión
 * @param {Set} [op.descarga]      ids de fases de descarga: no cuentan para "mejoró"
 * @param {(r) => object} [op.total]  registro con la carga total (cargaTotal, H9); por defecto el mismo
 * @returns {{fecha, ejercicios, nEjercicios, nSeries, mejoras, minutos, descarga, dias}}
 *   ejercicios: [{id, nombre, texto, nSeries, mejoro, superserie}] en el orden en que se anotaron
 *   (H14: superserie = "A1", "A2", "B1"… o "")
 *   minutos: duración aproximada (del primer al último registro guardado) o null
 *   dias: [{rutinaId, diaId}] de los registros de esa fecha
 */
export function resumenSesion({ registros, ejercicios, fecha, descarga = null, total = (r) => r }) {
  const todos = [...registros];
  const delDia = todos.filter((r) => r?.fecha === fecha && r.ejercicioId &&
    seriesValidas(r.series, tipoDe(ejercicios.get(r.ejercicioId))).length);
  // "Mejoró": misma lógica de Progreso, con la carga total y sin la descarga.
  const sesiones = sesionesPorEjercicio(todos.map(total), ejercicios, descarga);

  const porEj = new Map();
  const dias = new Map();
  let ms = [];
  const ordenados = [...delDia].sort((a, b) => (a._ms || 0) - (b._ms || 0));
  const et = etiquetasSuperserie(ordenados, (r) => ordenados.indexOf(r)); // H14: A1/A2
  for (const r of ordenados) {
    const tipo = tipoDe(ejercicios.get(r.ejercicioId));
    if (!porEj.has(r.ejercicioId)) porEj.set(r.ejercicioId, { tipo, series: [], superserie: et.get(r) || "" });
    porEj.get(r.ejercicioId).series.push(...(r.series || []));
    if (r.diaId) dias.set(`${r.rutinaId || ""}|${r.diaId}`, { rutinaId: r.rutinaId || null, diaId: r.diaId });
    if (r._ms > 0) ms.push(r._ms);
  }

  let nSeries = 0, mejoras = 0, hayDescarga = false;
  const lista = [...porEj].map(([id, { tipo, series, superserie }]) => {
    const n = seriesValidas(series, tipo).length;
    nSeries += n;
    const ss = sesiones.get(id) || [];
    const hoy = ss.find((s) => s.fecha === fecha);
    if (hoy?.descarga) hayDescarga = true;
    let mejoro = false;
    if (hoy && !hoy.descarga) {
      const antes = ss.filter((s) => s.fecha < fecha && !s.descarga);
      const prev = antes[antes.length - 1];
      mejoro = !!prev && comparar(tipo, hoy.series, prev.series) > 0;
    }
    if (mejoro) mejoras++;
    return { id, nombre: nombreEj(id, ejercicios), texto: textoConTipos(series, tipo), nSeries: n, mejoro, superserie };
  });

  let minutos = null;
  if (ms.length >= 2) {
    const m = Math.round((Math.max(...ms) - Math.min(...ms)) / 60000);
    if (m >= 1 && m <= 240) minutos = m;
  }
  return { fecha, ejercicios: lista, nEjercicios: lista.length, nSeries, mejoras, minutos, descarga: hayDescarga, dias: [...dias.values()] };
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * "Torso ✅ · 7 ejercicios · 19 series · 3 mejoras · 52 min · Semana 4"
 * @param {object} res      de resumenSesion()
 * @param {object} op
 * @param {string} op.titulo  nombre del día (o "Entrenamiento")
 * @param {number|null} [op.semana]  semana del programa
 * @param {Array<{nombre}>} [op.insignias]  (H16) insignias ganadas con esta sesión: "🏅 10 sesiones"
 */
export function textoCorto(res, { titulo, semana = null, insignias = [] }) {
  const partes = [
    `${titulo || "Entrenamiento"} ✅`,
    plural(res.nEjercicios, "ejercicio", "ejercicios"),
    plural(res.nSeries, "serie", "series"),
    res.mejoras ? plural(res.mejoras, "mejora", "mejoras") : null,
    res.minutos ? `${res.minutos} min` : null,
    semana ? `Semana ${semana}` : null,
    insignias?.length ? `🏅 ${insignias.map((i) => i.nombre).join(", ")}` : null
  ];
  return partes.filter(Boolean).join(" · ");
}

/**
 * Lo mismo, más una línea por ejercicio con sus series y ↑ si mejoró. H14: los
 * dos de una superserie van en una sola línea:
 * "• A1 Curl en polea · 25 kg × 12/11/10 · A2 Extensión en polea · 30 kg × 12/12/11".
 */
export function textoDetallado(res, op) {
  const parte = (e) => `${e.superserie} ${e.nombre} · ${e.texto}${e.mejoro ? " ↑" : ""}`;
  const pareja = (e) => {
    const L = e.superserie?.[0], n = e.superserie?.slice(1);
    return L ? res.ejercicios.find((x) => x !== e && x.superserie === `${L}${n === "1" ? "2" : "1"}`) : null;
  };
  const lineas = [], hechos = new Set();
  for (const e of res.ejercicios) {
    if (hechos.has(e)) continue;
    const otro = e.superserie ? pareja(e) : null;
    if (otro) {
      const [a1, a2] = e.superserie.endsWith("1") ? [e, otro] : [otro, e];
      hechos.add(a1); hechos.add(a2);
      lineas.push(`• ${parte(a1)} · ${parte(a2)}`);
    } else lineas.push(`• ${e.nombre}: ${e.texto}${e.mejoro ? " ↑" : ""}`);
  }
  return [textoCorto(res, op), ...lineas].join("\n");
}
