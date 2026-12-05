// Hoja "Cambiar ejercicio" de un registro (H11.1): para corregir un registro
// que quedó con otro ejercicio (por ejemplo, al migrar de la v1.2). Solo cambia
// el ejercicio: la fecha y las series quedan igual.
// Funciones puras: reciben los datos y devuelven texto HTML. Los nombres salen
// de la librería: aquí no hay texto de la rutina.
import { esc, discoDe, etiquetaEquipo } from "../util.js";
import { fechaCorta } from "../registro.js";

// H12.3: `tambien` = alias que coincidió en la búsqueda ("también: Supine press").
const fila = (e, tambien = null) => `<li><button class="cam-op" type="button" data-accion="cam-elegir" data-ej="${esc(e.id)}">
    <i class="plate k-${discoDe(e.equipo)}" aria-hidden="true"></i>
    <span class="cam-n">${esc(e.nombre)}${tambien ? `<span class="tambien">también: ${esc(tambien)}</span>` : ""}</span>
    <span class="small">${esc(etiquetaEquipo(e.equipo))}</span>
  </button></li>`;

/** Secciones de la lista (opciones del bloque, parecidos y, si se busca, resultados). */
export function listaCambioHTML({ bloque = [], parecidos = [], busqueda = [] }, q = "") {
  const sec = (titulo, l, alias = null) => (l.length
    ? `<h4 class="sec">${esc(titulo)}</h4><ul class="cam-lista">${l.map((e) => fila(e, alias?.get(e.id))).join("")}</ul>` : "");
  const buscando = busqueda.length || (q && q.trim());
  return (buscando ? sec("Resultados de la búsqueda", busqueda, busqueda.alias) || `<p class="small">No hay ejercicios con ese nombre.</p>` : "") +
    sec("Opciones de ese bloque", bloque) + sec("Parecidos", parecidos) +
    (!bloque.length && !parecidos.length && !buscando ? `<p class="small">Busca el ejercicio por su nombre.</p>` : "");
}

/**
 * @param {object} op
 * @param {string} op.nombre  ejercicio actual del registro
 * @param {string} op.fecha
 * @param {string} op.series  series como se anotaron ("70 × 10")
 * @param {string} op.lista   HTML de listaCambioHTML()
 */
export function cambiarHTML({ nombre, fecha, series, lista }) {
  return `<div class="ficha-c">
      <div class="eyebrow">Cambiar ejercicio</div>
      <h3 id="cam-t" tabindex="-1">${esc(nombre)} · ${esc(fechaCorta(fecha))}</h3>
      <p class="small">${esc(series)}. Elige el ejercicio que hiciste de verdad: la fecha y las series no cambian.</p>
      <label class="cam-buscar">Buscar por nombre
        <input class="field" id="cam-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Por ejemplo: press">
      </label>
      <div id="cam-lista" aria-live="polite">${lista}</div>
      <div class="ficha-b"><button class="btn quiet" type="button" data-cerrar>Cerrar</button></div>
    </div>`;
}
