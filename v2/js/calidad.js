// Calidad de los datos (H11.1): registros que parecen un error, aviso "¿Seguro?"
// al anotar y opciones para cambiar el ejercicio de un registro.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node:
// tests/calidad.test.mjs).
//
// Registro dudoso = un registro de peso cuyo kg equivalente es más de 1,6 veces
// el mayor de los OTROS registros de la misma persona en la misma familia de
// movimiento, a 90 días o menos de su fecha (antes o después), si tiene por lo
// menos 2 de esos otros registros, salvo que tenga `confirmado: true`.
// Los dudosos no se usan en Kg, Progreso, Ranking, Puntos, la calibración ni
// como fuente de la sugerencia desde un ejercicio parecido.
import { kgEquivalentes, datosDe, e1rmRegistro, fuerzaValida } from "./fuerza.js";
import { tipoDe, seriesQueCuentan } from "./registro.js";

export const FACTOR_DUDOSO = 1.6;
export const VENTANA_DUDOSO = 90;     // días alrededor de la fecha del registro
export const MIN_OTROS = 2;
export const FACTOR_SEGURO = 1.5;     // aviso "¿Seguro?" al anotar

const aDia = (s) => {
  const [a, m, d] = String(s).split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};

/**
 * Ids de los registros dudosos. Se calcula por persona (`uid`; sin uid, todos
 * cuentan como de la misma persona) con la relativa INICIAL de config/fuerza
 * (sin calibrar: la calibración no usa los dudosos).
 * @param {object} op
 * @param {Iterable} op.registros
 * @param {Map} op.ejercicios
 * @param {(uid, ejercicioId) => object|undefined} [op.equipoDe]  peso de la barra o la máquina
 *   (los de otros miembros usan el pesoBaseKg guardado en el registro)
 * @param {object} op.fuerza   config/fuerza
 * @returns {Set<string>}
 */
export function registrosDudosos({ registros, ejercicios, equipoDe = () => undefined, fuerza }) {
  const out = new Set();
  if (!fuerzaValida(fuerza)) return out;
  // persona|familia → [{r, dia, kg}]
  const grupos = new Map();
  for (const r of registros || []) {
    if (!r?.id || !r.ejercicioId || !r.fecha) continue;
    const d = datosDe(fuerza, r.ejercicioId);
    const ej = ejercicios?.get?.(r.ejercicioId);
    if (!d || !ej || tipoDe(ej) !== "peso") continue;
    const kg = kgEquivalentes(r, ej, equipoDe(r.uid, r.ejercicioId), fuerza, null);
    if (!(kg > 0)) continue;
    const k = `${r.uid ?? ""}|${d.familia}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push({ r, dia: aDia(r.fecha), kg });
  }
  for (const lista of grupos.values()) {
    for (const x of lista) {
      if (x.r.confirmado === true) continue;
      let n = 0, max = 0;
      for (const y of lista) {
        if (y === x || Math.abs(y.dia - x.dia) > VENTANA_DUDOSO) continue;
        n++;
        if (y.kg > max) max = y.kg;
      }
      if (n >= MIN_OTROS && x.kg > FACTOR_DUDOSO * max) out.add(x.r.id);
    }
  }
  return out;
}

/** Los registros sin los dudosos. */
export function sinDudosos(registros, dudosos) {
  const l = [...(registros || [])];
  return dudosos?.size ? l.filter((r) => !dudosos.has(r?.id)) : l;
}

/** Serie que se muestra de un registro dudoso: la del mejor 1RM, como se anotó ({kg, reps}) o null. */
export function serieDudosa(r, ej, equipo) {
  const x = e1rmRegistro(r, ej, equipo);
  return x ? { kg: x.kg, reps: x.reps } : null;
}

/**
 * Mayor kg anotado (tal como se escribe: discos o una mancuerna) en los OTROS
 * registros de ese ejercicio. null si no hay ninguno con kg.
 */
export function maximoAnotado(registros, ejercicioId, excluirId = null, dudosos = null) {
  let max = null;
  for (const r of registros || []) {
    if (r?.ejercicioId !== ejercicioId || (excluirId && r.id === excluirId) || dudosos?.has(r.id)) continue;
    for (const s of seriesQueCuentan(r.series)) if (s && s.kg > 0 && (max == null || s.kg > max)) max = s.kg;
  }
  return max;
}

/** ¿El peso tecleado es más de 1,5 veces el máximo anotado? (con un máximo conocido) */
export const avisoSeguro = (kg, max) => kg > 0 && max > 0 && kg > FACTOR_SEGURO * max;

/** Texto para buscar: minúsculas y sin acentos. */
export const normalizar = (t) => String(t || "").toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "");

const activo = (e) => e && e.activo !== false;
const porNombre = (a, b) => String(a.nombre).localeCompare(String(b.nombre), "es");

/**
 * H12.3: alias que hizo aparecer al ejercicio en la búsqueda. null si coincide
 * el nombre (o si no coincide nada); si no, el PRIMER alias que contiene `q`,
 * tal como está escrito en la librería.
 */
export function aliasQueCoincide(e, q) {
  const t = normalizar(q).trim();
  if (!t || !e || normalizar(e.nombre).includes(t)) return null;
  return (Array.isArray(e.alias) ? e.alias : []).find((a) => normalizar(a).includes(t)) ?? null;
}

/**
 * "Buscar por nombre" (H11.1; H12.1 también en la tarjeta abierta): ejercicios
 * activos cuyo nombre o algún alias contiene `q` (sin acentos y sin distinguir
 * mayúsculas), ordenados por nombre. Máximo `max` resultados.
 * H12.3: la lista trae además `alias`, un Map id → alias que coincidió, solo
 * con los que aparecen por un alias y no por el nombre ("también: Supine press").
 * Sigue siendo una lista de ejercicios: quien ya la usaba no cambia (`alias`
 * no es enumerable, así que no cuenta al comparar o copiar la lista).
 * @param {Map|Iterable} ejercicios  Map id → ejercicio (o una lista)
 * @returns {Array<object> & {alias: Map<string, string>}}
 */
export function buscarPorNombre(ejercicios, q, max = 30) {
  const t = normalizar(q).trim();
  if (!t) return conAlias([], new Map());
  const lista = ejercicios instanceof Map ? [...ejercicios.values()] : [...(ejercicios || [])];
  const out = lista
    .filter((e) => activo(e) && [e.nombre, ...(Array.isArray(e.alias) ? e.alias : [])].some((n) => normalizar(n).includes(t)))
    .sort(porNombre)
    .slice(0, max);
  const alias = new Map();
  for (const e of out) { const a = aliasQueCoincide(e, q); if (a) alias.set(e.id, a); }
  return conAlias(out, alias);
}

const conAlias = (lista, alias) => Object.defineProperty(lista, "alias", { value: alias, enumerable: false });

/**
 * Opciones para cambiar el ejercicio de un registro:
 *   bloque:    las opciones del bloque del registro (en su orden)
 *   parecidos: ejercicios de la librería con el mismo patrón y músculo principal
 *              que el ejercicio actual o que alguna opción del bloque
 *   busqueda:  con `q`, los ejercicios cuyo nombre o alias la contienen (sin acentos, máx. 30;
 *              H12.3: con `busqueda.alias`, el alias que coincidió)
 * Nunca incluye el ejercicio actual ni ejercicios inactivos, y no repite.
 * @param {object} op
 * @param {object} op.registro
 * @param {object|null} op.bloque  bloque de la rutina del registro (o null si no se encuentra)
 * @param {Map} op.ejercicios
 * @param {string} [op.q]
 */
export function opcionesCambio({ registro, bloque, ejercicios, q = "" }) {
  const actual = ejercicios?.get?.(registro?.ejercicioId) || null;
  const vistos = new Set([registro?.ejercicioId]);
  const tomar = (e) => { if (!activo(e) || vistos.has(e.id)) return false; vistos.add(e.id); return true; };
  const deBloque = (Array.isArray(bloque?.opciones) ? bloque.opciones : []).map((id) => ejercicios.get(id)).filter(tomar);
  const claves = new Set([actual, ...(bloque?.opciones || []).map((id) => ejercicios.get(id))]
    .filter(Boolean).map((e) => `${e.patron}|${e.musculoPrincipal}`));
  const parecidos = [...ejercicios.values()].filter((e) => claves.has(`${e.patron}|${e.musculoPrincipal}`) && tomar(e)).sort(porNombre);
  const busqueda = buscarPorNombre([...ejercicios.values()].filter((e) => e.id !== registro?.ejercicioId), q, 30);
  return { bloque: deBloque, parecidos, busqueda };
}
