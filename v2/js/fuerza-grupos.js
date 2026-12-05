// Fuerza por grupo muscular (H11, F-17): datos del gráfico de araña y de los
// puntos de fuerza. Solo lógica: sin pantalla y sin Firebase (se puede probar
// con Node: tests/fuerza-grupos.test.mjs).
//
// Todo son ESTIMACIONES sobre los kg equivalentes del H10 (fuerza.js):
//   kgEstimado  = el mayor kg equivalente del grupo en la ventana (puntos.ventanaDias)
//   maximo      = (H11.1) la serie más pesada anotada en CUALQUIER ejercicio del grupo
//                 (carga total × multiplicador), con su ejercicio y su fecha
//   progreso %  = (H11.1) cada ejercicio comparado SOLO consigo mismo (peso máximo o
//                 1RM estimado); el grupo es el promedio de sus ejercicios comparables
//   volumen     = series válidas por semana: directas + (H11.1) indirectas × 0,5
//   ranking     = kgEstimado ÷ el mayor del grupo × 100
//   puntos      = 100 × (kgEq ÷ peso^exp) ÷ (referencia × pesoRef ÷ pesoRef^exp)
// Grupo de un ejercicio = el grupo de su musculoPrincipal en config/musculos.
// Los secundarios NO cuentan para la fuerza (sí, a la mitad, en el volumen).
// Ejercicios sin equivalencia en config/fuerza (peso corporal, lastrados,
// asistidos, tiempo) quedan fuera de Kg, Ranking y Puntos.
// (H11.1) Región = config/musculos.regiones; cada grupo trae su `region`. La
// vista simple del gráfico agrupa los valores por región (funciones *Region).
import { e1rmRegistro, kgEquivalentes, confianzaDe, datosDe, cuentaParaCalcular, nivelMin, fuerzaValida } from "./fuerza.js";
import { cargaTotal } from "./carga.js";
import { seriesValidas, tipoDe, seriesQueCuentan, conSeriesQueCuentan } from "./registro.js";
import { semanaDe } from "./progreso.js";
import { resumenCuerpo, ultimoPeso } from "./cuerpo.js";

const VENTANA_DEF = 56;          // días de la ventana de fuerza si config/fuerza no la trae
const RECIENTE = 28;             // "últimas 4 semanas" del progreso
const PESO_VIEJO = 56;           // un peso de hace más de 8 semanas: se sugiere actualizarlo
const PESO_CONF_DEF = { alta: 1, media: 0.7, baja: 0.4 };
const VOLUMEN_DEF = { indirectas: 0.5, minimo: 4, rango: [10, 20] };

/**
 * Forma de contar el volumen (config/musculos.volumen, H11.1). Si falta o no es
 * válida: indirectas 0,5, mínimo 4 y rango 10–20.
 */
export function volumenConfig(v) {
  const num = (x, a, b) => typeof x === "number" && Number.isFinite(x) && x >= a && x <= b;
  const ind = num(v?.indirectas, 0, 1) ? v.indirectas : VOLUMEN_DEF.indirectas;
  const rangoOk = Array.isArray(v?.rango) && v.rango.length === 2 && num(v.rango[0], 0, 100) && num(v.rango[1], 0, 100) && v.rango[0] < v.rango[1];
  const rango = rangoOk ? [v.rango[0], v.rango[1]] : [...VOLUMEN_DEF.rango];
  const minimo = num(v?.minimo, 0, 50) && v.minimo <= rango[0] ? v.minimo : Math.min(VOLUMEN_DEF.minimo, rango[0]);
  return { indirectas: ind, minimo, rango };
}

/** Lo justo de un registro para abrirlo después ("Ver registro"). */
export const refDe = (r) => ({ id: r?.id ?? null, fecha: r?.fecha ?? null, diaId: r?.diaId ?? null, rutinaId: r?.rutinaId ?? null });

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
 * Registros de fuerza utilizables: un candidato por registro con alguna serie
 * con peso. `kgEq` es null si no hay series de 1 a 12 reps (no sirve para el
 * 1RM, pero sí para el peso máximo).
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
    const conPeso = Array.isArray(r.series) && seriesQueCuentan(r.series).some((s) => s && s.kg > 0 && s.reps > 0);
    if (!(kgEq > 0) && !conPeso) continue;
    out.push({ r, id: r.ejercicioId, ej, d, g, dia, kgEq: kgEq > 0 ? kgEq : null, x: e1rmRegistro(r, ej, equipo), equipo, cuenta: cuentaParaCalcular(r, sinFallo) });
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
  const r = conSeriesQueCuentan(c.r); // H13: sin los calentamientos
  const total = cargaTotal(r, c.equipo, c.ej);
  let mejor = null;
  (total.series || []).forEach((s, i) => {
    if (!s || !(s.reps > 0) || !(s.kg > 0)) return;
    const kg = s.kg * c.d.multiplicador;
    if (!mejor || kg > mejor.kgReal) mejor = { kgReal: kg, kg: r.series[i]?.kg > 0 ? r.series[i].kg : 0, reps: s.reps, fecha: c.r.fecha };
  });
  return mejor;
}

/**
 * kgEstimado (1RM en kg equivalentes) y peso máximo por grupo muscular, dentro
 * de la ventana de fuerza.
 *   kgEstimado: solo registros de fases cerca del fallo (si no hay, los otros con `aprox`).
 *   maximo (H11.1): la serie más pesada anotada en cualquier ejercicio del grupo
 *     (carga total × multiplicador), de cualquier fase: es un dato real. Ya no
 *     tiene que salir del mismo ejercicio que el estimado.
 * `kgReal` y `serieReal` quedan como alias de `maximo`.
 * @returns {Map<string, {kgEstimado, ejercicioId, fecha, serie: {kg, reps}, registro, aprox,
 *   maximo: {kg, ejercicioId, kgAnotado, reps, fecha, registro, multiplicador}|null, kgReal, serieReal}>}
 */
export function fuerzaPorGrupo(op) {
  const out = new Map();
  if (!fuerzaValida(op.fuerza) || !op.hoy) return out;
  const desde = aDia(op.hoy) - ventanaDe(op.fuerza) + 1;
  const cands = candidatos(op).filter((c) => c.dia >= desde);
  const maximos = new Map();
  for (const c of cands) {
    const s = serieMasPesada(c);
    if (!s) continue;
    const p = maximos.get(c.g);
    if (!p || s.kgReal > p.kg || (s.kgReal === p.kg && (s.reps > p.reps || (s.reps === p.reps && c.dia > p.dia)))) {
      maximos.set(c.g, { kg: s.kgReal, ejercicioId: c.id, kgAnotado: s.kg, reps: s.reps, fecha: c.r.fecha, registro: refDe(c.r), multiplicador: c.d.multiplicador, dia: c.dia });
    }
  }
  const grupos = new Set([...cands.map((c) => c.g)]);
  const est = porGrupo(cands.filter((c) => c.kgEq > 0));
  for (const g of grupos) {
    const mx = maximos.get(g) || null;
    const e = est.get(g);
    const b = e ? mejorDe(e.lista) : null;
    if (!b && !mx) continue;
    if (mx) delete mx.dia;
    out.set(g, {
      kgEstimado: b ? b.kgEq : null, ejercicioId: b ? b.id : null, fecha: b ? b.r.fecha : null,
      serie: b?.x ? { kg: b.x.kg, reps: b.x.reps } : null, registro: b ? refDe(b.r) : null, aprox: e ? e.aprox : false,
      maximo: mx, kgReal: mx ? mx.kg : null, serieReal: mx ? { kgReal: mx.kg, kg: mx.kgAnotado, reps: mx.reps, fecha: mx.fecha } : null
    });
  }
  return out;
}

/** Serie destacada de un registro de peso con la carga TOTAL: la más pesada o la de mejor 1RM (1–12 reps). */
function serieDestacada(r, ej, equipo, modo) {
  const total = cargaTotal(conSeriesQueCuentan(r), equipo, ej); // H13: sin los calentamientos
  let mejor = null;
  for (const s of total.series || []) {
    if (!s || !(s.kg > 0) || !(s.reps > 0)) continue;
    if (modo === "estimado") {
      if (s.reps > 12) continue;
      const v = s.kg * (1 + s.reps / 30);
      if (!mejor || v > mejor.v) mejor = { v, kg: s.kg, reps: s.reps };
    } else if (!mejor || s.kg > mejor.kg || (s.kg === mejor.kg && s.reps > mejor.reps)) mejor = { v: s.kg, kg: s.kg, reps: s.reps };
  }
  return mejor;
}

const mejorVal = (l) => l.reduce((a, c) => (!a || c.val.v > a.val.v || (c.val.v === a.val.v && (c.val.reps > a.val.reps || (c.val.reps === a.val.reps && c.dia > a.dia))) ? c : a), null);
const igual = (a, b) => Math.abs(a - b) < 1e-9;

/**
 * Progreso por ejercicio (H11.1): cada ejercicio se compara SOLO consigo mismo,
 * sin equivalencias entre ejercicios. Para cualquier ejercicio de peso (no hace
 * falta config/fuerza).
 *   modo "maximo":   serie más pesada (carga total) reciente ÷ la de la base − 1;
 *                    si el peso es el mismo, `masReps` = reps de más con ese peso
 *   modo "estimado": mejor 1RM estimado reciente ÷ el de la base − 1
 *   reciente = últimas 4 semanas; base "inicio" = las primeras 4 semanas con
 *   registros de ESE ejercicio (sin pisar las recientes); base "8sem" = semanas 5 a 8.
 * Sin registros de fases sin fallo; si el ejercicio solo tiene de esas, se usan con `aprox`.
 * Por grupo: promedio de sus ejercicios comparables (con base y con recientes).
 * Un grupo con registros de peso pero sin ejercicios comparables queda con pct null.
 * @returns {Map<string, {pct: number|null, aprox, ejercicios: Array<{id, pct, aprox, masReps,
 *   base: {kg, reps, fecha, registro}, reciente: {kg, reps, fecha, registro}}>}>}
 */
export function progresoPorEjercicio({ base = "inicio", modo = "maximo", registros, ejercicios, musculos, equipoDe = () => undefined, sinFallo = null, hoy }) {
  const out = new Map();
  if (!hoy) return out;
  const fin = aDia(hoy), iniRec = fin - RECIENTE + 1, ini8 = fin - 2 * RECIENTE + 1;
  const porEj = new Map();
  for (const r of registros || []) {
    if (!r?.ejercicioId || !r.fecha) continue;
    const dia = aDia(r.fecha);
    if (!(dia <= fin)) continue;
    const ej = ejercicios?.get?.(r.ejercicioId);
    if (!ej || tipoDe(ej) !== "peso") continue;
    const g = grupoDeEjercicio(ej, musculos);
    if (!g) continue;
    const val = serieDestacada(r, ej, equipoDe(r.ejercicioId), modo);
    if (!val) continue;
    if (!porEj.has(r.ejercicioId)) porEj.set(r.ejercicioId, { g, lista: [] });
    porEj.get(r.ejercicioId).lista.push({ r, dia, val, cuenta: cuentaParaCalcular(r, sinFallo) });
  }
  const punto = (c) => ({ kg: c.val.kg, reps: c.val.reps, fecha: c.r.fecha, registro: refDe(c.r) });
  for (const [id, x] of porEj) {
    if (base === "8sem" && !x.lista.some((c) => c.dia >= ini8)) continue;
    if (!out.has(x.g)) out.set(x.g, { pct: null, aprox: false, ejercicios: [] });
    const buenos = x.lista.filter((c) => c.cuenta);
    const lista = buenos.length ? buenos : x.lista;
    const aprox = !buenos.length;
    const rec = mejorVal(lista.filter((c) => c.dia >= iniRec));
    if (!rec) continue;
    let a, b;
    if (base === "8sem") { a = ini8; b = iniRec - 1; }
    else {
      a = Math.min(...lista.map((c) => c.dia));
      b = Math.min(a + RECIENTE - 1, iniRec - 1);
    }
    if (b < a) continue;
    const bas = mejorVal(lista.filter((c) => c.dia >= a && c.dia <= b));
    if (!bas) continue;
    const masReps = modo === "maximo" && igual(rec.val.kg, bas.val.kg) ? rec.val.reps - bas.val.reps : 0;
    out.get(x.g).ejercicios.push({ id, pct: (rec.val.v / bas.val.v - 1) * 100, aprox, masReps, base: punto(bas), reciente: punto(rec) });
  }
  for (const x of out.values()) {
    if (!x.ejercicios.length) continue;
    x.pct = x.ejercicios.reduce((s, e) => s + e.pct, 0) / x.ejercicios.length;
    x.aprox = x.ejercicios.some((e) => e.aprox);
  }
  return out;
}

/**
 * Series válidas por grupo entre dos fechas "AAAA-MM-DD" (incluidas).
 * (H11.1) total = directas + `factor` × indirectas; indirectas = series de
 * ejercicios que tienen ese grupo como secundario (musculosSecundarios), sin
 * contar dos veces el grupo principal. Con factor 0, solo directas.
 * @returns {Map<string, {total, directas, indirectas}>} solo los grupos con total > 0
 */
export function seriesPorGrupo({ registros, ejercicios, musculos, desde, hasta, factor = VOLUMEN_DEF.indirectas }) {
  const m = new Map();
  const sumar = (g, k, n) => {
    if (!m.has(g)) m.set(g, { total: 0, directas: 0, indirectas: 0 });
    m.get(g)[k] += n;
  };
  for (const r of registros || []) {
    if (!r?.fecha || r.fecha < desde || r.fecha > hasta) continue;
    const ej = ejercicios?.get?.(r.ejercicioId);
    if (!ej) continue;
    const n = seriesValidas(r.series, tipoDe(ej)).length;
    if (!n) continue;
    const g = grupoDeEjercicio(ej, musculos);
    if (g) sumar(g, "directas", n);
    const sec = new Set();
    for (const id of Array.isArray(ej.musculosSecundarios) ? ej.musculosSecundarios : []) {
      const gs = musculos?.get?.(id)?.grupo;
      if (gs && gs !== g) sec.add(gs);
    }
    for (const gs of sec) sumar(gs, "indirectas", n);
  }
  const out = new Map();
  for (const [g, x] of m) {
    const total = x.directas + factor * x.indirectas;
    if (total > 0) out.set(g, { ...x, total });
  }
  return out;
}

const restar = (fecha, dias) => {
  const [a, m, d] = String(fecha).split("-").map(Number);
  const x = new Date(a, m - 1, d - dias);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

/**
 * Volumen: series por semana de cada grupo (directas + indirectas × factor),
 * promedio de las 4 semanas completas (lunes a domingo) anteriores a la actual.
 * @returns {Map<string, {porSemana, total, directas, indirectas}>} solo los grupos con alguna serie
 */
export function volumenPorGrupo({ registros, ejercicios, musculos, hoy, factor = VOLUMEN_DEF.indirectas }) {
  const ini = semanaDe(hoy).ini;
  const m = seriesPorGrupo({ registros, ejercicios, musculos, desde: restar(ini, 28), hasta: restar(ini, 1), factor });
  const out = new Map();
  for (const [g, x] of m) out.set(g, { ...x, porSemana: x.total / 4 });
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
  const cands = candidatos(op).filter((c) => c.dia >= desde && c.kgEq > 0);
  for (const [g, { lista, aprox }] of porGrupo(cands)) {
    const porFam = new Map(); // familia → {puntos, conf, id, kgEq}
    for (const c of lista) {
      const ref = referenciaDe(f.puntos, c.d.familia, sexo);
      const p = puntosEjercicio(c.kgEq, peso, sexo, f.puntos, c.d.familia);
      if (!ref || !(p >= 0)) continue;
      const prev = porFam.get(c.d.familia);
      if (!prev || p > prev.puntos) {
        porFam.set(c.d.familia, { puntos: p, conf: nivelMin(confianzaDe(f, op.calibrada, c.id), ref.confianza), id: c.id, kgEq: c.kgEq, registro: refDe(c.r), serie: c.x ? { kg: c.x.kg, reps: c.x.reps } : null });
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
      ejercicioId: mejor.id, kgEq: mejor.kgEq, puntosEjercicio: mejor.puntos, registro: mejor.registro, serie: mejor.serie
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

// ---------- Regiones del cuerpo (H11.1): vista simple del gráfico ----------

/**
 * Regiones de config/musculos con sus grupos, en el orden de `regiones`.
 * Un grupo cuya región no existe (o no trae) forma una región propia con su
 * nombre, para que sus datos no desaparezcan. Sin regiones → [] (solo existe
 * la vista detallada).
 * @returns {Array<{id, nombre, grupos: string[]}>}
 */
export function regionesDe(regiones, grupos) {
  if (!Array.isArray(regiones) || !regiones.length) return [];
  const out = regiones.filter((r) => r?.id).map((r) => ({ id: r.id, nombre: r.nombre || r.id, grupos: [] }));
  const porId = new Map(out.map((r) => [r.id, r]));
  for (const g of Array.isArray(grupos) ? grupos : []) {
    if (!g?.id) continue;
    const r = porId.get(g.region);
    if (r) r.grupos.push(g.id);
    else if (!porId.has(g.id)) { const p = { id: g.id, nombre: g.nombre || g.id, grupos: [g.id] }; out.push(p); porId.set(g.id, p); }
  }
  return out.filter((r) => r.grupos.length);
}

/** Vistas del gráfico que existen: "simple" solo si hay regiones. */
export const nivelesDisponibles = (regiones) => (Array.isArray(regiones) && regiones.length ? ["simple", "detallada"] : ["detallada"]);

/** Aplica `fn(entradas de sus grupos)` a cada región; devuelve Map región → valor (sin las vacías). */
export function porRegion(mapa, regiones, fn) {
  const out = new Map();
  for (const r of regiones || []) {
    const l = r.grupos.filter((g) => mapa?.has?.(g)).map((g) => ({ g, x: mapa.get(g) }));
    if (!l.length) continue;
    const v = fn(l, r);
    if (v) out.set(r.id, v);
  }
  return out;
}

/**
 * Kg de una región = el MAYOR de sus grupos, por separado para el 1RM estimado y
 * el peso máximo (cada uno con su ejercicio y su grupo).
 * @param {Array<{g, x}>} l  grupos de la región con su entrada de fuerzaPorGrupo
 */
export function kgRegion(l) {
  let est = null, mx = null;
  for (const { g, x } of l) {
    if (x.kgEstimado > 0 && (!est || x.kgEstimado > est.x.kgEstimado)) est = { g, x };
    if (x.maximo?.kg > 0 && (!mx || x.maximo.kg > mx.x.maximo.kg)) mx = { g, x };
  }
  if (!est && !mx) return null;
  const e = est?.x;
  return {
    kgEstimado: e ? e.kgEstimado : null, ejercicioId: e ? e.ejercicioId : null, fecha: e ? e.fecha : null, serie: e ? e.serie : null,
    registro: e ? e.registro : null, aprox: e ? e.aprox : false, grupo: est?.g ?? null,
    maximo: mx ? mx.x.maximo : null, kgReal: mx ? mx.x.maximo.kg : null, serieReal: mx ? mx.x.serieReal : null, grupoMaximo: mx?.g ?? null
  };
}

/** Progreso de una región = promedio de TODOS sus ejercicios comparables (no de los grupos). */
export function progresoRegion(l) {
  const ejercicios = l.flatMap(({ g, x }) => x.ejercicios.map((e) => ({ ...e, grupo: g })));
  if (!ejercicios.length) return { pct: null, aprox: false, ejercicios: [] };
  return { pct: ejercicios.reduce((s, e) => s + e.pct, 0) / ejercicios.length, aprox: ejercicios.some((e) => e.aprox), ejercicios };
}

/** Volumen de una región = promedio por grupo de los grupos entrenados (con series en las 4 semanas). */
export function volumenRegion(l) {
  const con = l.filter(({ x }) => x.total > 0);
  if (!con.length) return null;
  const suma = (k) => con.reduce((s, { x }) => s + (x[k] || 0), 0);
  return { porSemana: suma("porSemana") / con.length, total: suma("total"), directas: suma("directas"), indirectas: suma("indirectas"), grupos: con.length };
}

/** Puntos de una región = promedio de los puntos de sus grupos con datos (fuente: el mejor ejercicio). */
export function puntosRegion(l, niveles) {
  const con = l.filter(({ x }) => x.puntos >= 0);
  if (!con.length) return null;
  const puntos = con.reduce((s, { x }) => s + x.puntos, 0) / con.length;
  const mejor = con.reduce((a, c) => (!a || (c.x.puntosEjercicio ?? c.x.puntos) > (a.x.puntosEjercicio ?? a.x.puntos) ? c : a), null).x;
  return {
    puntos, nivel: nivelDe(puntos, niveles), aprox: con.every(({ x }) => x.aprox), grupos: con.length,
    ejercicioId: mejor.ejercicioId ?? null, kgEq: mejor.kgEq ?? null, puntosEjercicio: mejor.puntosEjercicio ?? null,
    registro: mejor.registro ?? null, serie: mejor.serie ?? null
  };
}
