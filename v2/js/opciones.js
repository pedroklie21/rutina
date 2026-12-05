// Tarjeta abierta (H12.1): "Ver más" sin sorpresas y "Buscar por nombre".
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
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
