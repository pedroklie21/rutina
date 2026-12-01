// Mapa muscular de frente y espalda. Es el mismo dibujo de la v1.2 (bodyMap),
// pero las regiones de cada músculo vienen de config/musculos
// (mapaFrente y mapaEspalda) en vez de estar escritas en el código.
import { esc } from "./util.js";

/**
 * @param {string|string[]} principal  id del músculo principal (p. ej. "pecho"),
 *                              o una lista (p. ej. todos los de un grupo de "Por músculo")
 * @param {string[]} secundarios ids de los músculos secundarios
 * @param {Map<string, {nombre, mapaFrente, mapaEspalda}>} musculos
 * @param {string} [etiqueta]   nombre para el lector de pantalla (si no, el del músculo)
 */
export function mapaCorporal(principal, secundarios, musculos, etiqueta) {
  const pf = new Set(), pb = new Set(), sf = new Set(), sb = new Set();
  const agregar = (id, F, B) => {
    const m = musculos.get(id);
    if (!m) return; // músculo desconocido: se ignora
    (m.mapaFrente || []).forEach((r) => F.add(r));
    (m.mapaEspalda || []).forEach((r) => B.add(r));
  };
  [].concat(principal || []).forEach((id) => agregar(id, pf, pb));
  (secundarios || []).forEach((id) => agregar(id, sf, sb));
  const color = (vista, id) => {
    const P = vista === "f" ? pf : pb, S = vista === "f" ? sf : sb;
    return P.has(id) ? "var(--accent)" : S.has(id) ? "var(--accent-soft)" : "var(--body)";
  };
  const nombre = etiqueta || (typeof principal === "string" ? musculos.get(principal)?.nombre || principal : "");
  return dibujo(color, `Músculo trabajado: ${nombre}`);
}

/**
 * Mapa coloreado por un valor de cada músculo (H11, Músculos listos).
 * @param {Map<string, string>} valorDe  id del músculo → clave (p. ej. "listo")
 * @param {Object<string, string>} colores  clave → color CSS
 * @param {string[]} orden  claves de la que más manda a la que menos: si dos
 *   músculos comparten una región, gana la primera de esta lista
 * @param {Map} musculos
 * @param {string} etiqueta  texto para el lector de pantalla
 */
export function mapaPorValor(valorDe, colores, orden, musculos, etiqueta) {
  const F = new Map(), B = new Map();
  const rango = (k) => { const i = orden.indexOf(k); return i < 0 ? orden.length : i; };
  const poner = (M, r, k) => { if (!M.has(r) || rango(k) < rango(M.get(r))) M.set(r, k); };
  for (const [id, k] of valorDe) {
    const m = musculos.get(id);
    if (!m || !colores[k]) continue;
    (m.mapaFrente || []).forEach((r) => poner(F, r, k));
    (m.mapaEspalda || []).forEach((r) => poner(B, r, k));
  }
  const color = (vista, id) => colores[(vista === "f" ? F : B).get(id)] || "var(--body)";
  return dibujo(color, etiqueta);
}

/** El dibujo de frente y espalda; `color(vista, región)` da el color de cada región. */
function dibujo(color, etiqueta) {
  const figura = (cx, vista) => {
    const r = (id, x, y, w, h, rx) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${color(vista, id)}" stroke="var(--surface)" stroke-width="1.1"/>`;
    let g = `<circle cx="${cx}" cy="8" r="6" fill="var(--body)"/>` +
      `<rect x="${cx - 3}" y="12" width="6" height="6" fill="var(--body)"/>` +
      `<rect x="${cx - 13}" y="17" width="26" height="35" rx="5" fill="var(--body)"/>`;
    // brazos y hombros
    g += r("armL", cx - 21, 24, 6, 16, 3) + r("armR", cx + 15, 24, 6, 16, 3) +
      r("foreL", cx - 22, 41, 5.5, 15, 2.5) + r("foreR", cx + 16.5, 41, 5.5, 15, 2.5);
    g += `<circle cx="${cx - 15}" cy="22" r="5" fill="${color(vista, "deltL")}" stroke="var(--surface)" stroke-width="1.1"/>` +
      `<circle cx="${cx + 15}" cy="22" r="5" fill="${color(vista, "deltR")}" stroke="var(--surface)" stroke-width="1.1"/>`;
    if (vista === "f") {
      g += r("chestL", cx - 12, 18, 11.5, 12, 3) + r("chestR", cx + 0.5, 18, 11.5, 12, 3) + r("abs", cx - 7.5, 31, 15, 20, 3) +
        r("hips", cx - 12, 51, 24, 9, 3) + r("thighL", cx - 12, 60, 11.5, 25, 4) + r("thighR", cx + 0.5, 60, 11.5, 25, 4) +
        r("legL", cx - 10.5, 86, 8.5, 22, 3) + r("legR", cx + 2, 86, 8.5, 22, 3);
    } else {
      g += r("traps", cx - 8, 17, 16, 10, 3) + r("latL", cx - 12.5, 27, 12, 16, 4) + r("latR", cx + 0.5, 27, 12, 16, 4) +
        r("low", cx - 9, 43.5, 18, 8, 2) +
        r("gluteL", cx - 12, 51.5, 11.5, 11, 5) + r("gluteR", cx + 0.5, 51.5, 11.5, 11, 5) +
        r("thighL", cx - 12, 63, 11.5, 22, 4) + r("thighR", cx + 0.5, 63, 11.5, 22, 4) +
        r("legL", cx - 10.5, 86, 8.5, 22, 4) + r("legR", cx + 2, 86, 8.5, 22, 4);
    }
    return g;
  };
  return `<svg class="map" viewBox="0 0 120 118" role="img" aria-label="${esc(etiqueta)}">` +
    figura(30, "f") + figura(90, "b") +
    `<text x="30" y="116" text-anchor="middle" font-size="7" font-family="IBM Plex Mono, monospace" fill="var(--muted)">FRENTE</text>` +
    `<text x="90" y="116" text-anchor="middle" font-size="7" font-family="IBM Plex Mono, monospace" fill="var(--muted)">ESPALDA</text></svg>`;
}
