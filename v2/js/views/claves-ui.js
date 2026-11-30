// Pestaña Claves: muestra config/claves (semilla en v2/data/claves.json).
// Todo el texto sale de Firestore: aquí no hay contenido escrito a mano.
// Cada sección tiene `tipo`: "tabla" (columnas + filas), "lista" o "pasos" (items).
// Desde H8, la primera sección es "Programa" (de config/programa).
import { esc } from "../util.js";
import { clavesProgramaHTML } from "./programa-ui.js";

const SIN_DATOS = "El administrador aún no cargó este contenido.";

/** Firestore no guarda listas dentro de listas: admin.html sube cada fila como {celdas}. */
const celdasDe = (fila) => (Array.isArray(fila) ? fila : Array.isArray(fila?.celdas) ? fila.celdas : []);

function tablaHTML(s) {
  const cols = Array.isArray(s.columnas) ? s.columnas : [];
  const filas = (Array.isArray(s.filas) ? s.filas : []).map(celdasDe).filter((f) => f.length);
  if (!filas.length) return "";
  return `<table class="tabla-claves">
      ${cols.length ? `<thead><tr>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>` : ""}
      <tbody>${filas.map((f) => `<tr>${f.map((c, i) =>
        i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td data-col="${esc(cols[i] || "")}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>`;
}

function seccionHTML(s) {
  const items = Array.isArray(s.items) ? s.items : [];
  let cuerpo = "";
  if (s.tipo === "tabla") cuerpo = tablaHTML(s);
  else if (items.length) {
    const tag = s.tipo === "pasos" ? "ol" : "ul";
    cuerpo = `<${tag}>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</${tag}>`;
  }
  if (!s.titulo && !s.intro && !cuerpo) return "";
  return `<section class="panel clave"${s.id ? ` id="clave-${esc(s.id)}"` : ""}>
      ${s.titulo ? `<h3>${esc(s.titulo)}</h3>` : ""}
      ${s.intro ? `<p>${esc(s.intro)}</p>` : ""}
      ${cuerpo}
    </section>`;
}

/**
 * @param {object|null} claves   documento config/claves
 * @param {object|null} programa documento config/programa (H8)
 */
export function clavesHTML(claves, programa = null) {
  const secciones = [clavesProgramaHTML(programa),
    ...(Array.isArray(claves?.secciones) ? claves.secciones.map(seccionHTML) : [])].filter(Boolean);
  return `<section class="dayhead"><h2>Claves</h2></section>
    ${secciones.length
      ? `<div class="claves">${secciones.join("")}</div>`
      : `<section class="panel"><p class="small">${SIN_DATOS}</p></section>`}`;
}
