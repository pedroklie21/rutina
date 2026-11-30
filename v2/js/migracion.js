// Migración de la v1.2 a la v2 (H6): lógica pura, sin pantalla y sin
// Firebase (se puede probar con Node).
//
// REGLA DE ORO: la v2 solo LEE las claves rutina-* de la v1.2. Este archivo
// nunca escribe ni borra nada en localStorage.
//
// Tres fuentes, con el mismo formato de "entrada" de la v1.2:
//   {id, date, day: "dia1", slot: 0, opt: "Press de pecho en máquina", sets: [{w, r}], updated}
//   - este teléfono: rutina-log
//   - la hoja del grupo (Apps Script): filas de la hoja (como rowToEntry() de la v1.2)
//   - el respaldo .json: {app: "rutina-5-dias", profile, choices, log}
// La traducción usa v2/data/migracion_v1.json:
//   dias["dia1-0"].bloque        → bloqueId
//   dias["dia1-0"].opcionesPorIndice[i] → ejercicioId de la elección por índice
//   opciones["nombre de opción"] → ejercicioId
import { idRegistro } from "./registro.js";

// La tabla de migracion_v1.json es de esta rutina (es un id, no un texto de pantalla).
export const RUTINA_V1 = "rutina-5-dias";
export const CLAVES_V1 = ["rutina-log", "rutina-choices", "rutina-profile", "rutina-group"];
export const ORIGENES = { telefono: "v1-telefono", hoja: "v1-hoja", respaldo: "v1-respaldo" };

/** Lee (solo lee) una clave de la v1.2. Si no está o está rota, null. */
function leerClave(k) {
  try {
    const v = globalThis.localStorage?.getItem(k);
    return v == null ? null : JSON.parse(v);
  } catch {
    return null;
  }
}

/** Datos de la v1.2 en este teléfono (solo lectura). */
export function leerV1() {
  const log = leerClave("rutina-log");
  const choices = leerClave("rutina-choices");
  const profile = leerClave("rutina-profile");
  const group = leerClave("rutina-group");
  return {
    log: log && typeof log === "object" ? log : {},
    choices: choices && typeof choices === "object" ? choices : {},
    profile: profile && typeof profile === "object" ? { name: String(profile.name || ""), uid: String(profile.uid || "") } : null,
    group: group && typeof group.url === "string" && typeof group.code === "string" && group.url && group.code
      ? { url: group.url, code: group.code } : null
  };
}

/** Número como en la v1.2 ("22,5" → 22.5). Vacío o inválido → null. */
function num(v) {
  if (v === "" || v == null) return null;
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Normaliza una entrada de la v1.2 (de cualquier fuente). null si no sirve. */
function entrada(e, extra = {}) {
  if (!e || typeof e !== "object") return null;
  const date = String(e.date || "").slice(0, 10);
  if (!FECHA.test(date)) return null;
  return {
    id: String(e.id || ""),
    date,
    day: String(e.day || ""),
    slot: Number.isFinite(+e.slot) ? +e.slot : 0,
    opt: String(e.opt || ""),
    sets: Array.isArray(e.sets) ? e.sets.map((s) => ({ w: num(s?.w), r: num(s?.r) })) : [],
    updated: +e.updated || 0,
    ...extra
  };
}

/** Entradas de rutina-log (objeto id → entrada). */
export function entradasTelefono(log) {
  return Object.values(log && typeof log === "object" ? log : {}).map((e) => entrada(e)).filter(Boolean);
}

/**
 * Lee un respaldo .json de la v1.2. Devuelve {entradas, choices, profile}
 * o null si el archivo no es un respaldo de la v1.2.
 */
export function leerRespaldo(texto) {
  let d;
  try { d = JSON.parse(texto); } catch { return null; }
  if (!d || d.app !== "rutina-5-dias" || !d.log || typeof d.log !== "object") return null;
  return {
    entradas: entradasTelefono(d.log),
    choices: d.choices && typeof d.choices === "object" ? d.choices : {},
    profile: d.profile && typeof d.profile === "object" ? { name: String(d.profile.name || ""), uid: String(d.profile.uid || "") } : null
  };
}

/** Filas de la hoja del grupo → entradas (como rowToEntry() de la v1.2), con usuario y usuarioId. */
export function entradasHoja(rows) {
  return (Array.isArray(rows) ? rows : []).map((r) => {
    if (!r || !r.id) return null;
    let sets = [];
    try { sets = typeof r.series === "string" ? JSON.parse(r.series || "[]") : r.series || []; } catch { sets = []; }
    return entrada({
      id: r.id, date: r.fecha, day: r.dia, slot: r.ejercicio, opt: r.opcion, sets, updated: r.actualizado
    }, { usuario: String(r.usuario || "").trim(), usuarioId: String(r.usuario_id || "") });
  }).filter(Boolean);
}

const norm = (s) => String(s || "").trim().toLowerCase();

/**
 * Nombres que hay en la hoja: [{clave, nombre, n, preseleccion}], por nombre.
 * Se preselecciona el que tiene filas con el usuario_id de rutina-profile
 * (si hay varios, el de más filas).
 */
export function nombresHoja(entradas, uidV1) {
  const m = new Map();
  for (const e of entradas) {
    const clave = norm(e.usuario);
    if (!clave) continue;
    if (!m.has(clave)) m.set(clave, { clave, nombre: e.usuario, n: 0, mios: 0 });
    const x = m.get(clave);
    x.n++;
    if (uidV1 && e.usuarioId === uidV1) x.mios++;
  }
  const lista = [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const mejor = lista.filter((x) => x.mios > 0).sort((a, b) => b.mios - a.mios || b.n - a.n)[0];
  return lista.map(({ mios, ...x }) => ({ ...x, preseleccion: !!mejor && x.clave === mejor.clave }));
}

export const filtrarPorNombre = (entradas, clave) => entradas.filter((e) => norm(e.usuario) === clave);

/**
 * Link y código de la hoja. Acepta el link de invitación de la v1.2
 * (…/rutina/?g={link}&c={código}) o el link https de Apps Script con el
 * código aparte. Devuelve {url, code} o {error}.
 */
export function leerLinkHoja(texto, codigo = "") {
  const t = String(texto || "").trim();
  let url = t, code = String(codigo || "").trim();
  try {
    const u = new URL(t);
    const g = u.searchParams.get("g"), c = u.searchParams.get("c");
    if (g) { url = g.trim(); if (c && !code) code = c.trim(); }
  } catch { /* no es un link: se valida abajo */ }
  if (!/^https:\/\/\S+$/.test(url)) return { error: "Pega el link de la hoja (https://…/exec) o el link de invitación de la v1.2." };
  if (!code) return { error: "Falta el código del grupo." };
  return { url, code };
}

/** Dirección para leer la hoja (igual que la v1.2). */
export function urlHoja(url, code, ahora = Date.now()) {
  return url + (url.includes("?") ? "&" : "?") + "group=" + encodeURIComponent(code) + "&t=" + ahora;
}

/** Día de la rutina que contiene cada bloque: bloqueId → diaId. */
function diasPorBloque(rutina) {
  const m = new Map();
  (rutina?.dias || []).forEach((d) => (d.bloques || []).forEach((b) => m.set(b.id, d.id)));
  return m;
}

/**
 * Traduce entradas de la v1.2 a registros de la v2.
 * Válida = al menos una serie con reps > 0 (las vacías se ignoran).
 * @returns {{registros: Map, noReconocidas: Array, vacias: number, rango: {desde, hasta}|null}}
 *   registros: id → datos del registro (sin `actualizado`, lo pone db.js)
 *   noReconocidas: {fecha, day, slot, opt}
 */
export function traducir(entradas, { tabla, rutina, uid, grupoId = null, origen }) {
  const dias = diasPorBloque(rutina);
  const registros = new Map();
  const noReconocidas = [];
  let vacias = 0, desde = null, hasta = null;
  for (const e of entradas) {
    const series = e.sets.filter((s) => s && s.r > 0).map((s) => ({ kg: s.w > 0 ? s.w : 0, reps: s.r }));
    if (!series.length) { vacias++; continue; }
    const bloqueId = tabla?.dias?.[`${e.day}-${e.slot}`]?.bloque;
    const ejercicioId = Object.prototype.hasOwnProperty.call(tabla?.opciones || {}, e.opt) ? tabla.opciones[e.opt] : null;
    const diaId = bloqueId ? dias.get(bloqueId) : null;
    if (!bloqueId || !ejercicioId || !diaId) {
      noReconocidas.push({ fecha: e.date, day: e.day, slot: e.slot, opt: e.opt });
      continue;
    }
    const id = idRegistro(uid, e.date, bloqueId);
    const previo = registros.get(id);
    if (previo && previo.v1Actualizado >= e.updated) continue; // misma fecha y bloque: gana el más nuevo
    registros.set(id, {
      uid, fecha: e.date, rutinaId: RUTINA_V1, diaId, bloqueId, ejercicioId, soloHoy: false,
      series: series.slice(0, 20), grupoId: grupoId ?? null, origen, v1Id: e.id, v1Actualizado: e.updated
    });
    if (!desde || e.date < desde) desde = e.date;
    if (!hasta || e.date > hasta) hasta = e.date;
  }
  noReconocidas.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  return { registros, noReconocidas, vacias, rango: desde ? { desde, hasta } : null };
}

/**
 * Qué hacer con cada registro traducido, según lo que ya hay en la v2.
 * @param {Map} registros   id → datos (de traducir)
 * @param {Map} existentes  id → {origen, v1Actualizado} (del servidor)
 * @returns {{nuevos: string[], actualizar: string[], yaEnV2: string[], yaTraidos: string[]}}
 *  - no existe → nuevo
 *  - existe y lo anotó la v2 (origen "v2" o sin origen) → no se pisa
 *  - existe y vino de la v1.2 → se reemplaza solo si este es más nuevo
 */
export function planear(registros, existentes) {
  const r = { nuevos: [], actualizar: [], yaEnV2: [], yaTraidos: [] };
  for (const [id, datos] of registros) {
    const x = existentes.get(id);
    if (!x) r.nuevos.push(id);
    else if (!String(x.origen || "").startsWith("v1-")) r.yaEnV2.push(id);
    else if (!(+x.v1Actualizado > 0) || datos.v1Actualizado > +x.v1Actualizado) r.actualizar.push(id);
    else r.yaTraidos.push(id);
  }
  return r;
}

/**
 * Elecciones de la v1.2 (por índice) → {bloqueId: ejercicioId}, SOLO para
 * los bloques que todavía no tienen elección en la v2.
 */
export function eleccionesATraer(choices, tabla, eleccionesV2 = {}) {
  const out = {};
  for (const [k, v] of Object.entries(choices && typeof choices === "object" ? choices : {})) {
    const d = tabla?.dias?.[k];
    const i = Number(v);
    if (!d || !Number.isInteger(i) || i < 0) continue;
    const ej = d.opcionesPorIndice?.[i];
    if (!ej) continue;
    if (eleccionesV2[d.bloque]) continue;
    out[d.bloque] = ej;
  }
  return out;
}

/** ¿Hay registros de la v1.2 en este teléfono? (alguna entrada con series hechas) */
export function hayRegistrosV1(log) {
  return entradasTelefono(log).some((e) => e.sets.some((s) => s.r > 0));
}

/** Rango de fechas de entradas con series hechas (para mostrar las fuentes). */
export function resumenEntradas(entradas) {
  let n = 0, desde = null, hasta = null;
  for (const e of entradas) {
    if (!e.sets.some((s) => s.r > 0)) continue;
    n++;
    if (!desde || e.date < desde) desde = e.date;
    if (!hasta || e.date > hasta) hasta = e.date;
  }
  return { n, rango: desde ? { desde, hasta } : null };
}

let tablaCache = null;
/** Descarga v2/data/migracion_v1.json (una vez por sesión). */
export async function cargarTabla() {
  if (tablaCache) return tablaCache;
  const r = await fetch(new URL("../data/migracion_v1.json", import.meta.url), { cache: "no-cache" });
  if (!r.ok) throw new Error("tabla");
  const t = await r.json();
  if (!t?.dias || !t?.opciones) throw new Error("tabla");
  tablaCache = t;
  return t;
}
