// Aviso flotante abajo de la pantalla, con un botón opcional ("Deshacer").
// Hay dos tipos:
//  - aviso(): corto, se va solo a los pocos segundos.
//  - avisoFijo(): se queda hasta que se toca su botón (p. ej. "Hay una versión
//    nueva · Actualizar"). Un aviso corto lo tapa un momento y después vuelve.
import { esc } from "./util.js";

let caja, temporizador;
let fijo = null; // { texto, accion, alTocar }

function asegurarCaja() {
  if (caja) return;
  caja = document.createElement("div");
  caja.className = "toast";
  caja.setAttribute("role", "status");
  caja.setAttribute("aria-live", "polite");
  document.body.appendChild(caja);
}

function pintar(texto, accion, alTocar, alTocarAntes) {
  asegurarCaja();
  caja.innerHTML = `<span>${esc(texto)}</span>` +
    (accion ? `<button type="button" class="toast-btn">${esc(accion)}</button>` : "");
  if (accion) {
    const b = caja.querySelector("button");
    b.onclick = () => { alTocarAntes?.(); alTocar?.(b); };
  }
  caja.classList.add("show");
}

/**
 * @param {string} texto
 * @param {{accion?: string, alTocar?: () => void, ms?: number}} [op]
 */
export function aviso(texto, { accion, alTocar, ms = 5000 } = {}) {
  pintar(texto, accion, alTocar, ocultar);
  clearTimeout(temporizador);
  temporizador = setTimeout(ocultar, ms);
}

/**
 * Aviso que no se va solo. `alTocar(boton)` recibe el botón para poder
 * cambiar su texto (p. ej. "Actualizando…").
 * @param {string} texto
 * @param {{accion: string, alTocar: (boton: HTMLButtonElement) => void}} op
 */
export function avisoFijo(texto, { accion, alTocar }) {
  fijo = { texto, accion, alTocar };
  document.body.classList.add("con-aviso");
  // Si hay un aviso corto a la vista, se respeta; el fijo aparece al terminar.
  if (!caja || !caja.classList.contains("show")) mostrarFijo();
}

function mostrarFijo() {
  clearTimeout(temporizador);
  pintar(fijo.texto, fijo.accion, fijo.alTocar);
}

/** Quita el aviso corto. Si hay un aviso fijo, vuelve a mostrarse ese. */
export function ocultar() {
  clearTimeout(temporizador);
  if (fijo) return mostrarFijo();
  caja?.classList.remove("show");
}
