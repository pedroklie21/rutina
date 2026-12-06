// Historial (H9, F-15): las sesiones de la persona por fecha.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
import { seriesValidas, textoConTipos, tipoDe } from "./registro.js";
import { etiquetasSuperserie } from "./superserie.js";

const nombreEj = (id, ejercicios) =>
  ejercicios.get(id)?.nombre || String(id || "").replace(/-/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es"));

/**
 * Sesiones (una por fecha), de la más nueva a la más vieja. Solo cuentan los
 * registros con alguna serie hecha.
 * @param {object} op
 * @param {Iterable} op.registros  registros de la persona
 * @param {Map} op.ejercicios      librería
 * @param {object} op.actual       rutina actual
 * @param {(id: string) => object|null} op.rutinaDe  rutina cargada por id (o null)
 * @returns {Array<{fecha, dias, fases, ejercicios, nSeries}>}
 *   dias: [{rutinaId, diaId, i, dia, rutina, esActual}] (i = índice del día; -1 si no se conoce)
 *   ejercicios: [{id (del registro), ejercicioId, nombre, texto, soloHoy, nSeries, superserie}]
 *   superserie (H14): "A1", "A2", "B1"… si el registro se hizo en una superserie (o "")
 */
export function historialDe({ registros, ejercicios, actual, rutinaDe }) {
  const porFecha = new Map();
  for (const r of registros) {
    if (!r?.fecha || !r.ejercicioId) continue;
    const tipo = tipoDe(ejercicios.get(r.ejercicioId));
    const v = seriesValidas(r.series, tipo);
    if (!v.length) continue;
    if (!porFecha.has(r.fecha)) porFecha.set(r.fecha, []);
    porFecha.get(r.fecha).push({ r, tipo, n: v.length });
  }

  const out = [];
  for (const [fecha, lista] of porFecha) {
    const dias = new Map(), fases = new Set();
    let nSeries = 0;
    const filas = lista.map(({ r, tipo, n }) => {
      nSeries += n;
      if (r.fase) fases.add(r.fase);
      const rutinaId = r.rutinaId || actual?.id || null;
      const rut = !r.rutinaId || r.rutinaId === actual?.id ? actual : rutinaDe(r.rutinaId);
      const i = rut && r.diaId ? (rut.dias || []).findIndex((d) => d.id === r.diaId) : -1;
      const j = i >= 0 ? (rut.dias[i].bloques || []).findIndex((b) => b.id === r.bloqueId) : -1;
      const clave = `${rutinaId}|${r.diaId || ""}`;
      if (r.diaId && !dias.has(clave)) {
        dias.set(clave, { rutinaId, diaId: r.diaId, i, dia: i >= 0 ? rut.dias[i] : null, rutina: rut || null, esActual: rut === actual && !!actual, n: 0 });
      }
      if (r.diaId) dias.get(clave).n++;
      return {
        id: r.id, ejercicioId: r.ejercicioId, nombre: nombreEj(r.ejercicioId, ejercicios),
        texto: textoConTipos(r.series, tipo), // H13: con los tipos ("C 40 kg × 10")
        soloHoy: !!r.soloHoy, nSeries: n,
        orden: [i >= 0 ? i : 99, j >= 0 ? j : 99], r
      };
    });
    // H14: A1/A2 de las superseries de esa fecha (por el orden de los bloques en el día).
    const et = etiquetasSuperserie(filas.map((f) => f.r), (r) => { const f = filas.find((x) => x.r === r); return f.orden[0] * 100 + f.orden[1]; });
    for (const f of filas) { f.superserie = et.get(f.r) || ""; delete f.r; }
    filas.sort((a, b) => a.orden[0] - b.orden[0] || a.orden[1] - b.orden[1] || a.nombre.localeCompare(b.nombre, "es"));
    out.push({
      fecha,
      dias: [...dias.values()].sort((a, b) => b.n - a.n || a.i - b.i),
      fases: [...fases],
      ejercicios: filas,
      nSeries
    });
  }
  return out.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
}

/** Ids de los registros de una fecha (para "Borrar sesión"). */
export function idsDeFecha(registros, fecha) {
  const ids = [];
  for (const r of registros) if (r?.fecha === fecha) ids.push(r.id);
  return ids;
}
