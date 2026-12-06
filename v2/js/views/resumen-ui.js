// HTML de la hoja "Terminar sesión" (H9, F-13).
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc } from "../util.js";

/**
 * @param {object} op
 * @param {object} op.res        de resumenSesion()
 * @param {string} op.titulo     nombre del día
 * @param {string} op.fechaTxt   "lun 30 nov"
 * @param {string} op.programa   "Semana 4 · Progresión" (o "")
 * @param {string} op.corto      texto del resumen corto (vista previa)
 * @param {string|null} op.manual texto para copiar a mano si no se pudo compartir
 * @param {Array<{nombre}>} [op.insignias]  (H16) insignias ganadas con esta sesión
 */
export function resumenHTML({ res, titulo, fechaTxt, programa, corto, manual = null, insignias = [] }) {
  const filas = res.ejercicios.map((e) => `<li>
      <span class="h-nom">${e.superserie ? `<span class="ss-tag">${esc(e.superserie)}</span> ` : ""}${esc(e.nombre)}</span>
      <span class="h-ser">${esc(e.texto)}${e.mejoro ? ` <b class="trend up" aria-label="mejoró">↑</b>` : ""}</span>
    </li>`).join("");
  return `<div class="ficha-c">
      <div class="eyebrow">${esc(fechaTxt)}${programa ? ` · ${esc(programa)}` : ""}</div>
      <h3 id="res-t" tabindex="-1">${esc(titulo)} ✅</h3>
      <div class="stats res-stats">
        <div class="stat"><b>${res.nEjercicios}</b><span>${res.nEjercicios === 1 ? "ejercicio" : "ejercicios"}</span></div>
        <div class="stat"><b>${res.nSeries}</b><span>series</span></div>
        <div class="stat"><b>${res.mejoras}</b><span>${res.mejoras === 1 ? "mejoró" : "mejoraron"} vs. la vez pasada</span></div>
      </div>
      ${insignias.length ? `<p class="res-ins">🏅 ${insignias.length === 1 ? "Nueva insignia" : "Nuevas insignias"}: ${esc(insignias.map((i) => i.nombre).join(", "))}</p>` : ""}
      ${res.minutos ? `<p class="small mono">≈ ${res.minutos} min (del primer al último registro)</p>` : ""}
      ${res.descarga ? `<p class="small">Semana de descarga: no cuenta para "mejoró".</p>` : ""}
      <ul class="h-lista res-lista">${filas}</ul>
      <p class="res-prev mono" aria-label="Vista previa del resumen corto">${esc(corto)}</p>
      ${manual ? `<label class="small" for="res-manual">No se pudo compartir. Copia el texto:</label>
        <textarea class="field res-manual" id="res-manual" rows="5" readonly>${esc(manual)}</textarea>` : ""}
      <div class="btns col">
        <button class="btn primary grande" type="button" data-accion="compartir-resumen" data-modo="corto">Resumen corto</button>
        <button class="btn grande" type="button" data-accion="compartir-resumen" data-modo="detallado">Resumen detallado</button>
        <button class="btn quiet" type="button" data-cerrar>Cerrar</button>
      </div>
      <p class="small">Se comparte solo el entrenamiento: sin tu peso, tu perfil ni tu correo.</p>
    </div>`;
}
