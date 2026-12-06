// Superserie (H14, F-56): dos bloques seguidos del día, sin descanso entre ellos
// y con un solo descanso al final. Se activa solo para una sesión y no se
// escribe en la rutina: la app decide si se puede con reglas sobre la librería.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).

/** Reps mínimas del rango para entrar en una superserie (fuera los pesados de 6–8). */
export const REPS_MIN_SUPERSERIE = 8;
/** Casillas mínimas de la sesión en cada bloque. */
export const CASILLAS_MIN_SUPERSERIE = 2;

/**
 * Bloques A1 activados para la fecha de la sesión (mismo patrón que soloHoy:
 * si la fecha guardada no es la de la sesión, no hay ninguna).
 * @param {{fecha, pares}|null} superseries  campo `superseries` de elecciones
 * @param {string} fecha
 * @returns {string[]}
 */
export function superseriesDe(superseries, fecha) {
  if (!superseries || superseries.fecha !== fecha || !Array.isArray(superseries.pares)) return [];
  return superseries.pares.filter((x) => typeof x === "string" && x);
}

/**
 * Parejas válidas del día: A1 → A2 (el bloque inmediatamente siguiente). Se
 * descartan los A1 de otro día, el último bloque y los solapes: un bloque está
 * como mucho en una superserie, y solo de 2 ejercicios (no hay tri-series).
 * @param {string[]} pares     bloques A1 guardados, en el orden en que se activaron
 * @param {string[]} idsDelDia ids de los bloques del día, en orden
 * @returns {Map<string, string>}
 */
export function paresDelDia(pares, idsDelDia) {
  const ids = Array.isArray(idsDelDia) ? idsDelDia : [];
  const out = new Map(), usados = new Set();
  for (const a1 of Array.isArray(pares) ? pares : []) {
    const i = ids.indexOf(a1);
    if (i < 0 || i >= ids.length - 1) continue;
    const a2 = ids[i + 1];
    if (usados.has(a1) || usados.has(a2)) continue;
    usados.add(a1); usados.add(a2);
    out.set(a1, a2);
  }
  // En el orden del día (para las letras A, B, C…).
  return new Map([...out].sort((x, y) => ids.indexOf(x[0]) - ids.indexOf(y[0])));
}

/**
 * ¿El bloque A puede formar una superserie con el siguiente, B? Reglas (en este orden, para
 * el motivo): bloque siguiente, músculo principal distinto, repsMin ≥ 8 en los dos, no los dos
 * compuestos, al menos 2 casillas en la sesión, no en descarga, ninguno ya en otra superserie.
 * @param {object} op
 * @param {{ejercicio, repsMin, casillas}|null} op.a  bloque A con el ejercicio elegido HOY
 * @param {{ejercicio, repsMin, casillas}|null} op.b  el bloque siguiente (null = A es el último)
 * @param {boolean} [op.descarga]  la fase de la sesión es de descarga (en adaptación SÍ se permite)
 * @param {boolean} [op.ocupado]   alguno de los dos ya está en otra superserie de hoy
 * @returns {{ok: true} | {ok: false, motivo: string}}
 */
export function compatibles({ a, b, descarga = false, ocupado = false }) {
  const no = (motivo) => ({ ok: false, motivo });
  if (!a || !b) return no("ya no es el bloque siguiente");
  const ea = a.ejercicio, eb = b.ejercicio;
  if (!ea || !eb) return no("falta el ejercicio");
  if (ea.musculoPrincipal && ea.musculoPrincipal === eb.musculoPrincipal) return no("mismo músculo principal");
  for (const x of [a, b]) {
    if (!(Number(x.repsMin) >= REPS_MIN_SUPERSERIE)) return no(`${x.ejercicio.nombre} es de pocas reps`);
  }
  if (ea.mecanica === "compuesto" && eb.mecanica === "compuesto") return no("los dos son compuestos");
  if (!(a.casillas >= CASILLAS_MIN_SUPERSERIE) || !(b.casillas >= CASILLAS_MIN_SUPERSERIE)) return no("menos de 2 series");
  if (descarga) return no("semana de descarga");
  if (ocupado) return no("ya está en otra superserie");
  return { ok: true };
}

/**
 * Orden alternado de las series que cuentan (los calentamientos se hacen antes,
 * cada uno en su tarjeta, y no se alternan):
 * A1 S1 → A2 S1 → descanso → A1 S2 → A2 S2 → descanso… Si uno tiene más series,
 * las que sobran van al final con su descanso normal.
 * @param {Array<{j, k}>} filasA1  de filasRegistro (k = null en un calentamiento)
 * @param {Array<{j, k}>} filasA2
 * @returns {Array<{lado: 0|1, j: number, k: number, descanso: null|"mayor"|"propio"}>}
 *   lado 0 = A1, 1 = A2; descanso = qué descanso arranca al completar ese paso
 *   (null = ninguno: se pasa directo al otro ejercicio; "mayor" = el mayor de los dos bloques).
 */
export function ordenAlternado(filasA1, filasA2) {
  const porK = (filas) => new Map((Array.isArray(filas) ? filas : []).filter((f) => f && f.k != null).map((f) => [f.k, f.j]));
  const m1 = porK(filasA1), m2 = porK(filasA2);
  const max = Math.max(-1, ...m1.keys(), ...m2.keys());
  const out = [];
  for (let k = 0; k <= max; k++) {
    const en1 = m1.has(k), en2 = m2.has(k);
    if (en1) out.push({ lado: 0, j: m1.get(k), k, descanso: en2 ? null : "propio" });
    if (en2) out.push({ lado: 1, j: m2.get(k), k, descanso: en1 ? "mayor" : "propio" });
  }
  return out;
}

/**
 * Qué pasa al completar la serie k del lado `lado`.
 * @param {Array} orden  de ordenAlternado()
 * @param {0|1} lado
 * @param {number} k
 * @param {(paso) => boolean} hecha  ¿ese paso ya está completo?
 * @returns {{descanso: null|"mayor"|"propio", siguiente: object|null}}
 *   siguiente = el primer paso sin hacer después de este (si no hay, desde el
 *   principio); null si ya está todo.
 */
export function trasCompletar(orden, lado, k, hecha) {
  const lista = Array.isArray(orden) ? orden : [];
  const i = lista.findIndex((p) => p.lado === lado && p.k === k);
  const descanso = i >= 0 ? lista[i].descanso : null;
  const resto = i >= 0 ? [...lista.slice(i + 1), ...lista.slice(0, i)] : lista;
  return { descanso, siguiente: resto.find((p) => !hecha(p)) || null };
}

/**
 * Nombre corto de un ejercicio para el botón "Superserie con…" (la librería no
 * tiene un campo corto): sin lo que va entre paréntesis y cortado en el primer
 * " en ", " con ", " a una " o " a un ".
 * "Extensión de tríceps en polea con cuerda" → "Extensión de tríceps".
 */
export function nombreCorto(nombre) {
  let t = String(nombre ?? "").replace(/\s*\([^)]*\)/g, "").trim();
  const lower = t.toLocaleLowerCase("es");
  const cortes = [" en ", " con ", " a una ", " a un "].map((c) => lower.indexOf(c)).filter((i) => i > 0);
  if (cortes.length) t = t.slice(0, Math.min(...cortes));
  return t || String(nombre ?? "");
}

/** Letra de la superserie número i del día: A, B, C… */
export const letraSuperserie = (i) => String.fromCharCode(65 + (i % 26));

/**
 * Etiquetas A1/A2 (B1/B2…) de los registros de UNA fecha, para el Historial y el
 * resumen. Cada registro guardado en una superserie lleva `superserie: <bloqueId de A1>`.
 * Solo se marcan las parejas con los dos registros presentes (con series).
 * @param {Iterable} registros  registros de esa fecha (con series)
 * @param {(r) => number} [ordenDe]  posición del registro en el día (para la letra)
 * @returns {Map<object, string>} registro → "A1" | "A2" | "B1"…
 */
export function etiquetasSuperserie(registros, ordenDe = () => 0) {
  const grupos = new Map();
  for (const r of registros || []) {
    const p = r?.superserie;
    if (typeof p !== "string" || !p) continue;
    if (!grupos.has(p)) grupos.set(p, { a1: null, a2: null });
    const g = grupos.get(p);
    if (r.bloqueId === p) g.a1 = g.a1 || r; else g.a2 = g.a2 || r;
  }
  const pares = [...grupos.values()].filter((g) => g.a1 && g.a2);
  pares.sort((x, y) => ordenDe(x.a1) - ordenDe(y.a1) || (x.a1._ms || 0) - (y.a1._ms || 0));
  const out = new Map();
  pares.forEach((g, i) => {
    const L = letraSuperserie(i);
    out.set(g.a1, `${L}1`);
    out.set(g.a2, `${L}2`);
  });
  return out;
}

/**
 * Valor del campo `superserie` de un registro al guardarlo (undefined = sin campo).
 * En la sesión, lo dice la pareja activa; un registro de otro día conserva el suyo.
 * @param {object} op
 * @param {string} op.fechaRegistro
 * @param {string} op.fechaSesion
 * @param {string|null} op.activa  bloqueId de A1 si el bloque está en una superserie activa
 * @param {string|undefined} op.antes  lo que tenía el registro
 */
export function campoSuperserie({ fechaRegistro, fechaSesion, activa, antes }) {
  if (fechaRegistro !== fechaSesion) return typeof antes === "string" && antes ? antes : undefined;
  return activa || undefined;
}
