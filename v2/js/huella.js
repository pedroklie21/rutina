// Huella corta del contenido de la librería (H12.3), para que Administración
// sepa si los ejercicios de Firestore son los mismos que los de la semilla
// aunque haya la misma cantidad.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node:
// tests/huella.test.mjs).

/** Texto estable de un valor: las claves de los objetos van ordenadas. */
function estable(v) {
  if (Array.isArray(v)) return `[${v.map(estable).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${estable(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/** Hash de 53 bits (cyrb53) en hexadecimal. No es criptográfico: solo detecta cambios. */
export function hashTexto(texto, semilla = 0) {
  let h1 = 0xdeadbeef ^ semilla, h2 = 0x41c6ce57 ^ semilla;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/**
 * Huella de ejercicios.json: los ejercicios ordenados por id, con las claves
 * ordenadas (el orden del archivo no cambia la huella; cualquier campo sí).
 * @param {{ejercicios: Array<object>}|Array<object>} json
 * @returns {string}  14 caracteres hexadecimales
 */
export function huellaEjercicios(json) {
  const lista = Array.isArray(json) ? json : Array.isArray(json?.ejercicios) ? json.ejercicios : [];
  const orden = [...lista].sort((a, b) => String(a?.id).localeCompare(String(b?.id)));
  return hashTexto(estable(orden));
}
