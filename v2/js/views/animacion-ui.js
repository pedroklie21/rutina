// Animaciones de los ejercicios (H17, C-14): la 2D en la tarjeta y la vista
// previa, y la hoja "Ver en 3D" con el video.
//
// - <gb-anim2d src="media/…/animacion-2d.svg">: mete el SVG EN LÍNEA (no
//   <img>), dentro de su propia cápsula (shadow DOM). Así el SVG usa
//   var(--body), var(--muted) y var(--accent) del tema claro u oscuro, y su
//   <style> y sus @keyframes no se mezclan con el resto de la página. Cada
//   archivo se lee una sola vez (se guarda el texto en memoria). Si no se puede
//   leer (sin señal y sin copia), se ve lo que lleve dentro: el mapa muscular.
// - abrir3D(): hoja inferior (<dialog>) con el video en bucle, el póster
//   mientras carga, el nombre, los músculos y "Cerrar".
import { esc } from "../util.js";
import { esSVG, prepararSVG, videoSegunAncho } from "../media.js";
import { puedeVer3D } from "../plataforma.js";

// ---------- 2D en línea ----------
const listos = new Map();     // ruta → SVG ya preparado ("" = no es un SVG válido)
const pedidos = new Map();    // ruta → Promise<string> (una sola lectura aunque haya dos a la vez)

/** Lee y prepara un SVG de media (una vez por ruta). */
export function leerSVG(ruta) {
  if (listos.has(ruta)) return Promise.resolve(listos.get(ruta));
  if (!pedidos.has(ruta)) {
    pedidos.set(ruta, fetch(new URL(ruta, document.baseURI))
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
      .then((t) => { const s = prepararSVG(t); listos.set(ruta, s); return s; })
      .finally(() => pedidos.delete(ruta)));
  }
  return pedidos.get(ruta);
}

const ESTILO = `<style>:host{display:block;width:100%}svg{display:block;width:100%;height:auto}</style>`;

if (globalThis.customElements && !customElements.get("gb-anim2d")) {
  customElements.define("gb-anim2d", class extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return; // se movió de lugar: ya está lleno
      const raiz = this.attachShadow({ mode: "open" });
      const ruta = this.getAttribute("src") || "";
      const poner = (svg) => { raiz.innerHTML = ESTILO + (svg || "<slot></slot>"); };
      if (listos.has(ruta)) return poner(listos.get(ruta)); // al instante: sin parpadeo al repintar
      raiz.innerHTML = ESTILO;
      leerSVG(ruta).then(poner, () => poner("")); // sin poder leerlo: el respaldo (mapa)
    }
  });
}

/** ¿Este ejercicio ofrece "Ver en 3D" en este navegador? */
export const hay3D = (e) => !!e?.media?.video && puedeVer3D();

/**
 * La 2D de un ejercicio con miniatura SVG (o "" si no tiene).
 * Si hay 3D, es un botón que lo abre; si no, solo la animación.
 * @param {object} e  ejercicio
 * @param {object} op
 * @param {string} op.clase  clases del contenedor
 * @param {string} [op.respaldo]  HTML que se ve si el SVG no carga (el mapa)
 * @param {string} [op.bloque]  id del bloque (para volver el foco al cerrar)
 */
export function anim2dHTML(e, { clase, respaldo = "", bloque = "" }) {
  const src = e?.media?.miniatura;
  if (!esSVG(src)) return "";
  const dentro = `<gb-anim2d src="${esc(src)}">${respaldo}</gb-anim2d>`;
  return hay3D(e)
    ? `<button class="${clase} ver3d" type="button" data-ver3d="${esc(e.id)}" data-b="${esc(bloque)}" aria-label="Ver en 3D: ${esc(e.nombre)}">${dentro}</button>`
    : `<div class="${clase}">${dentro}</div>`;
}

const ICON_3D = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1l4.5 2.5v5L6 11 1.5 8.5v-5z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M1.5 3.5L6 6l4.5-2.5M6 6v5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';

/** Botón pequeño "Ver en 3D", junto a Video e Imágenes ("" si no hay 3D). */
export function boton3DHTML(e, bloque = "") {
  return hay3D(e)
    ? `<button class="enl3d" type="button" data-ver3d="${esc(e.id)}" data-b="${esc(bloque)}">${ICON_3D}Ver en 3D</button>`
    : "";
}

// ---------- Hoja 3D ----------
let dlg = null;
let volver = null; // función que devuelve el control al que vuelve el foco

const sinMovimiento = () => !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Abre la hoja 3D.
 * @param {object} op
 * @param {object} op.ejercicio  con media.video (y media.poster, opcional)
 * @param {string} op.musculos  "Pecho · + tríceps, hombro frontal"
 * @param {() => (HTMLElement|null)} [op.volverA]  control al que vuelve el foco al cerrar
 */
export function abrir3D({ ejercicio: e, musculos, volverA = null }) {
  const original = e?.media?.video;
  if (!original) return;
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.className = "ficha hoja3d";
    dlg.setAttribute("aria-labelledby", "h3d-t");
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg) return dlg.close(); // toque fuera de la hoja
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-cerrar3d")) dlg.close();
      else if (b.hasAttribute("data-play3d")) alternarVideo();
    });
    dlg.addEventListener("close", alCerrar);
  }
  volver = volverA;
  const auto = !sinMovimiento();
  const poster = e.media.poster ? ` poster="${esc(e.media.poster)}"` : "";
  dlg.innerHTML = `<div class="ficha-c hoja3d-c">
      <div class="eyebrow">Vista 3D</div>
      <h3 id="h3d-t" tabindex="-1">${esc(e.nombre)}</h3>
      <p class="musc">${esc(musculos || "")}</p>
      <div class="v3d">
        <video loop muted playsinline preload="auto"${auto ? " autoplay" : ""}${poster} aria-label="${esc(`Animación 3D: ${e.nombre}`)}"></video>
      </div>
      <div class="ficha-b">
        <button class="btn" type="button" data-play3d aria-pressed="${auto}">${auto ? "⏸ Pausar" : "▶ Reproducir"}</button>
        <button class="btn quiet" type="button" data-cerrar3d>Cerrar</button>
      </div>
    </div>`;
  const v = dlg.querySelector("video");
  const src = videoSegunAncho(original, innerWidth);
  // Si la de 480 no está, se usa la original.
  if (src !== original) v.addEventListener("error", () => { v.src = original; if (auto) v.play().catch(() => {}); }, { once: true });
  v.addEventListener("play", marcarBoton);
  v.addEventListener("pause", marcarBoton);
  v.src = src;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector("#h3d-t")?.focus({ preventScroll: true });
  if (auto) v.play().catch(() => marcarBoton());
}

function marcarBoton() {
  const v = dlg?.querySelector("video"), b = dlg?.querySelector("[data-play3d]");
  if (!v || !b) return;
  const va = !v.paused;
  b.textContent = va ? "⏸ Pausar" : "▶ Reproducir";
  b.setAttribute("aria-pressed", String(va));
}

function alternarVideo() {
  const v = dlg?.querySelector("video");
  if (!v) return;
  if (v.paused) v.play().catch(() => {}); else v.pause();
}

/** Al cerrar (botón, Esc o toque fuera): se detiene el video y el foco vuelve. */
function alCerrar() {
  const v = dlg?.querySelector("video");
  if (v) { v.pause(); v.removeAttribute("src"); v.load(); }
  if (dlg) dlg.innerHTML = "";
  const f = volver;
  volver = null;
  try { f?.()?.focus({ preventScroll: true }); } catch { /* el control ya no está */ }
}

/** Cierra la hoja 3D si está abierta (p. ej. al salir de la vista). */
export function cerrar3D() {
  if (dlg?.open) dlg.close();
}
