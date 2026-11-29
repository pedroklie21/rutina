// Aviso flotante abajo de la pantalla, con un botón opcional ("Deshacer").
import { esc } from "./util.js";

let caja, temporizador;

/**
 * @param {string} texto
 * @param {{accion?: string, alTocar?: () => void, ms?: number}} [op]
 */
export function aviso(texto, { accion, alTocar, ms = 5000 } = {}) {
  if (!caja) {
    caja = document.createElement("div");
    caja.className = "toast";
    caja.setAttribute("role", "status");
    caja.setAttribute("aria-live", "polite");
    document.body.appendChild(caja);
  }
  caja.innerHTML = `<span>${esc(texto)}</span>` +
    (accion ? `<button type="button" class="toast-btn">${esc(accion)}</button>` : "");
  if (accion) {
    caja.querySelector("button").onclick = () => { ocultar(); alTocar?.(); };
  }
  caja.classList.add("show");
  clearTimeout(temporizador);
  temporizador = setTimeout(ocultar, ms);
}

export function ocultar() {
  clearTimeout(temporizador);
  caja?.classList.remove("show");
}
