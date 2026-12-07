// Media de los ejercicios (H17, C-14): animación 2D (SVG), video 3D y póster.
// Solo lógica: sin pantalla, sin DOM y sin Firebase (se prueba con Node:
// tests/media.test.mjs). La parte visual está en views/animacion-ui.js.
//
// Las rutas de `media` son relativas a la carpeta v2/ y empiezan con "media/"
// (p. ej. "media/ejercicios/press-banca-barra/animacion-2d.svg"): así sirven
// igual en /rutina/v2/, en la raíz y dentro de la app nativa (Capacitor).

/** ¿Es una ruta de media válida? Relativa, empieza con "media/", sin "..", "//", ":" ni "\". */
export function rutaMediaValida(r) {
  if (typeof r !== "string" || !r.startsWith("media/") || r.length <= 6) return false;
  if (/[\\:?#\s]/.test(r) || r.includes("//")) return false;
  return !r.split("/").some((p) => p === ".." || p === ".");
}

/**
 * Problemas del campo `media` de un ejercicio (lista vacía = bien). Un ejercicio
 * sin `media` o con todo vacío está bien.
 * @param {object} e  ejercicio
 * @returns {string[]}
 */
export function problemasMedia(e) {
  const m = e?.media, id = e?.id ?? "?";
  if (m == null) return [];
  if (typeof m !== "object" || Array.isArray(m)) return [`Ejercicio ${id}: media debe ser un objeto`];
  const problemas = [];
  const malo = (campo) => problemas.push(`Ejercicio ${id}: media.${campo} debe ser una ruta relativa que empiece con media/`);
  for (const campo of ["miniatura", "video", "poster"]) {
    const v = m[campo];
    if (v != null && v !== "" && !rutaMediaValida(v)) malo(campo);
  }
  if (m.imagenes != null) {
    if (!Array.isArray(m.imagenes)) problemas.push(`Ejercicio ${id}: media.imagenes debe ser una lista`);
    else m.imagenes.forEach((v, i) => { if (!rutaMediaValida(v)) malo(`imagenes[${i}]`); });
  }
  return problemas;
}

/** ¿La ruta es de un SVG? */
export const esSVG = (ruta) => typeof ruta === "string" && /\.svg$/i.test(ruta);

/** Ancho de pantalla por debajo del cual se usa el video de 480. */
export const ANCHO_VIDEO_CHICO = 420;

/**
 * Video según el ancho de la pantalla: por debajo de 420 px, la versión de 480
 * ("…-720.webm" → "…-480.webm"). Si el nombre no sigue esa forma, el mismo.
 */
export function videoSegunAncho(video, ancho) {
  if (typeof video !== "string") return video;
  return ancho < ANCHO_VIDEO_CHICO && /-720\.webm$/i.test(video) ? video.replace(/-720(\.webm)$/i, "-480$1") : video;
}

/**
 * Prepara el texto de un SVG para meterlo en línea: quita <title>, <desc>,
 * <script>, los atributos on… y el aria/role/tamaño de la etiqueta <svg> (el
 * nombre del ejercicio ya está al lado), y lo marca como decorativo. Los id
 * se quedan: el SVG va en su propia cápsula (shadow DOM) y no chocan.
 * Devuelve "" si el texto no tiene un <svg>.
 */
export function prepararSVG(texto) {
  const t = String(texto ?? "");
  const i = t.search(/<svg[\s>]/i);
  if (i < 0) return "";
  let s = t.slice(i)
    .replace(/<title[\s\S]*?<\/title>/gi, "")
    .replace(/<desc[\s\S]*?<\/desc>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+="[^"]*"/gi, "");
  s = s.replace(/<svg\b[^>]*>/i, (tag) => tag
    .replace(/\s(?:aria-labelledby|aria-describedby|aria-label|role|width|height)="[^"]*"/gi, "")
    .replace(/<svg\b/i, '<svg aria-hidden="true" focusable="false"'));
  return s.trim();
}
