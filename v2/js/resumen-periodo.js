// Resumen de la semana, el mes y el año (H16, F-43).
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node:
// tests/resumen-periodo.test.mjs).
//
// Todo sale de los registros que ya existen; no se guarda nada nuevo.
//   sesiones  = fechas distintas con alguna serie que cuenta (constancia.js)
//   series    = las que cuentan (sin calentamientos ni caídas: seriesValidas)
//   kg (≈)    = kg × reps de las series que cuentan, solo tipoRegistro peso, con la
//               carga total (barra o máquina) y × 2 en "kg c/u" bilateral o alterno
//   récord    = una sesión que supera el mejor valor anterior de ese ejercicio con
//               la métrica de Progreso (sin los registros dudosos)
//   mejoraron = la regla de Progreso (mejoraronEn, sin la descarga)
//   racha     = constancia.js, al final del período
// El texto para compartir NUNCA lleva el peso corporal.
import { seriesValidas, tipoDe, fkg, fechaCorta } from "./registro.js";
import { semanaDe, sesionesPorEjercicio, mejoraronEn, previstosDe, claseDe, valorDe, menorEsMejor } from "./progreso.js";
import { diasPorSemana, racha, fechasEntrenadas } from "./constancia.js";
import { sinDudosos } from "./calidad.js";
import { porUnidad, unidadKg } from "./util.js";

const EPS = 1e-6;

// ---------- Fechas ("AAAA-MM-DD", hora local) ----------
const aFecha = (s) => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, m - 1, d); };
const aTexto = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diasEntre = (a, b) => {
  const [y1, m1, d1] = String(a).split("-").map(Number), [y2, m2, d2] = String(b).split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

export const TIPOS_PERIODO = ["semana", "mes", "anio"];
export const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Período que contiene `fecha`: semana (lunes a domingo), mes o año calendario. */
export function periodoDe(tipo, fecha) {
  const t = TIPOS_PERIODO.includes(tipo) ? tipo : "semana";
  if (t === "semana") return { tipo: t, ...semanaDe(fecha) };
  const d = aFecha(fecha);
  if (t === "mes") return { tipo: t, ini: aTexto(new Date(d.getFullYear(), d.getMonth(), 1)), fin: aTexto(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
  return { tipo: t, ini: `${d.getFullYear()}-01-01`, fin: `${d.getFullYear()}-12-31` };
}

/** El período `n` lugares antes (n < 0) o después (n > 0). */
export function moverPeriodo(p, n) {
  const d = aFecha(p.ini);
  if (p.tipo === "semana") d.setDate(d.getDate() + 7 * n);
  else if (p.tipo === "mes") d.setMonth(d.getMonth() + n, 1);
  else d.setFullYear(d.getFullYear() + n, 0, 1);
  return periodoDe(p.tipo, aTexto(d));
}

export const enCurso = (p, hoy) => p.ini <= hoy && hoy <= p.fin;

const anio = (f) => String(f).slice(0, 4);

/** "7–13 dic", "30 nov – 6 dic", "diciembre 2026" o "2026" (con el año si no es el de hoy). */
export function etiquetaPeriodo(p, hoy) {
  if (p.tipo === "mes") return `${MESES_LARGOS[+p.ini.slice(5, 7) - 1]} ${anio(p.ini)}`;
  if (p.tipo === "anio") return anio(p.ini);
  const a = fechaCorta(p.ini), b = fechaCorta(p.fin);
  const conAnio = anio(p.fin) !== anio(hoy) ? ` ${anio(p.fin)}` : "";
  const [da, ma] = a.split(" "), [, mb] = b.split(" ");
  const r = ma === mb && anio(p.ini) === anio(p.fin) ? `${da}–${b}` : `${a}${anio(p.ini) !== anio(p.fin) ? ` ${anio(p.ini)}` : ""} – ${b}`;
  return r + conAnio;
}

// ---------- Números ----------

/** 12400.5 → "12.400,5" (decimales con coma y miles con punto). */
export function fnum(n, dec = 0) {
  const f = Math.pow(10, dec);
  const r = Math.round(n * f) / f;
  const [ent, frac] = Math.abs(r).toFixed(dec).split(".");
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fr = frac && /[1-9]/.test(frac) ? `,${frac.replace(/0+$/, "")}` : "";
  return `${r < 0 ? "−" : ""}${miles}${fr}`;
}

/** "≈12,4 t" (desde 1.000 kg) o "≈850 kg". */
export function textoKg(kg) {
  return kg >= 1000 ? `≈${fnum(kg / 1000, 1)} t` : `≈${fnum(kg)} kg`;
}

// ---------- Kg levantados (≈) ----------

/**
 * Factor de los kg anotados: 2 en los ejercicios "kg c/u" (porUnidad) con las dos
 * manos (lateralidad bilateral o alterno: se mueven las dos mancuernas); 1 en los
 * unilaterales y en todo lo demás.
 */
export const factorKg = (e) => (porUnidad(e) && e?.lateralidad !== "unilateral" ? 2 : 1);

/**
 * Kg × reps de un registro (≈): solo tipoRegistro peso, series que cuentan, con la
 * carga total (`total`, por ejemplo cargaTotal). 0 en peso corporal, lastrado,
 * asistido y tiempo.
 */
export function kgDeRegistro(r, e, total = (x) => x) {
  if (!r || tipoDe(e) !== "peso") return 0;
  const t = total(r) || r;
  const f = factorKg(e);
  return seriesValidas(t.series, "peso").reduce((a, s) => a + s.kg * s.reps * f, 0);
}

/** Kg levantados (≈) entre dos fechas (incluidas; sin `desde`/`hasta`, sin límite). */
export function kgLevantados({ registros, ejercicios, desde = null, hasta = null, total = (x) => x }) {
  let kg = 0;
  for (const r of registros || []) {
    if (!r?.fecha || (desde && r.fecha < desde) || (hasta && r.fecha > hasta)) continue;
    kg += kgDeRegistro(r, ejercicios?.get?.(r.ejercicioId), total);
  }
  return kg;
}

// ---------- Equivalencia en broma ----------

export const OBJETOS = [
  { kg: 200, uno: "moto", varios: "motos", emoji: "🏍️" },
  { kg: 450, uno: "piano de cola", varios: "pianos de cola", emoji: "🎹" },
  { kg: 1000, uno: "auto pequeño", varios: "autos pequeños", emoji: "🚗" },
  { kg: 1500, uno: "hipopótamo", varios: "hipopótamos", emoji: "🦛" },
  { kg: 6000, uno: "elefante", varios: "elefantes", emoji: "🐘" },
  { kg: 8000, uno: "tiranosaurio", varios: "tiranosaurios", emoji: "🦖" },
  { kg: 12000, uno: "autobús", varios: "autobuses", emoji: "🚌" },
  { kg: 42000, uno: "avión comercial", varios: "aviones comerciales", emoji: "✈️" },
  { kg: 150000, uno: "ballena azul", varios: "ballenas azules", emoji: "🐋" }
];

/**
 * "Levantaste el peso de…": el objeto más pesado que no supere `kg`, con la
 * cantidad redondeada (1 decimal si es menor que 10). null con menos de 200 kg.
 * @returns {{objeto, cantidad, texto}|null}  texto: "como 1 autobús 🚌"
 */
export function equivalencia(kg) {
  if (!(kg >= OBJETOS[0].kg)) return null;
  const o = [...OBJETOS].reverse().find((x) => x.kg <= kg);
  const c = kg / o.kg;
  const cantidad = c < 10 ? Math.round(c * 10) / 10 : Math.round(c);
  return { objeto: o, cantidad, texto: `como ${fnum(cantidad, 1)} ${cantidad === 1 ? o.uno : o.varios} ${o.emoji}` };
}

// ---------- Récords ----------

/** Métrica del récord: "max" (serie más pesada), "reps", "seg", "ayuda" o "lastre" (como Progreso). */
export function claseRecord(tipo, sesiones) {
  const c = claseDe(tipo, sesiones);
  return c === "rm" ? "max" : c;
}

/** Valor de una sesión (series válidas, con la carga total) en esa métrica. */
export function valorRecord(clase, series) {
  if (clase === "max") return Math.max(0, ...series.map((s) => s.kg || 0));
  return valorDe(clase, series);
}

const mejor = (clase, a, b) => (menorEsMejor(clase) ? a < b - EPS : a > b + EPS);

/**
 * Todas las sesiones récord, de la más vieja a la más nueva: la sesión supera
 * estrictamente el mejor valor anterior de ese ejercicio. La primera sesión de un
 * ejercicio nunca es récord. Sin los registros dudosos (calidad.js).
 * @returns {Array<{ejercicioId, fecha, clase, valor, antes}>}
 */
export function recordsDe({ registros, ejercicios, total = (x) => x, dudosos = null }) {
  const regs = sinDudosos(registros, dudosos).map((r) => total(r) || r);
  const out = [];
  for (const [id, ss] of sesionesPorEjercicio(regs, ejercicios)) {
    const clase = claseRecord(tipoDe(ejercicios.get(id)), ss);
    let best = null;
    for (const s of ss) {
      const v = valorRecord(clase, s.series);
      if (clase === "max" && !(v > 0)) continue; // sin peso anotado no hay marca de peso
      if (best !== null && mejor(clase, v, best)) out.push({ ejercicioId: id, fecha: s.fecha, clase, valor: v, antes: best });
      if (best === null || mejor(clase, v, best)) best = v;
    }
  }
  return out.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.ejercicioId.localeCompare(b.ejercicioId)));
}

const nombreEj = (id, ejercicios) =>
  ejercicios?.get?.(id)?.nombre || String(id || "").replace(/-/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es"));

/** "60 kg", "30 kg c/u", "15 reps", "90 s", "ayuda 10 kg", "sin ayuda", "+10 kg". */
export function textoValorRecord(clase, v, e) {
  if (clase === "max") return `${fkg(v)} ${unidadKg(e)}`;
  if (clase === "ayuda") return v > 0 ? `ayuda ${fkg(v)} kg` : "sin ayuda";
  if (clase === "lastre") return `+${fkg(v)} kg`;
  if (clase === "seg") return `${v} s`;
  return `${v} reps`;
}

/** "Press inclinado en máquina: 60 kg (antes 55)". */
export function textoRecord(rec, ejercicios) {
  const e = ejercicios?.get?.(rec.ejercicioId);
  const a = rec.antes;
  const antes = rec.clase === "ayuda" ? (a > 0 ? `${fkg(a)} kg` : "sin ayuda")
    : rec.clase === "lastre" ? `+${fkg(a)}` : rec.clase === "max" ? fkg(a) : String(a);
  return `${nombreEj(rec.ejercicioId, ejercicios)}: ${textoValorRecord(rec.clase, rec.valor, e)} (antes ${antes})`;
}

// ---------- Resumen de un período ----------

/**
 * Todo lo que muestra el Resumen (y la tarjeta "Tu semana").
 * @param {object} op
 * @param {{tipo, ini, fin}} op.periodo   de periodoDe()
 * @param {Iterable} op.registros  registros de la persona (tal como se guardan)
 * @param {Map} op.ejercicios
 * @param {object} op.rutina       rutina actual (días previstos)
 * @param {string} op.hoy
 * @param {Set} [op.descarga]      ids de fases de descarga (no cuentan para "mejoraron")
 * @param {(r) => object} [op.total]  registro con la carga total (cargaTotal)
 * @param {Set} [op.dudosos]       ids de registros dudosos (no cuentan para los récords)
 * @param {Array} [op.medidas]     medidas propias (solo la vista propia: cambio de peso)
 * @param {{lista}} [op.insignias] de insigniasDe(): las ganadas en el período
 * @param {Array} [op.records]     de recordsDe() (si ya se calcularon)
 */
export function resumenPeriodo({ periodo, registros, ejercicios, rutina, hoy, descarga = null, total = (x) => x, dudosos = null, medidas = null, insignias = null, records = null }) {
  const lista = [...(registros || [])];
  const { ini } = periodo;
  const hasta = periodo.fin < hoy ? periodo.fin : hoy;
  const en = (f) => f >= ini && f <= hasta;
  const futuro = ini > hoy;

  // Sesiones y series.
  let series = 0;
  for (const r of lista) {
    if (!r?.fecha || !en(r.fecha)) continue;
    series += seriesValidas(r.series, tipoDe(ejercicios.get(r.ejercicioId))).length;
  }
  const sesiones = futuro ? 0 : fechasEntrenadas(lista, ejercicios, hasta).filter(en).length;
  const previstos = rutina ? previstosDe(rutina) : 0;
  const dias = futuro ? 0 : diasEntre(ini, hasta) + 1;
  const porSemana = dias > 0 ? sesiones / (dias / 7) : 0;

  // Kg levantados (≈).
  const kg = futuro ? 0 : kgLevantados({ registros: lista, ejercicios, desde: ini, hasta, total });

  // Récords: el número de sesiones récord y una línea por ejercicio (hasta 5).
  const todos = (records || recordsDe({ registros: lista, ejercicios, total, dudosos })).filter((x) => en(x.fecha));
  const porEj = new Map();
  for (const x of todos) {
    const p = porEj.get(x.ejercicioId);
    if (!p) porEj.set(x.ejercicioId, { ...x });
    else { p.valor = x.valor; p.fecha = x.fecha; } // los récords suben: el último es el mejor; "antes" = el de antes del período
  }
  const listaRec = [...porEj.values()]
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
    .map((x) => ({ ...x, texto: textoRecord(x, ejercicios) }));

  // Mejoraron (regla de Progreso, sin la descarga).
  const mej = futuro ? { mejoraron: 0, comparados: 0 }
    : mejoraronEn(sesionesPorEjercicio(lista.map((r) => total(r) || r), ejercicios, descarga), ejercicios, ini, hasta);

  // Racha al final del período. Una semana ya cerrada sin cumplir la corta.
  let rch = null;
  if (previstos > 0 && !futuro) {
    const d = diasPorSemana(lista, ejercicios, hasta);
    rch = racha(d, previstos, hasta);
    const sem = semanaDe(hasta);
    if (hasta === sem.fin && hasta < hoy && (d.get(sem.ini) || 0) < previstos) rch = 0;
  }

  return {
    periodo, enCurso: enCurso(periodo, hoy), futuro,
    sesiones, previstos, porSemana, cumplida: periodo.tipo === "semana" && previstos > 0 && sesiones >= previstos,
    series, kg, equivalencia: equivalencia(kg),
    records: { n: todos.length, lista: listaRec.slice(0, 5), mas: Math.max(0, listaRec.length - 5) },
    mejoraron: mej.mejoraron, comparados: mej.comparados,
    racha: rch,
    peso: cambioPeso(medidas, ini, hasta),
    insignias: (insignias?.lista || []).filter((i) => i.fecha && en(i.fecha)).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
  };
}

/**
 * Cambio del peso corporal en el período (solo la vista propia): el último peso
 * del período menos el último de antes del período (si no hay, el primero del
 * período). null si no hay dos medidas distintas.
 */
export function cambioPeso(medidas, ini, fin) {
  const l = (medidas || []).filter((m) => m && typeof m.pesoKg === "number" && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const dentro = l.filter((m) => m.fecha >= ini && m.fecha <= fin);
  if (!dentro.length) return null;
  const ult = dentro[dentro.length - 1];
  const antes = l.filter((m) => m.fecha < ini);
  const base = antes.length ? antes[antes.length - 1] : dentro[0];
  if (base === ult) return null;
  return { kg: Math.round((ult.pesoKg - base.pesoKg) * 10) / 10, desde: base.fecha, hasta: ult.fecha };
}

const plural = (n, uno, varios) => `${fnum(n)} ${n === 1 ? uno : varios}`;

/** Título del texto para compartir: "Mi semana en Gymbrosio (7–13 dic)", "Mi diciembre en Gymbrosio", "Mi 2026 en Gymbrosio". */
export function tituloCompartir(periodo, hoy) {
  if (periodo.tipo === "mes") {
    const m = MESES_LARGOS[+periodo.ini.slice(5, 7) - 1];
    return `Mi ${m}${anio(periodo.ini) !== anio(hoy) ? ` ${anio(periodo.ini)}` : ""} en Gymbrosio`;
  }
  if (periodo.tipo === "anio") return `Mi ${anio(periodo.ini)} en Gymbrosio`;
  return `Mi semana en Gymbrosio (${etiquetaPeriodo(periodo, hoy)})`;
}

/**
 * Texto para compartir (sin el peso corporal; cada parte en 0 se omite):
 * "Mi semana en Gymbrosio (7–13 dic): 5 de 5 sesiones ✅ · 98 series · ≈12,4 t
 * levantadas (como 1 autobús 🚌) · 3 récords · racha de 4 semanas 🔥 · 🏅 10 sesiones"
 */
export function textoCompartir(res, hoy) {
  const p = res.periodo;
  const ses = !res.sesiones ? null
    : p.tipo === "semana"
      ? (res.previstos > 0 ? `${res.sesiones} de ${res.previstos} sesiones${res.cumplida ? " ✅" : ""}` : plural(res.sesiones, "sesión", "sesiones"))
      : `${plural(res.sesiones, "sesión", "sesiones")} (${fnum(res.porSemana, 1)} por semana)`;
  const kg = res.kg >= 1 ? `${textoKg(res.kg)} ${res.kg >= 1000 ? "levantadas" : "levantados"}${res.equivalencia ? ` (${res.equivalencia.texto})` : ""}` : null;
  const partes = [
    ses,
    res.series ? plural(res.series, "serie", "series") : null,
    kg,
    res.records.n ? plural(res.records.n, "récord", "récords") : null,
    res.racha ? `racha de ${plural(res.racha, "semana", "semanas")} 🔥` : null,
    res.insignias.length ? `🏅 ${res.insignias.map((i) => i.nombre).join(", ")}` : null
  ].filter(Boolean);
  return `${tituloCompartir(p, hoy)}: ${partes.length ? partes.join(" · ") : "sin sesiones"}`;
}
