// Peso de la barra o de la máquina (H9, F-29) y cómo se carga cada máquina (H12.1).
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// La casilla del registro es el peso de los DISCOS. En los ejercicios con
// barra, barra Z, Smith o máquina de discos, la app suma el peso base (la barra
// o la máquina sin discos) para el 1RM, "mejoró", la sugerencia y el calentamiento.
// El peso base de cada ejercicio está en usuarios/{uid}/equipo/{ejercicioId}:
//   {pesoBaseKg: número | null ("No sé"), aplicarAAnteriores: true | false | null (no se preguntó),
//    carga: "placas" | "discos" | null (H12.1: cómo se carga SU máquina; null = el de la librería)}
// Cada registro nuevo guarda `pesoBaseKg` del momento. Los registros viejos no se tocan.
// H12.3: las máquinas con `cargaFija: true` (el nombre ya dice "de placas" o
// "de discos") usan siempre el tipo de su `equipo`: no se pregunta ni se cambia.
// Las que tienen `pareja` muestran el botón para pasar a la otra versión.
import { tipoDe, seriesQueCuentan } from "./registro.js";

// Equipo que lleva peso base y cómo se llama en la pantalla (las máquinas, según tipoCarga).
const BASE = { barra: "barra", barra_z: "barra", smith: "maquina" };
// Máquinas que se cargan de una de dos formas y su valor por defecto (el de la librería).
const MAQUINAS = { maquina_selector: "placas", maquina_discos: "discos" };
const CARGAS = new Set(["placas", "discos"]);

/** ¿Es una máquina de placas o de discos (tipo peso)? (H12.3: con carga fija o no.) */
export const preguntaCarga = (e) => !!e && tipoDe(e) === "peso" && !!MAQUINAS[e.equipo];

/**
 * H12.3: ¿se puede preguntar y cambiar cómo se carga? Solo en las máquinas sin
 * `cargaFija` (ahí se muestra "¿Cómo se carga esta máquina?" y "Placas · cambiar").
 */
export const cargaElegible = (e) => preguntaCarga(e) && e.cargaFija !== true;

/** Tipo según la respuesta guardada o la librería (la regla del H12.1, sin mirar `cargaFija`). */
function tipoGuardado(e, equipo) {
  if (!preguntaCarga(e)) return null;
  return CARGAS.has(equipo?.carga) ? equipo.carga : MAQUINAS[e.equipo];
}

/**
 * H12.1: cómo se carga la máquina para ESTA persona: lo que guardó en su
 * documento de equipo o, si no hay, el de la librería. null si no es una máquina
 * de placas o de discos. Es la única función que decide el tipo efectivo.
 * H12.3: con `cargaFija`, siempre el de su `equipo` (no mira lo guardado).
 * @param {object} e        ejercicio
 * @param {object} [equipo] usuarios/{uid}/equipo/{ejercicioId}
 * @returns {"placas"|"discos"|null}
 */
export function tipoCarga(e, equipo) {
  if (!preguntaCarga(e)) return null;
  return e.cargaFija === true ? MAQUINAS[e.equipo] : tipoGuardado(e, equipo);
}

/**
 * H12.3: si la persona había contestado una carga distinta de la de una
 * máquina con carga fija, lo que contestó ("placas" | "discos"); si no, null.
 * La respuesta guardada no se borra: solo se avisa.
 */
export function cargaContraria(e, equipo) {
  if (!preguntaCarga(e) || e.cargaFija !== true || !CARGAS.has(equipo?.carga)) return null;
  return equipo.carga !== MAQUINAS[e.equipo] ? equipo.carga : null;
}

/** Texto del aviso de cargaContraria: "Antes marcaste esta máquina como de discos. Esta es la versión de placas." */
export function textoContraria(e, equipo) {
  const c = cargaContraria(e, equipo);
  return c ? `Antes marcaste esta máquina como de ${c}. Esta es la versión de ${MAQUINAS[e.equipo]}.` : "";
}

/**
 * H12.3: la otra versión de la misma máquina (placas ↔ discos), si existe y
 * está activa en la librería: {id, version, texto}. null si no.
 * @param {object} e
 * @param {Map} ejercicios  id → ejercicio
 */
export function parejaDe(e, ejercicios) {
  if (!e?.pareja || e.pareja === e.id) return null;
  const p = ejercicios?.get?.(e.pareja);
  const version = p ? MAQUINAS[p.equipo] : null;
  if (!p || p.activo === false || !version) return null;
  return { id: p.id, version, texto: `Cambiar a máquina de ${version}` };
}

/** Valor de `equipo` que corresponde al tipo efectivo (para la etiqueta y el color). */
export function equipoEfectivo(e, equipo) {
  const t = tipoCarga(e, equipo);
  return t ? (t === "discos" ? "maquina_discos" : "maquina_selector") : e?.equipo;
}

/**
 * "barra" | "maquina" | null: qué pregunta hacer (solo tipoRegistro peso).
 * Con `anterior` (H12.3), según la regla de antes de `cargaFija` (para los
 * registros que no guardaron `pesoBaseKg`).
 */
export function tipoBase(e, equipo, anterior = false) {
  if (!e || tipoDe(e) !== "peso") return null;
  if (MAQUINAS[e.equipo]) return (anterior ? tipoGuardado(e, equipo) : tipoCarga(e, equipo)) === "discos" ? "maquina" : null;
  return BASE[e.equipo] || null;
}

/** ¿El ejercicio suma un peso base a los discos (para esta persona)? */
export const usaPesoBase = (e, equipo) => !!tipoBase(e, equipo);

/** "la barra" o "la máquina" (para los textos). */
export const nombreBase = (e) => (e?.equipo === "barra" || e?.equipo === "barra_z" ? "la barra" : "la máquina");

/** Botones rápidos de la pregunta según el equipo (Smith y máquina: solo campo libre). */
export function opcionesRapidas(e) {
  if (e?.equipo === "barra") return [20, 15, 10];
  if (e?.equipo === "barra_z") return [10, 7];
  return [];
}

/** Número válido de peso base (0–500 kg) o null. */
export function pesoBaseValido(v) {
  const n = typeof v === "number" ? v : Number(String(v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 500 && String(v ?? "").trim() !== "" ? Math.round(n * 100) / 100 : null;
}

/**
 * Peso base que corresponde a un registro:
 *  - si el registro guardó `pesoBaseKg`, ese (null = "No sé" en ese momento → 0);
 *  - si no lo tiene (registro anterior al H9 o sin peso base anotado), el del
 *    equipo solo si la persona dijo que sus registros anteriores eran solo de
 *    discos (`aplicarAAnteriores === true`); si no, 0.
 */
export function pesoBaseDe(registro, equipo) {
  if (registro && Object.prototype.hasOwnProperty.call(registro, "pesoBaseKg")) {
    return typeof registro.pesoBaseKg === "number" && registro.pesoBaseKg > 0 ? registro.pesoBaseKg : 0;
  }
  return equipo?.aplicarAAnteriores === true && typeof equipo.pesoBaseKg === "number" && equipo.pesoBaseKg > 0
    ? equipo.pesoBaseKg : 0;
}

/**
 * Peso base actual del ejercicio (para registros nuevos y para mostrar los
 * discos). Con `e`, 0 si la máquina está en placas (el peso guardado se
 * conserva para cuando vuelva a discos).
 */
export function pesoBaseActual(equipo, e) {
  if (e && !usaPesoBase(e, equipo)) return 0;
  return typeof equipo?.pesoBaseKg === "number" && equipo.pesoBaseKg > 0 ? equipo.pesoBaseKg : 0;
}

/**
 * Carga total: devuelve una copia del registro con cada `kg` = discos + peso base.
 * Solo cambia las series que tienen reps (las vacías quedan igual). Si el
 * ejercicio no lleva peso base, devuelve el mismo registro.
 * Con `e` (H12.1):
 *  - solo tipoRegistro peso;
 *  - si el registro guardó `pesoBaseKg`, ese manda (dice cómo se cargó ese día,
 *    también en los registros de otro miembro, cuyo equipo no se conoce);
 *  - si no lo guardó, solo si el ejercicio lleva peso base para esta persona
 *    (tipoCarga: una máquina en placas no suma nada) y aplicarAAnteriores.
 *    H12.3: esos registros siguen la regla de antes (la respuesta guardada, sin
 *    mirar `cargaFija`), para que sus totales no cambien.
 * @param {object} registro
 * @param {object|undefined} equipo  usuarios/{uid}/equipo/{ejercicioId} (o undefined)
 * @param {object} [e]               ejercicio
 */
export function cargaTotal(registro, equipo, e) {
  if (e) {
    if (tipoDe(e) !== "peso") return registro;
    const guardado = registro && Object.prototype.hasOwnProperty.call(registro, "pesoBaseKg");
    if (!guardado && !tipoBase(e, equipo, true)) return registro;
  }
  const base = pesoBaseDe(registro, equipo);
  if (!base || !Array.isArray(registro?.series)) return registro;
  return {
    ...registro,
    series: registro.series.map((s) => (s && s.reps > 0 ? { ...s, kg: Math.round(((s.kg > 0 ? s.kg : 0) + base) * 100) / 100 } : s))
  };
}

/**
 * Aplica cargaTotal a una lista de registros. `equipoDe(ejercicioId)` devuelve
 * el documento de equipo.
 */
export function conCargaTotal(registros, ejercicios, equipoDe) {
  const out = [];
  for (const r of registros) {
    const e = ejercicios.get(r?.ejercicioId);
    out.push(e ? cargaTotal(r, equipoDe(r.ejercicioId), e) : r);
  }
  return out;
}

/** "+ 20 kg barra", "+ 45 kg máquina" o "+ ? kg barra" (sin dato o "No sé"). "" si no lleva peso base. */
export function etiquetaBase(e, equipo) {
  const t = tipoBase(e, equipo);
  if (!t) return "";
  const kg = typeof equipo?.pesoBaseKg === "number" ? String(equipo.pesoBaseKg).replace(".", ",") : "?";
  return `+ ${kg} kg ${t === "barra" ? "barra" : "máquina"}`;
}

/**
 * ¿Hay que preguntar si los registros anteriores eran solo de discos? Solo si
 * el peso nuevo es un número, todavía no se preguntó y hay registros de ese
 * ejercicio sin `pesoBaseKg` con algún kg anotado.
 */
export function hayQuePreguntarAnteriores(registros, ejercicioId, equipo, pesoNuevo) {
  if (typeof pesoNuevo !== "number" || pesoNuevo <= 0) return false;
  if (equipo && typeof equipo.aplicarAAnteriores === "boolean") return false;
  for (const r of registros) {
    if (r?.ejercicioId !== ejercicioId || Object.prototype.hasOwnProperty.call(r, "pesoBaseKg")) continue;
    if (seriesQueCuentan(r.series).some((s) => s && s.reps > 0 && s.kg > 0)) return true;
  }
  return false;
}

/**
 * H9 + H12.3: `pesoBaseKg` que lleva un registro al guardarlo (undefined = sin el campo).
 *  - Si el ejercicio lleva peso base: en la sesión de hoy, en un registro nuevo
 *    o si cambió el ejercicio va el peso base actual (si ya está anotado); un
 *    registro de otro día conserva el que tenía; si no tiene, sigue sin él.
 *  - Si no lleva (placas, mancuernas…): sin el campo. H12.3: en una máquina con
 *    `cargaFija`, un registro de otro día del mismo ejercicio conserva el que
 *    tenía (dice cómo se cargó ese día) y uno de hoy, nuevo o que cambió de
 *    ejercicio guarda 0 (así no se confunde con los registros viejos sin el campo,
 *    que siguen la regla de "aplicar a los anteriores").
 * @param {object} op
 * @param {object} op.e        ejercicio del registro
 * @param {object} [op.equipo] documento de equipo (undefined = no anotado)
 * @param {object} [op.antes]  el registro como estaba guardado (o undefined si es nuevo)
 * @param {object} op.final    el registro que se va a guardar (fecha, ejercicioId)
 * @param {string} op.hoy      fecha de hoy (AAAA-MM-DD)
 * @returns {number|null|undefined}
 */
export function pesoBaseAlGuardar({ e, equipo, antes, final, hoy }) {
  const mismoEj = !!antes && antes.ejercicioId === final.ejercicioId;
  const tenia = mismoEj && Object.prototype.hasOwnProperty.call(antes, "pesoBaseKg");
  const deHoy = final.fecha === hoy || !antes || !mismoEj;
  if (!usaPesoBase(e, equipo)) {
    if (!preguntaCarga(e) || e.cargaFija !== true) return undefined;
    return deHoy ? 0 : tenia ? antes.pesoBaseKg : undefined;
  }
  if (equipo && deHoy) return equipo.pesoBaseKg ?? null;
  return tenia ? antes.pesoBaseKg : undefined;
}
