// Registro de series y sugerencia para la próxima vez.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// Forma de las series según `tipoRegistro` del ejercicio (plan, sección 6):
//   peso, lastrado, asistido → {kg, reps}   (lastrado: kg extra, vacío = 0;
//                                            asistido: kg de ayuda, menos = mejor)
//   peso_corporal            → {reps}
//   tiempo                   → {seg}

const TIPOS = ["peso", "peso_corporal", "lastrado", "asistido", "tiempo"];
export const tipoDe = (e) => (TIPOS.includes(e?.tipoRegistro) ? e.tipoRegistro : "peso");

/** Campos de cada serie según el tipo. */
export function camposDe(tipo) {
  if (tipo === "peso_corporal") return ["reps"];
  if (tipo === "tiempo") return ["seg"];
  return ["kg", "reps"];
}

/** Número escrito por la persona ("22,5" → 22.5). Vacío o inválido → null. */
export function leerNumero(texto, campo) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return campo === "kg" ? Math.round(n * 100) / 100 : Math.round(n);
}

/** 22.5 → "22,5" */
export const fkg = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2026-11-03" → "3 nov" */
export function fechaCorta(s) {
  const p = String(s).split("-");
  return `${+p[2]} ${MESES[+p[1] - 1] || ""}`;
}

/** Id del documento: una persona + una fecha + un bloque. */
export const idRegistro = (uid, fecha, bloqueId) => `${uid}_${fecha}_${bloqueId}`;

/**
 * Series hechas (las que tienen reps o segundos), normalizadas al tipo.
 * kg vacío cuenta como 0.
 */
export function seriesValidas(series, tipo) {
  const lista = Array.isArray(series) ? series : [];
  if (tipo === "tiempo") return lista.filter((s) => s && s.seg > 0).map((s) => ({ seg: s.seg }));
  const conReps = lista.filter((s) => s && s.reps > 0);
  if (tipo === "peso_corporal") return conReps.map((s) => ({ reps: s.reps }));
  return conReps.map((s) => ({ kg: s.kg > 0 ? s.kg : 0, reps: s.reps }));
}

/** ¿La serie está completa? (borde verde) */
export function serieCompleta(s, tipo) {
  return tipo === "tiempo" ? s?.seg > 0 : s?.reps > 0;
}

/**
 * Deja las series listas para guardar: solo los campos del tipo y hasta la
 * última serie con algo escrito. Si no queda nada, devuelve [].
 */
export function limpiarSeries(series, tipo) {
  const campos = camposDe(tipo);
  const out = (Array.isArray(series) ? series : []).map((s) => {
    const o = {};
    campos.forEach((c) => { o[c] = s?.[c] ?? null; });
    return o;
  });
  while (out.length && campos.every((c) => out[out.length - 1][c] == null)) out.pop();
  return out;
}

/** Texto corto de lo hecho: "60 kg × 8/8/7", "+10 kg × 8/8", "12/10 reps", "40/35 s". */
export function textoSeries(series, tipo) {
  const v = seriesValidas(series, tipo);
  if (!v.length) return "";
  if (tipo === "tiempo") return v.map((s) => s.seg).join("/") + " s";
  if (tipo === "peso_corporal") return v.map((s) => s.reps).join("/") + " reps";
  const pesos = new Set(v.map((s) => s.kg));
  const pre = tipo === "lastrado" ? "+" : tipo === "asistido" ? "ayuda " : "";
  if (pesos.size === 1) {
    const kg = v[0].kg;
    if (kg === 0 && tipo !== "asistido") return v.map((s) => s.reps).join("/") + " reps";
    return `${pre}${fkg(kg)} kg × ${v.map((s) => s.reps).join("/")}`;
  }
  return pre + v.map((s) => `${fkg(s.kg)}×${s.reps}`).join(", ") + " kg";
}

/** Redondea al múltiplo más cercano del incremento (2,5 si no hay). */
export function redondear(kg, inc) {
  const paso = inc > 0 ? inc : 2.5;
  return Math.round(Math.round(kg / paso) * paso * 100) / 100;
}

/** 1RM estimado (Epley) de la mejor serie con peso. */
export const unoRM = (v) => Math.max(0, ...v.filter((s) => s.kg > 0).map((s) => s.kg * (1 + s.reps / 30)));

/** Texto para la primera vez con este ejercicio. */
export function textoPrimeraVez(tipo, repsMin) {
  const r = repsMin || 8;
  if (tipo === "asistido") return `Primera vez: elige una ayuda con la que hagas ${r} reps y te queden 2–3 en reserva.`;
  if (tipo === "lastrado") return `Primera vez: empieza sin lastre; si haces más de ${r} reps con 2–3 en reserva, agrega peso.`;
  if (tipo === "peso_corporal") return `Primera vez: haz ${r} reps con buena técnica y deja 2–3 en reserva.`;
  if (tipo === "tiempo") return "Primera vez: aguanta con buena técnica y anota los segundos de cada serie.";
  return `Primera vez: elige un peso con el que hagas ${r} reps y te queden 2–3 en reserva.`;
}

/**
 * Sugerencia a partir de la vez pasada.
 * @param {object} op
 * @param {Array} op.series       series de la vez pasada
 * @param {string} op.tipo        tipoRegistro del ejercicio
 * @param {{n, lo, hi}} op.rango  rango de hoy (series, repsMin, repsMax)
 * @param {{lo, hi}|null} op.rangoAntes rango del bloque de la vez pasada (null = desconocido)
 * @param {number} op.inc         incrementoKg del ejercicio
 * @param {number} [op.base]      (H9, F-29) peso de la barra o la máquina de HOY. Si se pasa,
 *   `series` ya trae la carga total (discos + peso base, ver carga.js): se calcula
 *   con el total y se muestran los DISCOS a cargar (total − base).
 * @param {string} [op.nombreBase] "la barra" o "la máquina" (para "solo la barra").
 */
export function sugerencia({ series, tipo, rango, rangoAntes, inc, base = 0, nombreBase = "la barra" }) {
  const v = seriesValidas(series, tipo);
  if (!v.length) return "";
  const paso = inc > 0 ? inc : 2.5;
  const { n, lo, hi } = rango;

  if (tipo === "tiempo") {
    const max = Math.max(...v.map((s) => s.seg));
    return `Suma 5 s por serie (meta: ${max + 5} s)`;
  }
  if (tipo === "peso_corporal") {
    if (lo && v.some((s) => s.reps < lo)) return `Intenta llegar a ${lo} reps en todas`;
    return `Suma 1 rep por serie (meta: ${Math.max(...v.map((s) => s.reps)) + 1})`;
  }

  const mismoRango = !!rangoAntes && rangoAntes.lo === lo && rangoAntes.hi === hi;
  const todasArriba = hi && v.length >= n && v.every((s) => s.reps >= hi);

  if (tipo === "asistido") {
    // La mejor serie es la de MENOS ayuda.
    const kg = Math.min(...v.map((s) => s.kg)), top = v.filter((s) => s.kg === kg);
    if (!mismoRango) return `Rango distinto: ajusta la ayuda para hacer ${lo} reps`;
    if (todasArriba) {
      const menos = Math.round((kg - paso) * 100) / 100;
      return menos > 0 ? `Baja la ayuda a ${fkg(menos)} kg y vuelve a ${lo} reps` : `Prueba sin ayuda y vuelve a ${lo} reps`;
    }
    if (lo && top.some((s) => s.reps < lo)) return `Mantén ${fkg(kg)} kg de ayuda hasta hacer ${lo} reps en todas`;
    return `Mantén ${fkg(kg)} kg de ayuda y suma 1 rep`;
  }

  // peso y lastrado: la mejor serie es la de MÁS peso.
  const kg = Math.max(...v.map((s) => s.kg)), top = v.filter((s) => s.kg === kg);
  if (!mismoRango) {
    if (tipo === "lastrado") return `Rango distinto: ajusta el lastre para hacer ${lo} reps`;
    const rm = unoRM(v);
    if (!rm) return `Rango distinto: busca un peso para hacer ${lo} reps`;
    const meta = redondear(rm / (1 + lo / 30) - base, paso) + base; // los discos van en saltos del incremento
    if (base > 0) {
      const d = Math.round((meta - base) * 100) / 100;
      return `Rango distinto: prueba ${d > 0 ? `${fkg(d)} kg en discos` : `solo ${nombreBase}`} × ${lo}`;
    }
    return `Rango distinto: prueba ${fkg(meta)} kg × ${lo}`;
  }
  if (tipo === "lastrado") {
    if (todasArriba) return kg > 0 ? `Sube el lastre a ${fkg(kg + paso)} kg y vuelve a ${lo} reps` : `Agrega ${fkg(paso)} kg de lastre y vuelve a ${lo} reps`;
    if (lo && top.some((s) => s.reps < lo)) return kg > 0 ? `Mantén +${fkg(kg)} kg hasta hacer ${lo} reps en todas` : `Intenta llegar a ${lo} reps en todas`;
    return kg > 0 ? `Mantén +${fkg(kg)} kg y suma 1 rep` : "Suma 1 rep";
  }
  // Discos a cargar (H9): total − peso base. Sin peso base, el mismo número.
  const discos = (total) => {
    const d = Math.round((total - base) * 100) / 100;
    if (!(base > 0)) return `${fkg(total)} kg`;
    return d > 0 ? `${fkg(d)} kg en discos` : `solo ${nombreBase} (sin discos)`;
  };
  if (todasArriba) return `Sube a ${discos(kg + paso)} y vuelve a ${lo} reps`;
  if (lo && top.some((s) => s.reps < lo)) return `Mantén ${discos(kg)} hasta hacer ${lo} reps en todas`;
  return `Mantén ${discos(kg)} y suma 1 rep`;
}

/**
 * Sugerencia en una semana de descarga (H8): un poco menos que la vez pasada.
 */
export function sugerenciaDescarga(tipo) {
  if (tipo === "asistido") return "Descarga: usa un poco más de ayuda que la vez pasada";
  if (tipo === "lastrado") return "Descarga: usa un poco menos de lastre que la vez pasada";
  if (tipo === "peso_corporal") return "Descarga: haz algunas reps menos que la vez pasada, lejos del fallo";
  if (tipo === "tiempo") return "Descarga: aguanta unos segundos menos que la vez pasada";
  return "Descarga: usa un peso un poco más bajo que la vez pasada";
}

/**
 * Último registro del mismo ejercicio antes de `fecha`, en cualquier día y
 * bloque, con al menos una serie hecha.
 * `descarga` (H8, opcional): Set de ids de fases de descarga. Si se pasa, se
 * salta las sesiones de descarga (si solo hay de descarga, usa la última).
 */
export function vezPasada(registros, ejercicioId, fecha, tipo, { descarga = null } = {}) {
  let mejor = null, mejorNormal = null;
  const masNuevo = (r, m) => !m || r.fecha > m.fecha || (r.fecha === m.fecha && (r._ms || 0) > (m._ms || 0));
  for (const r of registros) {
    if (r.ejercicioId !== ejercicioId || !(r.fecha < fecha)) continue;
    if (!seriesValidas(r.series, tipo).length) continue;
    if (masNuevo(r, mejor)) mejor = r;
    if (descarga?.size && !descarga.has(r.fase) && masNuevo(r, mejorNormal)) mejorNormal = r;
  }
  return mejorNormal || mejor;
}
