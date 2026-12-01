// Fuerza por grupo muscular (H11, F-17): datos del gráfico de araña y de los
// puntos de fuerza. Solo lógica: sin pantalla y sin Firebase (se puede probar
// con Node: tests/fuerza-grupos.test.mjs).
//
// Todo son ESTIMACIONES sobre los kg equivalentes del H10 (fuerza.js):
//   kgEstimado  = el mayor kg equivalente del grupo en la ventana (puntos.ventanaDias)
//   kgReal      = la serie más pesada de ESE MISMO ejercicio (carga total × multiplicador)
//   progreso %  = mejor kg equivalente de las últimas 4 semanas frente a una base
//   volumen     = series válidas por semana (solo directas: grupo del músculo principal)
//   ranking     = kgEstimado ÷ el mayor del grupo × 100
//   puntos      = 100 × (kgEq ÷ peso^exp) ÷ (referencia × pesoRef ÷ pesoRef^exp)
// Grupo de un ejercicio = el grupo de su musculoPrincipal en config/musculos.
// Los secundarios NO cuentan para la fuerza. Ejercicios sin equivalencia en
// config/fuerza (peso corporal, lastrados, asistidos, tiempo) quedan fuera de
// la fuerza, pero sí cuentan en el volumen.
import { e1rmRegistro, kgEquivalentes, confianzaDe, datosDe, cuentaParaCalcular, nivelMin, fuerzaValida } from "./fuerza.js";
import { cargaTotal, usaPesoBase } from "./carga.js";
import { seriesValidas, tipoDe } from "./registro.js";
import { semanaDe } from "./progreso.js";
import { resumenCuerpo, ultimoPeso } from "./cuerpo.js";

const VENTANA_DEF = 56;          // días de la ventana de fuerza si config/fuerza no la trae
const RECIENTE = 28;             // "últimas 4 semanas" del progreso
const PESO_VIEJO = 56;           // un peso de hace más de 8 semanas: se sugiere actualizarlo
const PESO_CONF_DEF = { alta: 1, media: 0.7, baja: 0.4 };

const aDia = (s) => {
  const [a, m, d] = String(s).split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};

/** Grupo muscular de un ejercicio (el de su músculo principal) o null. */
export const grupoDeEjercicio = (e, musculos) => musculos?.get?.(e?.musculoPrincipal)?.grupo ?? null;

/** ¿config/fuerza trae un bloque `puntos` utilizable? */
export function puntosValidos(f) {
  const p = f?.puntos;
  return fuerzaValida(f) && !!p && typeof p === "object" && Number(p.exponente) > 0 &&
    Number(p.pesoReferencia?.hombre) > 0 && Number(p.pesoReferencia?.mujer) > 0 &&
    !!p.referencias && typeof p.referencias === "object" && Array.isArray(p.niveles) && p.niveles.length > 0;
}

/** Días de la ventana de fuerza (puntos.ventanaDias; si falta, 56). */
export const ventanaDe = (f) => (Number.isInteger(f?.puntos?.ventanaDias) && f.puntos.ventanaDias > 0 ? f.puntos.ventanaDias : VENTANA_DEF);

/**
 * Registros de fuerza utilizables: un candidato por registro con kg equivalentes.
 * @returns {Array<{r, id, ej, d, g, dia, kgEq, x, cuenta}>}
 */
function candidatos({ registros, ejercicios, musculos, equipoDe = () => undefined, fuerza, calibrada = null, sinFallo = null, hoy }) {
  const out = [];
  if (!fuerzaValida(fuerza) || !hoy) return out;
  const fin = aDia(hoy);
  for (const r of registros || []) {
    if (!r?.ejercicioId || !r.fecha) continue;
    const dia = aDia(r.fecha);
    if (!(dia <= fin)) continue;
    const d = datosDe(fuerza, r.ejercicioId);
    const ej = ejercicios?.get?.(r.ejercicioId);
    if (!d || !ej) continue;
    const g = grupoDeEjercicio(ej, musculos);
    if (!g) continue;
    const equipo = equipoDe(r.ejercicioId);
    const kgEq = kgEquivalentes(r, ej, equipo, fuerza, calibrada);
    if (!(kgEq > 0)) continue;
    out.push({ r, id: r.ejercicioId, ej, d, g, dia, kgEq, x: e1rmRegistro(r, ej, equipo), equipo, cuenta: cuentaParaCalcular(r, sinFallo) });
  }
  return out;
}

/**
 * Agrupa por grupo muscular. En cada grupo se usan solo los registros de fases
 * cerca del fallo; si el grupo solo tiene de adaptación o descarga, esos, con
 * `aprox: true` (se muestra "≈").
 */
function porGrupo(cands) {
  const m = new Map();
  for (const c of cands) {
    if (!m.has(c.g)) m.set(c.g, []);
    m.get(c.g).push(c);
  }
  const out = new Map();
  for (const [g, l] of m) {
    const buenos = l.filter((c) => c.cuenta);
    out.set(g, buenos.length ? { lista: buenos, aprox: false } : { lista: l, aprox: true });
  }
  return out;
}

const mejorDe = (l) => l.reduce((a, c) => (!a || c.kgEq > a.kgEq || (c.kgEq === a.kgEq && c.dia > a.dia) ? c : a), null);

/** Serie más pesada (carga total × multiplicador) de un registro de peso. */
function serieMasPesada(c) {
  const total = usaPesoBase(c.ej) ? cargaTotal(c.r, c.equipo) : c.r;
  let mejor = null;
  (total.series || []).forEach((s, i) => {
    if (!s || !(s.reps > 0) || !(s.kg > 0)) return;
    const kg = s.kg * c.d.multiplicador;
    if (!mejor || kg > mejor.kgReal) mejor = { kgReal: kg, kg: c.r.series[i]?.kg > 0 ? c.r.series[i].kg : 0, reps: s.reps, fecha: c.r.fecha };
  });
  return mejor;
}

/**
 * kgEstimado y kgReal por grupo muscular, dentro de la ventana de fuerza.
 * @returns {Map<string, {kgEstimado, ejercicioId, fecha, serie: {kg, reps}, kgReal, serieReal, aprox}>}
 */
export function fuerzaPorGrupo(op) {
  const out = new Map();
  if (!fuerzaValida(op.fuerza) || !op.hoy) return out;
  const desde = aDia(op.hoy) - ventanaDe(op.fuerza) + 1;
  const cands = candidatos(op).filter((c) => c.dia >= desde);
  for (const [g, { lista, aprox }] of porGrupo(cands)) {
    const b = mejorDe(lista);
    if (!b) continue;
    // El real sale del MISMO ejercicio que el estimado.
    let real = null;
    for (const c of lista) {
      if (c.id !== b.id) continue;
      const s = serieMasPesada(c);
      if (s && (!real || s.kgReal > real.kgReal)) real = s;
    }
    out.set(g, {
      kgEstimado: b.kgEq, ejercicioId: b.id, fecha: b.r.fecha,
      serie: b.x ? { kg: b.x.kg, reps: b.x.reps } : null,
      kgReal: real ? real.kgReal : null, serieReal: real, aprox
    });
  }
  return out;
}

/**
 * Progreso % por grupo: mejor kg equivalente de las últimas 4 semanas frente
 * al mejor de una base.
 *   base "inicio": las primeras 4 semanas con registros de ese grupo (sin pisar
 *                  las 4 recientes)
 *   base "8sem":   las semanas 5 a 8 hacia atrás
 * Sin base o sin datos recientes, el grupo no aparece (eje vacío).
 * @returns {Map<string, {pct, reciente, base, ejercicioId, ejercicioBase, aprox}>}
 */
export function progresoPorGrupo({ base = "inicio", ...op }) {
  const out = new Map();
  if (!fuerzaValida(op.fuerza) || !op.hoy) return out;
  const fin = aDia(op.hoy), iniReciente = fin - RECIENTE + 1;
  for (const [g, { lista, aprox }] of porGrupo(candidatos(op))) {
    const rec = mejorDe(lista.filter((c) => c.dia >= iniReciente));
    if (!rec) continue;
    let a, b;
    if (base === "8sem") { a = fin - 2 * RECIENTE + 1; b = iniReciente - 1; }
    else {
      a = Math.min(...lista.map((c) => c.dia));
      b = Math.min(a + RECIENTE - 1, iniReciente - 1);
    }
    if (b < a) continue;
    const bas = mejorDe(lista.filter((c) => c.dia >= a && c.dia <= b));
    if (!bas) continue;
    out.set(g, {
      pct: (rec.kgEq / bas.kgEq - 1) * 100, reciente: rec.kgEq, base: bas.kgEq,
      ejercicioId: rec.id, ejercicioBase: bas.id, aprox
    });
  }
  return out;
}

/**
 * Series válidas por grupo (solo directas) entre dos fechas "AAAA-MM-DD" (incluidas).
 * @returns {Map<string, number>}
 */
export function seriesPorGrupo({ registros, ejercicios, musculos, desde, hasta }) {
  const out = new Map();
  for (const r of registros || []) {
    if (!r?.fecha || r.fecha < desde || r.fecha > hasta) continue;
    const ej = ejercicios?.get?.(r.ejercicioId);
    const g = grupoDeEjercicio(ej, musculos);
    if (!g) continue;
    const n = seriesValidas(r.series, tipoDe(ej)).length;
    if (n) out.set(g, (out.get(g) || 0) + n);
  }
  return out;
}

const restar = (fecha, dias) => {
  const [a, m, d] = String(fecha).split("-").map(Number);
  const x = new Date(a, m - 1, d - dias);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

/**
 * Volumen: series válidas por semana de cada grupo (directas), promedio de las
 * 4 semanas completas (lunes a domingo) anteriores a la actual.
 * @returns {Map<string, {porSemana, total}>} solo los grupos con alguna serie
 */
export function volumenPorGrupo({ registros, ejercicios, musculos, hoy }) {
  const ini = semanaDe(hoy).ini;
  const m = seriesPorGrupo({ registros, ejercicios, musculos, desde: restar(ini, 28), hasta: restar(ini, 1) });
  const out = new Map();
  for (const [g, total] of m) out.set(g, { porSemana: total / 4, total });
  return out;
}

/**
 * Ranking del grupo: kgEstimado de cada miembro ÷ el mayor del grupo en ese eje × 100.
 * @param {Map<string, Map<string, number>>} porMiembro uid → (grupo muscular → kgEstimado)
 * @returns {Map<string, Map<string, number>>} uid → (grupo muscular → 0–100)
 */
export function rankingGrupo(porMiembro) {
  const max = new Map();
  for (const m of porMiembro.values()) for (const [g, v] of m) if (v > 0 && v > (max.get(g) || 0)) max.set(g, v);
  const out = new Map();
  for (const [uid, m] of porMiembro) {
    const r = new Map();
    for (const [g, v] of m) if (v > 0 && max.get(g) > 0) r.set(g, (v / max.get(g)) * 100);
    out.set(uid, r);
  }
  return out;
}

/**
 * Peso corporal para los puntos: el promedio de esta semana o, si no hay, el
 * último peso anotado (`viejo` = de hace más de 8 semanas).
 * @returns {{kg, fecha, semana: boolean, viejo: boolean}|null}
 */
export function pesoCorporal(medidas, hoy) {
  const esta = resumenCuerpo(medidas || [], hoy).esta;
  if (esta?.prom > 0) return { kg: esta.prom, fecha: esta.ini, semana: true, viejo: false };
  const u = ultimoPeso(medidas || []);
  if (!u) return null;
  return { kg: u.pesoKg, fecha: u.fecha, semana: false, viejo: aDia(hoy) - aDia(u.fecha) > PESO_VIEJO };
}

const conSexo = (s) => s === "hombre" || s === "mujer";

/**
 * Denominador de los puntos para una familia: referencia × pesoRef ÷ pesoRef^exp.
 * Sin sexo (o "Prefiero no decir"): promedio de hombre y mujer.
 * @returns {{den, confianza, sinSexo}|null}
 */
export function referenciaDe(puntos, familia, sexo) {
  const ref = puntos?.referencias?.[familia];
  const exp = Number(puntos?.exponente);
  if (!ref || !(exp > 0)) return null;
  const norm = (k) => {
    const r = Number(ref[k]), pr = Number(puntos.pesoReferencia?.[k]);
    return r > 0 && pr > 0 ? (r * pr) / Math.pow(pr, exp) : null;
  };
  let den;
  if (conSexo(sexo)) den = norm(sexo);
  else {
    const h = norm("hombre"), m = norm("mujer");
    den = h && m ? (h + m) / 2 : null;
  }
  if (!(den > 0)) return null;
  return { den, confianza: ["alta", "media", "baja"].includes(ref.confianza) ? ref.confianza : "baja", sinSexo: !conSexo(sexo) };
}

/** Puntos de un ejercicio: 100 × (kgEq ÷ peso^exp) ÷ denominador de su familia. */
export function puntosEjercicio(kgEq, peso, sexo, puntos, familia) {
  const ref = referenciaDe(puntos, familia, sexo);
  if (!ref || !(kgEq > 0) || !(peso > 0)) return null;
  return (100 * (kgEq / Math.pow(peso, Number(puntos.exponente)))) / ref.den;
}

/** Nivel según puntos.niveles (ordenados por "desde"): {id, nombre} o null. */
export function nivelDe(p, niveles) {
  if (!(p >= 0) || !Array.isArray(niveles)) return null;
  let n = null;
  for (const x of [...niveles].sort((a, b) => a.desde - b.desde)) if (p >= Number(x.desde)) n = x;
  return n ? { id: n.id, nombre: n.nombre } : null;
}

/**
 * Puntos de fuerza por grupo muscular.
 * Por ejercicio, su mejor kg equivalente en la ventana; por familia, el mejor
 * puntaje; entre familias, promedio ponderado con pesoConfianza de la
 * confianza MÁS BAJA entre la del ejercicio (calibrada) y la de la referencia.
 * "≈" si todo lo que entra es de confianza baja (o solo hay fases sin fallo).
 * @param {object} op  lo mismo que fuerzaPorGrupo, más:
 * @param {number} op.peso  peso corporal (kg)
 * @param {string|null} op.sexo  "hombre" / "mujer" / "nd" / null
 * @returns {{porGrupo: Map<string, {puntos, nivel, aprox, ejercicioId, kgEq}>, sinSexo, general: {puntos, nivel}|null}}
 */
export function puntosPorGrupo({ peso, sexo, ...op }) {
  const out = { porGrupo: new Map(), sinSexo: !conSexo(sexo), general: null };
  const f = op.fuerza;
  if (!puntosValidos(f) || !(peso > 0) || !op.hoy) return out;
  const pc = f.pesoConfianza || {};
  const pesoConf = (c) => (Number(pc[c]) >= 0 && Number(pc[c]) <= 1 ? Number(pc[c]) : PESO_CONF_DEF[c] ?? 0.4);
  const desde = aDia(op.hoy) - ventanaDe(f) + 1;
  const cands = candidatos(op).filter((c) => c.dia >= desde);
  for (const [g, { lista, aprox }] of porGrupo(cands)) {
    const porFam = new Map(); // familia → {puntos, conf, id, kgEq}
    for (const c of lista) {
      const ref = referenciaDe(f.puntos, c.d.familia, sexo);
      const p = puntosEjercicio(c.kgEq, peso, sexo, f.puntos, c.d.familia);
      if (!ref || !(p >= 0)) continue;
      const prev = porFam.get(c.d.familia);
      if (!prev || p > prev.puntos) {
        porFam.set(c.d.familia, { puntos: p, conf: nivelMin(confianzaDe(f, op.calibrada, c.id), ref.confianza), id: c.id, kgEq: c.kgEq });
      }
    }
    if (!porFam.size) continue;
    let suma = 0, pesoT = 0, mejor = null, todasBajas = true;
    for (const x of porFam.values()) {
      const w = pesoConf(x.conf);
      suma += w * x.puntos; pesoT += w;
      if (x.conf !== "baja") todasBajas = false;
      if (!mejor || x.puntos > mejor.puntos) mejor = x;
    }
    const puntos = pesoT > 0 ? suma / pesoT : mejor.puntos;
    out.porGrupo.set(g, {
      puntos, nivel: nivelDe(puntos, f.puntos.niveles), aprox: aprox || todasBajas,
      ejercicioId: mejor.id, kgEq: mejor.kgEq, puntosEjercicio: mejor.puntos
    });
  }
  if (out.porGrupo.size) {
    const vals = [...out.porGrupo.values()].map((x) => x.puntos);
    const prom = vals.reduce((a, b) => a + b, 0) / vals.length;
    out.general = { puntos: prom, nivel: nivelDe(prom, f.puntos.niveles) };
  }
  return out;
}

/**
 * Lo que se publica en fuerzaCompartida/{uid}: puntos enteros (0–1000) por
 * grupo muscular (hasta 20) y el id del nivel general. null si no hay datos.
 */
export function puntosParaCompartir(r) {
  if (!r?.porGrupo?.size || !r.general?.nivel) return null;
  const puntos = {};
  for (const [g, x] of [...r.porGrupo].slice(0, 20)) puntos[g] = Math.max(0, Math.min(1000, Math.round(x.puntos)));
  return { puntos, nivel: String(r.general.nivel.id).slice(0, 20) };
}
