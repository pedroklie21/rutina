// Progreso: cálculos a partir de los registros de la persona.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// "Mejoró" y la métrica de cada ejercicio respetan su tipoRegistro
// (plan, sección 6): en `asistido`, MENOS ayuda es mejor.
import { seriesValidas, unoRM, fkg, fechaCorta, tipoDe } from "./registro.js";

const suma = (lista, k) => lista.reduce((a, s) => a + (s[k] || 0), 0);
const maxDe = (lista, k) => Math.max(0, ...lista.map((s) => s[k] || 0));
const minDe = (lista, k) => (lista.length ? Math.min(...lista.map((s) => s[k] || 0)) : 0);
const EPS = 1e-6;
const signo = (d) => (d > EPS ? 1 : d < -EPS ? -1 : 0);

// ---------- Fechas (cadenas "AAAA-MM-DD", hora local) ----------
const aFecha = (s) => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, m - 1, d); };
const aTexto = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Lunes y domingo de la semana de `fecha`. */
export function semanaDe(fecha) {
  const d = aFecha(fecha);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const ini = aTexto(d);
  d.setDate(d.getDate() + 6);
  return { ini, fin: aTexto(d) };
}

/** "3 nov", o "3 nov 2025" si no es del año de `hoy`. */
export function fechaTabla(fecha, hoy) {
  return String(fecha).slice(0, 4) === String(hoy).slice(0, 4) ? fechaCorta(fecha) : `${fechaCorta(fecha)} ${String(fecha).slice(0, 4)}`;
}

// ---------- Sesiones por ejercicio ----------

/**
 * Agrupa los registros por ejercicio y fecha: el mismo ejercicio el mismo día
 * (aunque sea en dos bloques) es UNA sesión, con las series unidas. Solo
 * cuentan los registros con alguna serie hecha.
 * `descarga` (H8, opcional): Set de ids de fases de descarga. La sesión lleva
 * `descarga: true` si algún registro guardó una de esas fases.
 * @returns {Map<string, Array<{fecha, series, soloHoy, descarga, registros}>>} ordenadas por fecha
 */
export function sesionesPorEjercicio(registros, ejercicios, descarga = null) {
  const porEj = new Map();
  for (const r of registros) {
    if (!r?.ejercicioId || !r.fecha) continue;
    const v = seriesValidas(r.series, tipoDe(ejercicios.get(r.ejercicioId)));
    if (!v.length) continue;
    let m = porEj.get(r.ejercicioId);
    if (!m) porEj.set(r.ejercicioId, (m = new Map()));
    const s = m.get(r.fecha);
    const desc = !!descarga?.has(r.fase);
    if (s) { s.series.push(...v); s.registros.push(r); s.soloHoy = s.soloHoy || !!r.soloHoy; s.descarga = s.descarga || desc; }
    else m.set(r.fecha, { fecha: r.fecha, series: [...v], soloHoy: !!r.soloHoy, descarga: desc, registros: [r] });
  }
  const out = new Map();
  for (const [id, m] of porEj) out.set(id, [...m.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0)));
  return out;
}

/**
 * Sesiones que cuentan para "mejoró", la tendencia, la métrica y la gráfica:
 * las que no son de descarga (H8). Si todas son de descarga, todas.
 */
export function sesionesQueCuentan(sesiones) {
  const sin = sesiones.filter((s) => !s.descarga);
  return sin.length ? sin : sesiones;
}

// ---------- Mejoró ----------

/**
 * Compara dos sesiones (series válidas) del mismo ejercicio.
 * Devuelve 1 si `a` es mejor que `b`, -1 si es peor y 0 si empatan.
 */
export function comparar(tipo, a, b) {
  if (tipo === "tiempo") return signo(suma(a, "seg") - suma(b, "seg"));
  if (tipo === "peso_corporal") return signo(suma(a, "reps") - suma(b, "reps"));
  let d = 0;
  if (tipo === "asistido") d = minDe(b, "kg") - minDe(a, "kg");       // menos ayuda = mejor
  else if (tipo === "lastrado") d = maxDe(a, "kg") - maxDe(b, "kg");  // más lastre = mejor
  else d = unoRM(a) - unoRM(b);                                      // peso: 1RM est. (Epley)
  return signo(d) || signo(suma(a, "reps") - suma(b, "reps"));
}

/**
 * (H16) Cuántos ejercicios mejoraron entre dos fechas (incluidas): la última
 * sesión de cada ejercicio en ese período frente a su sesión anterior (puede ser
 * de antes del período). Sin las sesiones de descarga (H8). Regla única para
 * Progreso → Yo y el resumen de la semana, el mes y el año.
 * @param {Map} sesiones  de sesionesPorEjercicio()
 * @returns {{mejoraron: number, comparados: number}}
 */
export function mejoraronEn(sesiones, ejercicios, desde, hasta) {
  let mejoraron = 0, comparados = 0;
  for (const [id, todas] of sesiones) {
    const ss = todas.filter((s) => !s.descarga); // la descarga no cuenta (H8)
    let k = -1;
    for (let i = ss.length - 1; i >= 0; i--) if (ss[i].fecha >= desde && ss[i].fecha <= hasta) { k = i; break; }
    if (k < 1) continue; // no se hizo en el período, o es la primera vez
    comparados++;
    if (comparar(tipoDe(ejercicios.get(id)), ss[k].series, ss[k - 1].series) > 0) mejoraron++;
  }
  return { mejoraron, comparados };
}

// ---------- Métrica de la tarjeta ----------
// clase: rm (1RM est.), ayuda (mínima), lastre (máximo), reps (mejor serie), seg (total)

/** Qué métrica se muestra para el ejercicio (la misma en todas sus sesiones). */
export function claseDe(tipo, sesiones) {
  const conKg = sesiones.some((s) => s.series.some((x) => x.kg > 0));
  if (tipo === "tiempo") return "seg";
  if (tipo === "peso_corporal") return "reps";
  if (tipo === "asistido") return "ayuda";
  if (tipo === "lastrado") return conKg ? "lastre" : "reps";
  return conKg ? "rm" : "reps";
}

export function valorDe(clase, series) {
  if (clase === "rm") return Math.round(unoRM(series) * 2) / 2;
  if (clase === "ayuda") return minDe(series, "kg");
  if (clase === "lastre") return maxDe(series, "kg");
  if (clase === "seg") return suma(series, "seg");
  return maxDe(series, "reps");
}

export const menorEsMejor = (clase) => clase === "ayuda";

export function textoMetrica(clase, v) {
  if (clase === "rm") return `1RM est. ${fkg(v)} kg`;
  if (clase === "ayuda") return v > 0 ? `Ayuda mínima ${fkg(v)} kg` : "Sin ayuda";
  if (clase === "lastre") return `Lastre máx. +${fkg(v)} kg`;
  if (clase === "seg") return `${v} s en total`;
  return `Mejor serie ${v} reps`;
}

/** Nombre de la métrica (pie de la gráfica del detalle). */
export const nombreMetrica = (clase) =>
  ({ rm: "1RM est.", ayuda: "Ayuda mínima", lastre: "Lastre máximo", seg: "Segundos totales" }[clase] || "Mejor serie (reps)");

/** Unidad corta para los ejes de la gráfica. */
export const unidadDe = (clase) => (clase === "seg" ? "s" : clase === "reps" ? "reps" : "kg");

const QUE = { rm: "kg de 1RM est.", ayuda: "kg de ayuda", lastre: "kg de lastre", reps: "reps en la mejor serie", seg: "s en total" };

/**
 * Cambio desde la primera sesión. cls: "up" (mejoró), "down" (empeoró) o "".
 */
export function tendencia(clase, sesiones, hoy) {
  if (sesiones.length < 2) return { txt: "Primera sesión", cls: "" };
  const p = sesiones[0], u = sesiones[sesiones.length - 1];
  const d = valorDe(clase, u.series) - valorDe(clase, p.series);
  const desde = `desde el ${fechaTabla(p.fecha, hoy)}`;
  if (!signo(d)) return { txt: `Igual que el ${fechaTabla(p.fecha, hoy)}`, cls: "" };
  const mejor = menorEsMejor(clase) ? d < 0 : d > 0;
  const n = clase === "rm" || clase === "ayuda" || clase === "lastre" ? fkg(Math.abs(d)) : String(Math.abs(d));
  return { txt: `${d > 0 ? "+" : "−"}${n} ${QUE[clase]} ${desde}`, cls: mejor ? "up" : "down" };
}

// ---------- Resumen de la semana y tarjetas ----------

/** Días previstos por semana (de semanaTipo; si no hay, todos los días de la rutina). */
export function previstosDe(rutina) {
  const ids = new Set((rutina?.dias || []).map((d) => d.id));
  return (rutina?.semanaTipo || []).filter((x) => ids.has(x)).length || ids.size;
}

/** Posición de cada bloque en la rutina: bloqueId → [día, bloque]. */
function posiciones(rutina) {
  const pos = new Map();
  (rutina?.dias || []).forEach((d, i) => (d.bloques || []).forEach((b, j) => pos.set(b.id, [i, j])));
  return pos;
}

/** ¿El registro es de esta rutina? (los viejos sin rutinaId cuentan como de esta) */
const deRutina = (r, rutina) => !r.rutinaId || r.rutinaId === rutina?.id;

/**
 * Todo lo que muestra Progreso → Yo.
 * @param {object} op
 * @param {Iterable} op.registros  registros de la persona
 * @param {Map} op.ejercicios      librería (id → ejercicio)
 * @param {object} op.rutina       rutina actual (dias, semanaTipo)
 * @param {string} op.hoy          "AAAA-MM-DD"
 * @param {Set} [op.descarga]      ids de fases de descarga (H8): esas sesiones no cuentan para "mejoró" ni la tendencia
 */
export function progresoDe({ registros, ejercicios, rutina, hoy, descarga = null }) {
  const lista = [...registros];
  const { ini, fin } = semanaDe(hoy);
  const enSemana = (f) => f >= ini && f <= fin;

  // Semana: sesiones (fechas distintas), series y días de la rutina hechos.
  const fechas = new Set(), dias = new Set();
  let series = 0;
  for (const r of lista) {
    if (!enSemana(r.fecha)) continue;
    const v = seriesValidas(r.series, tipoDe(ejercicios.get(r.ejercicioId)));
    if (!v.length) continue;
    fechas.add(r.fecha);
    series += v.length;
    if (r.diaId && deRutina(r, rutina)) dias.add(r.diaId);
  }

  // Mejoraron: la última sesión de la semana de cada ejercicio frente a la anterior.
  const sesiones = sesionesPorEjercicio(lista, ejercicios, descarga);
  const { mejoraron, comparados } = mejoraronEn(sesiones, ejercicios, ini, fin);

  const previstos = previstosDe(rutina);

  // Tarjetas, en el orden de la rutina (día y bloque) y después el resto.
  const pos = posiciones(rutina);
  const tarjetas = [...sesiones].map(([id, ss]) => {
    const e = ejercicios.get(id) || null;
    const tipo = tipoDe(e);
    const cuentan = sesionesQueCuentan(ss); // sin las de descarga (H8)
    const clase = claseDe(tipo, cuentan);
    let orden = null;
    for (const s of ss) for (const r of s.registros) {
      const p = deRutina(r, rutina) ? pos.get(r.bloqueId) : null;
      if (p && (!orden || p[0] < orden[0] || (p[0] === orden[0] && p[1] < orden[1]))) orden = p;
    }
    const diasEj = new Set();
    ss.forEach((s) => s.registros.forEach((r) => { if (r.diaId && deRutina(r, rutina)) diasEj.add(r.diaId); }));
    const ultima = ss[ss.length - 1];
    const ultimaCuenta = cuentan[cuentan.length - 1];
    return {
      id, e, tipo, clase, sesiones: ss, cuentan, ultima, orden,
      nombre: e?.nombre || id.replace(/-/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es")),
      dias: (rutina?.dias || []).filter((d) => diasEj.has(d.id)).map((d) => d.id),
      valores: cuentan.map((s) => valorDe(clase, s.series)),
      metrica: textoMetrica(clase, valorDe(clase, ultimaCuenta.series)),
      tendencia: tendencia(clase, cuentan, hoy)
    };
  }).sort((a, b) => {
    if (a.orden && b.orden) return a.orden[0] - b.orden[0] || a.orden[1] - b.orden[1] || a.nombre.localeCompare(b.nombre, "es");
    if (a.orden || b.orden) return a.orden ? -1 : 1;
    return a.nombre.localeCompare(b.nombre, "es");
  });

  return {
    semana: { ini, fin, sesiones: fechas.size, previstos, series, mejoraron, comparados, dias },
    tarjetas
  };
}
