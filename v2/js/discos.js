// Calculadora de discos por lado (H13, F-41).
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// La casilla del registro es el peso de los DISCOS de los dos lados (desde el H9).
// Por lado = discos ÷ 2, repartido con los discos que hay en el gimnasio de la
// persona (usuarios/{uid}.discosDisponibles; si no está, DISCOS_DEFECTO). Los
// discos van en pares y no se limita cuántos hay de cada medida.
// Regla (decisión de Pedro): lo más cercano por debajo; con eso, la menor cantidad
// de discos; si hay empate, la que usa más discos de 20 (el más común) y, después,
// la que empieza por los más grandes. Se muestra de mayor a menor.
//   30 → 20 + 10 · 23,75 → 20 + 2,5 + 1,25 · 50 → 25 + 25
import { fkg, tipoDe } from "./registro.js";
import { tipoCarga } from "./carga.js";

export const DISCOS_DEFECTO = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DISCO_MIN = 0.25, DISCO_MAX = 50;
const UNIDAD = 0.25;            // todos los discos van en pasos de 0,25 kg
const MAX_LADO = 300;           // kg por lado que se calculan (más que eso: no se muestra)
const BARRAS = new Set(["barra", "barra_z", "smith"]);

const r2 = (n) => Math.round(n * 100) / 100;
const multiplo = (n) => Math.abs(n / UNIDAD - Math.round(n / UNIDAD)) < 1e-9;

/** ¿Es una medida de disco válida? (0,25 a 50 kg, en pasos de 0,25) */
export const discoValido = (n) => typeof n === "number" && Number.isFinite(n) && n >= DISCO_MIN && n <= DISCO_MAX && multiplo(n);

/**
 * Discos disponibles: los guardados (válidos, sin repetir, de mayor a menor) o,
 * si no hay lista guardada, los de por defecto.
 */
export function discosValidos(lista) {
  if (!Array.isArray(lista)) return [...DISCOS_DEFECTO];
  return [...new Set(lista.filter(discoValido).map(r2))].sort((a, b) => b - a);
}

/** Lee un disco escrito por la persona ("2,5" → 2.5). null si no es válido. */
export function leerDisco(texto) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return discoValido(n) ? r2(n) : null;
}

/** ¿El ejercicio se carga con discos en una barra o máquina? (para mostrar "Por lado") */
export function usaDiscos(e, equipo) {
  if (!e || tipoDe(e) !== "peso") return false;
  return BARRAS.has(e.equipo) || tipoCarga(e, equipo) === "discos";
}

// ¿a es mejor que b? (mismo total): menos discos, más de 20, empieza por los más grandes.
function mejor(a, b) {
  if (!b) return true;
  if (a.lista.length !== b.lista.length) return a.lista.length < b.lista.length;
  if (a.n20 !== b.n20) return a.n20 > b.n20;
  for (let i = 0; i < a.lista.length; i++) if (a.lista[i] !== b.lista[i]) return a.lista[i] > b.lista[i];
  return false;
}

const memo = new Map();
/** Mejor combinación para cada total de 0 a `t` unidades (programación dinámica). */
function tabla(t, discos) {
  const clave = `${t}|${discos.join(",")}`;
  if (memo.has(clave)) return memo.get(clave);
  const u = discos.map((d) => Math.round(d / UNIDAD));
  const best = new Array(t + 1).fill(null);
  best[0] = { lista: [], n20: 0 };
  for (let s = 1; s <= t; s++) {
    for (let i = 0; i < u.length; i++) {
      const prev = s - u[i] >= 0 ? best[s - u[i]] : null;
      if (!prev) continue;
      const lista = [...prev.lista, discos[i]].sort((a, b) => b - a);
      const cand = { lista, n20: prev.n20 + (discos[i] === 20 ? 1 : 0) };
      if (mejor(cand, best[s])) best[s] = cand;
    }
  }
  if (memo.size > 200) memo.clear();
  memo.set(clave, best);
  return best;
}

/**
 * Discos por lado.
 * @param {number} kgDiscos  lo anotado en la casilla (discos de los dos lados)
 * @param {number[]} [disponibles] discos del gimnasio (ver discosValidos)
 * @returns {{lado: number, discos: number[], faltan: number}|null} null si no hay kg o es demasiado
 */
export function porLado(kgDiscos, disponibles = DISCOS_DEFECTO) {
  if (typeof kgDiscos !== "number" || !Number.isFinite(kgDiscos) || kgDiscos < 0) return null;
  const lado = r2(kgDiscos / 2);
  if (lado > MAX_LADO) return null;
  const discos = discosValidos(disponibles);
  if (!discos.length || lado === 0) return { lado, discos: [], faltan: lado };
  const t = Math.floor(lado / UNIDAD + 1e-9);
  const best = tabla(t, discos);
  for (let s = t; s >= 0; s--) {
    if (best[s]) return { lado, discos: [...best[s].lista], faltan: r2(lado - s * UNIDAD) };
  }
  return { lado, discos: [], faltan: lado };
}

/** "20 + 5 + 1,25", "20 + 2,5 (faltan 0,5 kg por lado)" o "sin discos". */
export function textoLado(r) {
  if (!r) return "";
  const lista = r.discos.map(fkg).join(" + ");
  if (!(r.faltan > 0)) return lista || "sin discos";
  return `${lista || "sin discos"} (faltan ${fkg(r.faltan)} kg por lado)`;
}

/** Versión corta para la sugerencia: "20 + 10" o "20 + 2,5; faltan 0,5 kg". */
export function textoLadoCorto(r) {
  if (!r || !r.discos.length) return "";
  const lista = r.discos.map(fkg).join(" + ");
  return r.faltan > 0 ? `${lista}; faltan ${fkg(r.faltan)} kg` : lista;
}
