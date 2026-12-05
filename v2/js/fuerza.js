// Kg equivalentes, calibración y sugerencia desde un ejercicio parecido
// (H10: F-32 y F-33). Solo lógica: sin pantalla y sin Firebase (se puede
// probar con Node: tests/fuerza.test.mjs).
//
// Los datos vienen de config/fuerza (semilla: v2/data/fuerza.json):
//   familias: {id: {ancla}}            ancla = ejercicio de peso libre de la familia
//   ejercicios: {id: {familia, ancla, multiplicador, relativa, confianza, nota}}
//     multiplicador = 2 si el peso anotado es por mancuerna o por lado; si no, 1
//     relativa      = carga real del ejercicio frente al ancla con el mismo esfuerzo
//   margenSeguridad: {alta, media, baja}  calibracion: {ventanaDias, pesoValorInicial}
//
// kgEquivalentes = e1RM (carga total) × multiplicador ÷ relativa  → kg del ancla.
// Un ejercicio que no está en fuerza.json no tiene equivalencia.
import { unoRM, seriesValidas, tipoDe, fkg, fechaCorta, conSeriesQueCuentan } from "./registro.js";
import { cargaTotal } from "./carga.js";
import { esDescarga } from "./programa.js";
import { unidadKg } from "./util.js";

export const NIVELES = ["baja", "media", "alta"];
export const NOMBRE_CONFIANZA = { alta: "Alta", media: "Media", baja: "Baja" };
const nivel = (c) => Math.max(0, NIVELES.indexOf(c)); // desconocida = baja
/** La confianza más baja de las dos. */
export const nivelMin = (a, b) => NIVELES[Math.min(nivel(a), nivel(b))];
/** Un nivel más (baja → media → alta). */
export const subirNivel = (c) => NIVELES[Math.min(NIVELES.length - 1, nivel(c) + 1)];

export const VENTANA_FUENTE = 90;      // días hacia atrás para la fuente y la calibración
const REPS_MAX = 12;                   // el e1RM solo usa series de 1 a 12 reps
const RESERVA = 2;                     // reps en reserva de la sugerencia
const LIMITES = [0.6, 1.5];            // la relativa calibrada queda entre 0,6 y 1,5 × la inicial
const PESO_GRUPO = 0.5;                // una observación de otro miembro pesa la mitad
const MIN_OBS_SUBIR = 3;               // con 3 observaciones o más, la confianza sube un nivel
const REDUCCION_DESCARGA = 0.1;        // en descarga, un 10 % menos (decisión de Pedro, H10)
const MARGEN_DEF = { alta: 0.1, media: 0.1, baja: 0.15 };

const tiene = (o, k) => !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
const aDia = (s) => {
  const [a, m, d] = String(s).split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};

/** ¿Hay datos de fuerza utilizables? */
export function fuerzaValida(f) {
  return !!f && typeof f === "object" && !!f.ejercicios && typeof f.ejercicios === "object" && !!f.familias && typeof f.familias === "object";
}

/** Datos de un ejercicio en fuerza.json (o null si no tiene equivalencia). */
export function datosDe(f, id) {
  if (!fuerzaValida(f) || !id || !tiene(f.ejercicios, id)) return null;
  const d = f.ejercicios[id];
  return d && Number(d.relativa) > 0 && (d.multiplicador === 1 || d.multiplicador === 2) && d.familia && d.ancla ? d : null;
}

/** ¿Es el ancla de su familia? */
export const esAncla = (f, id) => datosDe(f, id)?.ancla === id;

const rpeMax = (v) => {
  const ns = String(v ?? "").match(/\d+(?:[.,]\d+)?/g);
  return ns ? Math.max(...ns.map((n) => Number(n.replace(",", ".")))) : null;
};

/**
 * Fases en las que no se va cerca del fallo (no sirven para calcular): las de
 * descarga y las que piden la última serie por debajo de RPE 8 (hoy,
 * adaptación RPE 7 y descarga RPE 6). Sale de config/programa, sin ids fijos.
 */
export function fasesSinFallo(programa) {
  const out = new Set();
  for (const f of Array.isArray(programa?.fases) ? programa.fases : []) {
    if (!f?.id) continue;
    const r = rpeMax(f.rpeUltimaSerie ?? f.rpeSeries);
    if (esDescarga(f) || (r != null && r < 8)) out.add(f.id);
  }
  return out;
}

/** ¿El registro sirve para calcular? (sin fase o de una fase cerca del fallo) */
export const cuentaParaCalcular = (r, sinFallo) => !(sinFallo?.size && r?.fase != null && sinFallo.has(r.fase));

/**
 * e1RM (Epley) de un registro con la CARGA TOTAL (discos + barra o máquina) y
 * solo con las series de 1 a 12 reps. Solo tipoRegistro peso.
 * @returns {{e1rm: number, kg: number, reps: number}|null} kg y reps = la mejor
 *   serie tal como se anotó (discos), para mostrarla.
 */
export function e1rmRegistro(registro, ejercicio, equipo) {
  // H13: sin los calentamientos (las caídas del drop set van dentro de su serie y no se miran).
  registro = conSeriesQueCuentan(registro);
  if (!registro || !ejercicio || tipoDe(ejercicio) !== "peso" || !Array.isArray(registro.series)) return null;
  const total = cargaTotal(registro, equipo, ejercicio);
  const enRango = (s) => s && s.reps >= 1 && s.reps <= REPS_MAX;
  const rm = unoRM(seriesValidas(total.series.filter(enRango), "peso"));
  if (!(rm > 0)) return null;
  let mejor = null;
  total.series.forEach((s, i) => {
    if (!enRango(s) || !(s.kg > 0)) return;
    const v = s.kg * (1 + s.reps / 30);
    if (!mejor || v > mejor.v) mejor = { v, kg: registro.series[i]?.kg > 0 ? registro.series[i].kg : 0, reps: s.reps };
  });
  return { e1rm: rm, kg: mejor.kg, reps: mejor.reps };
}

/** Relativa del ejercicio: la calibrada si existe; si no, la inicial. */
export function relativaDe(f, calibrada, id) {
  const c = calibrada?.get?.(id);
  if (c && c.relativa > 0) return c.relativa;
  return datosDe(f, id)?.relativa ?? null;
}

/** Confianza del ejercicio: la calibrada si existe; si no, la inicial. */
export function confianzaDe(f, calibrada, id) {
  const c = calibrada?.get?.(id)?.confianza;
  if (NIVELES.includes(c)) return c;
  const d = datosDe(f, id)?.confianza;
  return NIVELES.includes(d) ? d : "baja";
}

/** Margen de seguridad para una confianza (de config/fuerza; si falta, 10 % o 15 %). */
export function margenDe(f, conf) {
  const v = Number(f?.margenSeguridad?.[conf]);
  return Number.isFinite(v) && v >= 0 && v < 1 ? v : MARGEN_DEF[conf] ?? MARGEN_DEF.baja;
}

/**
 * Kg equivalentes de un registro (kg del ancla de su familia):
 * e1RM × multiplicador ÷ relativa. null si el ejercicio no tiene equivalencia
 * o el registro no tiene series de 1 a 12 reps.
 * @param {Map} [calibrada]  de calibrar() (id → {relativa, confianza})
 */
export function kgEquivalentes(registro, ejercicio, equipo, fuerza, calibrada = null) {
  const d = datosDe(fuerza, ejercicio?.id);
  if (!d) return null;
  const x = e1rmRegistro(registro, ejercicio, equipo);
  if (!x) return null;
  return (x.e1rm * d.multiplicador) / relativaDe(fuerza, calibrada, ejercicio.id);
}

/**
 * Calibración (F-32): corrige la relativa inicial con datos reales.
 * Observación = la misma persona hizo X y el ancla de su familia (o un
 * ejercicio de confianza alta de la familia) con menos de `ventanaDias` días
 * de diferencia. Relativa observada = carga real de X ÷ carga real del otro
 * (con sus e1RM y multiplicadores) × relativa inicial del otro (1 en el ancla).
 * Una observación por persona y por par: la más reciente de los últimos 90 días.
 * Promedio ponderado: la inicial pesa `pesoValorInicial`; cada observación
 * propia, 1; cada una de otro miembro del grupo, 0,5. Queda entre 0,6 y 1,5 ×
 * la inicial. Con 3 observaciones o más, la confianza sube un nivel.
 * No usa registros de fases sin fallo (adaptación, descarga).
 * @param {object} op
 * @param {Iterable} op.propios   registros propios
 * @param {Iterable} [op.grupo]   registros del grupo (se ignoran los propios que vengan ahí)
 * @param {string} op.uid
 * @param {Map} op.ejercicios     librería (id → ejercicio)
 * @param {Function} [op.equipoDe] equipo propio por ejercicio (peso de la barra); los del
 *   grupo usan el pesoBaseKg guardado en cada registro
 * @param {object} op.fuerza
 * @param {string} op.hoy         "AAAA-MM-DD"
 * @param {Set} [op.sinFallo]     de fasesSinFallo()
 * @returns {Map<string, {relativa, confianza, n, propias, grupo}>} solo los ejercicios con observaciones
 */
export function calibrar({ propios = [], grupo = [], uid, ejercicios, equipoDe = () => undefined, fuerza, hoy, sinFallo = null }) {
  const out = new Map();
  if (!fuerzaValida(fuerza) || !hoy) return out;
  const cal = fuerza.calibracion || {};
  const ventana = Number(cal.ventanaDias) > 0 ? Number(cal.ventanaDias) : 28;
  const pesoIni = Number(cal.pesoValorInicial) > 0 ? Number(cal.pesoValorInicial) : 3;
  const fin = aDia(hoy), desde = fin - VENTANA_FUENTE;

  // persona → ejercicioId → [{dia, e1rm}]
  const personas = new Map();
  const agregar = (r, quien, equipo) => {
    if (!quien || !r?.ejercicioId || !r.fecha || !datosDe(fuerza, r.ejercicioId)) return;
    const dia = aDia(r.fecha);
    if (!(dia >= desde && dia <= fin) || !cuentaParaCalcular(r, sinFallo)) return;
    const x = e1rmRegistro(r, ejercicios?.get?.(r.ejercicioId), equipo);
    if (!x) return;
    if (!personas.has(quien)) personas.set(quien, new Map());
    const porEj = personas.get(quien);
    if (!porEj.has(r.ejercicioId)) porEj.set(r.ejercicioId, []);
    porEj.get(r.ejercicioId).push({ dia, e1rm: x.e1rm });
  };
  for (const r of propios) agregar(r, uid, equipoDe(r?.ejercicioId));
  for (const r of grupo) if (r?.uid && r.uid !== uid) agregar(r, r.uid, undefined);

  const obs = new Map(); // X → {suma, peso, n, propias, grupo}
  for (const [quien, porEj] of personas) {
    const propio = quien === uid;
    for (const [x, lx] of porEj) {
      const dx = datosDe(fuerza, x);
      if (dx.ancla === x) continue;
      for (const [y, ly] of porEj) {
        if (y === x) continue;
        const dy = datosDe(fuerza, y);
        if (dy.familia !== dx.familia || !(y === dx.ancla || dy.confianza === "alta")) continue;
        let mejor = null;
        for (const a of lx) for (const b of ly) {
          const gap = Math.abs(a.dia - b.dia);
          if (gap >= ventana) continue;
          const f = Math.max(a.dia, b.dia);
          if (!mejor || f > mejor.f || (f === mejor.f && gap < mejor.gap)) mejor = { f, gap, a, b };
        }
        if (!mejor) continue;
        const rel = ((mejor.a.e1rm * dx.multiplicador) / (mejor.b.e1rm * dy.multiplicador)) * dy.relativa;
        if (!(rel > 0 && Number.isFinite(rel))) continue;
        const o = obs.get(x) || { suma: 0, peso: 0, n: 0, propias: 0, grupo: 0 };
        const w = propio ? 1 : PESO_GRUPO;
        o.suma += w * rel; o.peso += w; o.n++;
        if (propio) o.propias++; else o.grupo++;
        obs.set(x, o);
      }
    }
  }
  for (const [x, o] of obs) {
    const d = datosDe(fuerza, x), r0 = d.relativa;
    const prom = (pesoIni * r0 + o.suma) / (pesoIni + o.peso);
    const conf0 = NIVELES.includes(d.confianza) ? d.confianza : "baja";
    out.set(x, {
      relativa: Math.min(r0 * LIMITES[1], Math.max(r0 * LIMITES[0], prom)),
      confianza: o.n >= MIN_OBS_SUBIR ? subirNivel(conf0) : conf0,
      n: o.n, propias: o.propias, grupo: o.grupo
    });
  }
  return out;
}

const minuscula = (s) => { const t = String(s || ""); return t.charAt(0).toLocaleLowerCase("es") + t.slice(1); };
const masNuevo = (r, m) => !m || r.fecha > m.fecha || (r.fecha === m.fecha && (r._ms || 0) > (m._ms || 0));

/**
 * Sugerencia desde un ejercicio parecido (F-33), para un ejercicio SIN
 * registros propios. Fuente: el registro propio más fiable de la misma familia
 * en los 90 días antes de la sesión (el ancla; si no, la confianza más alta; a
 * igualdad, el más reciente). Se prefieren los registros de fases cerca del
 * fallo; si solo hay de adaptación o descarga, se usan esos.
 * Cálculo: kg equivalentes de la fuente → e1RM del ejercicio nuevo
 * (× relativa ÷ multiplicador) → peso para repsMin con 2 reps en reserva
 * (e1RM ÷ (1 + (repsMin + 2)/30)) → menos el margen de seguridad de la
 * confianza MÁS BAJA de los dos → en descarga, un 10 % menos → redondeo HACIA
 * ABAJO al incremento del ejercicio.
 * @param {object} op
 * @param {object} op.e           ejercicio nuevo
 * @param {number} op.repsMin     mínimo del rango de hoy
 * @param {Iterable} op.registros registros propios
 * @param {string} op.fecha       fecha de la sesión
 * @param {Map} op.ejercicios
 * @param {Function} [op.equipoDe]
 * @param {object} op.fuerza
 * @param {Map} [op.calibrada]
 * @param {Set} [op.sinFallo]
 * @param {boolean} [op.descarga] semana de descarga
 * @param {{usa: boolean, kg: number|null, nombre: string}} [op.base] peso base del ejercicio
 *   nuevo (kg null = todavía no se conoce)
 * @returns {{texto, aprox, porQue, kg, confianza, fuenteId}|null} null = se queda "Primera vez"
 */
export function sugerenciaParecida({ e, repsMin, registros, fecha, ejercicios, equipoDe = () => undefined, fuerza, calibrada = null,
  sinFallo = null, descarga = false, base = null }) {
  const dn = datosDe(fuerza, e?.id);
  if (!dn || tipoDe(e) !== "peso" || !fecha) return null;
  const limite = aDia(fecha) - VENTANA_FUENTE;
  const cands = [];
  for (const r of registros) {
    if (!r || r.ejercicioId === e.id || !(r.fecha < fecha) || aDia(r.fecha) < limite) continue;
    const d = datosDe(fuerza, r.ejercicioId);
    if (!d || d.familia !== dn.familia) continue;
    const ej = ejercicios?.get?.(r.ejercicioId);
    const x = e1rmRegistro(r, ej, equipoDe(r.ejercicioId));
    if (!x) continue;
    cands.push({ r, ej, d, x, cuenta: cuentaParaCalcular(r, sinFallo), ancla: d.ancla === r.ejercicioId, conf: confianzaDe(fuerza, calibrada, r.ejercicioId) });
  }
  if (!cands.length) return null;
  const pool = cands.some((c) => c.cuenta) ? cands.filter((c) => c.cuenta) : cands;
  pool.sort((a, b) => (Number(b.ancla) - Number(a.ancla)) || (nivel(b.conf) - nivel(a.conf)) ||
    (masNuevo(a.r, b.r) ? -1 : masNuevo(b.r, a.r) ? 1 : 0));
  const f = pool[0];

  const kgEq = (f.x.e1rm * f.d.multiplicador) / relativaDe(fuerza, calibrada, f.r.ejercicioId);
  const e1rmNuevo = (kgEq * relativaDe(fuerza, calibrada, e.id)) / dn.multiplicador;
  const lo = repsMin > 0 ? repsMin : 8;
  const confianza = nivelMin(f.conf, confianzaDe(fuerza, calibrada, e.id));
  let total = (e1rmNuevo / (1 + (lo + RESERVA) / 30)) * (1 - margenDe(fuerza, confianza));
  if (descarga) total *= 1 - REDUCCION_DESCARGA;
  if (!(total > 0) || !Number.isFinite(total)) return null;

  const paso = e.incrementoKg > 0 ? e.incrementoKg : 2.5;
  const piso = (v) => Math.round(Math.floor(v / paso + 1e-9) * paso * 100) / 100;
  const aprox = confianza === "baja", pre = aprox ? "≈ " : "";
  let peso;
  if (base?.usa) {
    const nombre = base.nombre || "la barra";
    if (typeof base.kg === "number") {
      const discos = piso(total - base.kg);
      peso = discos > 0 ? `${pre}${fkg(discos)} kg en discos` : `solo ${nombre}`;
    } else {
      const t = piso(total);
      if (!(t > 0)) return null;
      peso = `${pre}${fkg(t)} kg (con ${nombre})`;
    }
  } else {
    const t = piso(total);
    if (!(t > 0)) return null;
    peso = `${pre}${fkg(t)} ${unidadKg(e)}`;
  }

  const nombre = minuscula(f.ej?.nombre || f.r.ejercicioId);
  const serie = f.x.kg > 0 ? `${fkg(f.x.kg)} ${unidadKg(f.ej)} × ${f.x.reps}` : `${f.x.reps} reps`;
  return {
    texto: `${descarga ? "Descarga: según" : "Según"} tu ${nombre} (${serie}): prueba ${peso} y ajusta.`,
    aprox,
    porQue: `Sale de tu ${nombre} del ${fechaCorta(f.r.fecha)}. Es una estimación con margen de seguridad, no un dato exacto: haz la primera serie con ese peso y ajusta según cómo te sientas.`,
    kg: total,
    confianza,
    fuenteId: f.r.ejercicioId
  };
}

/**
 * Kg equivalentes para mostrar en Progreso (detalle de un ejercicio que no
 * es el ancla). Usa el último registro de una fase cerca del fallo; si solo hay
 * de adaptación o descarga, el último de esos (`conAdaptacion`, decisión de
 * Pedro). Se expresa en la unidad anotada del ancla (kgEq ÷ su multiplicador).
 * @returns {{kg, unidad, ancla, confianza, conAdaptacion, fase}|null}
 */
export function equivalenteVisible({ e, registros, ejercicios, equipoDe = () => undefined, fuerza, calibrada = null, sinFallo = null }) {
  const d = datosDe(fuerza, e?.id);
  if (!d || d.ancla === e.id) return null;
  const ancla = ejercicios?.get?.(d.ancla);
  if (!ancla) return null;
  let ult = null, otro = null;
  for (const r of registros) {
    if (r?.ejercicioId !== e.id || !e1rmRegistro(r, e, equipoDe(e.id))) continue;
    if (cuentaParaCalcular(r, sinFallo)) { if (masNuevo(r, ult)) ult = r; } else if (masNuevo(r, otro)) otro = r;
  }
  const r = ult || otro;
  if (!r) return null;
  const kg = kgEquivalentes(r, e, equipoDe(e.id), fuerza, calibrada);
  if (!(kg > 0)) return null;
  const multA = datosDe(fuerza, d.ancla)?.multiplicador || 1;
  return { kg: kg / multA, unidad: unidadKg(ancla), ancla, confianza: confianzaDe(fuerza, calibrada, e.id), conAdaptacion: !ult, fase: r.fase ?? null };
}
