// Tarjeta abierta (H12.1, H12.2): "Ver más" sin sorpresas, "Buscar por nombre"
// y "Ya está en…". Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
// "Buscar por nombre" vive en calidad.js (junto a `normalizar`, que también usa
// la hoja "Cambiar ejercicio"); aquí se reexporta para la tarjeta.
export { buscarPorNombre } from "./calidad.js";

/**
 * Orden de "Ver más" (y de los resultados de la búsqueda): primero los
 * ejercicios libres, en el orden recibido; al final los que ya son la elección
 * de OTRO bloque del mismo día, con el nombre de ese bloque en `yaEn`.
 * @param {Array<object>} lista
 * @param {Map<string, string>} usadoEn  ejercicioId → nombre del bloque
 * @returns {Array<{e: object, yaEn: string|null}>}
 */
export function ordenarVerMas(lista, usadoEn = new Map()) {
  const libres = [], usados = [];
  for (const e of lista || []) {
    if (!e) continue;
    const yaEn = usadoEn.get(e.id) || null;
    (yaEn ? usados : libres).push({ e, yaEn });
  }
  return [...libres, ...usados];
}

// ---------- H12.2: la búsqueda no esconde nada y "Ya está en…" en todas las listas ----------

/**
 * Dónde se ve ya cada ejercicio en la tarjeta abierta (para la etiqueta de la
 * búsqueda). La elección habitual gana; después Recomendados, Último hecho y
 * Favoritos.
 * @param {{hab?: object, rec?: Array<object>, ultimo?: {e: object}|null, favs?: Array<object>}} sec
 * @returns {Map<string, string>}  ejercicioId → etiqueta
 */
export function dondeSeVe({ hab = null, rec = [], ultimo = null, favs = [] } = {}) {
  const m = new Map();
  const poner = (x, t) => { if (x && !m.has(x.id)) m.set(x.id, t); };
  poner(hab, "Tu elección");
  rec.forEach((x) => poner(x, "En Recomendados"));
  poner(ultimo?.e, "En Último hecho");
  favs.forEach((x) => poner(x, "En Favoritos"));
  return m;
}

/**
 * Resultados de "Buscar por nombre": TODOS los que coinciden, en el orden
 * recibido, con los ya usados en otro bloque del día al final (`yaEn`) y, si ya
 * se ven arriba, dónde (`arriba`).
 * @param {Array<object>} lista
 * @param {Map<string, string>} arriba   de dondeSeVe()
 * @param {Map<string, string>} usadoEn  ejercicioId → nombre del bloque
 * @returns {Array<{e: object, yaEn: string|null, arriba: string|null}>}
 */
export function marcarBusqueda(lista, arriba = new Map(), usadoEn = new Map()) {
  return ordenarVerMas(lista, usadoEn).map((f) => ({ ...f, arriba: arriba.get(f.e.id) || null }));
}

/**
 * Recomendados, Último hecho y Favoritos con "Ya está en…" (`yaEn`), sin
 * cambiar el orden.
 * @param {{rec?: Array<object>, ultimo?: {e: object, fecha: string}|null, favs?: Array<object>}} sec
 * @param {Map<string, string>} usadoEn
 */
export function marcarSecciones({ rec = [], ultimo = null, favs = [] } = {}, usadoEn = new Map()) {
  const marca = (e) => ({ e, yaEn: usadoEn.get(e.id) || null });
  return {
    rec: rec.map(marca),
    ultimo: ultimo ? { ...ultimo, yaEn: usadoEn.get(ultimo.e.id) || null } : null,
    favs: favs.map(marca)
  };
}

/**
 * Aviso al elegir un ejercicio que ya es la elección de otro bloque del día
 * (no impide la elección).
 * @returns {string|null}
 */
export function avisoRepetido(ejId, usadoEn = new Map()) {
  const bloque = usadoEn.get(ejId);
  return bloque ? `Ya lo haces hoy en ${bloque}. ¿Seguro?` : null;
}
