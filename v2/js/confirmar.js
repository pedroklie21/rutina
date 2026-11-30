// Preguntas y mensajes en una hoja inferior (<dialog>), con el estilo de la
// vista previa. Esc o tocar fuera = "no". Al cerrar, el foco vuelve a donde estaba.
import { esc } from "./util.js";

let actual = null; // { dlg, fin }

/**
 * @param {object} op
 * @param {string} op.titulo
 * @param {string} [op.texto]
 * @param {string} [op.si]      texto del botón principal
 * @param {string|null} [op.no] texto del botón para cancelar (null = sin botón: es un mensaje)
 * @param {boolean} [op.peligro] el botón principal se ve como acción delicada
 * @returns {Promise<boolean>} true si se tocó el botón principal
 */
export function confirmar({ titulo, texto = "", si = "Aceptar", no = "Cancelar", peligro = false }) {
  cerrarConfirmar();
  const antes = document.activeElement;
  const dlg = document.createElement("dialog");
  dlg.className = "ficha confirmar";
  dlg.setAttribute("aria-labelledby", "conf-t");
  if (texto) dlg.setAttribute("aria-describedby", "conf-x");
  dlg.innerHTML = `<div class="ficha-c">
      <h3 id="conf-t">${esc(titulo)}</h3>
      ${texto ? `<p id="conf-x" class="conf-x">${esc(texto)}</p>` : ""}
      <div class="btns col">
        <button class="btn grande ${peligro ? "peligro" : "primary"}" type="button" data-r="si">${esc(si)}</button>
        ${no ? `<button class="btn grande" type="button" data-r="no">${esc(no)}</button>` : ""}
      </div>
    </div>`;
  document.body.appendChild(dlg);
  return new Promise((listo) => {
    let r = false;
    const fin = () => {
      if (actual?.dlg === dlg) actual = null;
      dlg.remove();
      if (antes && document.contains(antes)) antes.focus?.({ preventScroll: true });
      listo(r);
    };
    actual = { dlg, fin };
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg) return dlg.close(); // toque fuera de la hoja
      const b = ev.target.closest("[data-r]");
      if (!b) return;
      r = b.dataset.r === "si";
      dlg.close();
    });
    dlg.addEventListener("close", fin);
    dlg.showModal();
    // El foco va al botón seguro: "no" si existe (evita aceptar sin querer).
    (dlg.querySelector('[data-r="no"]') || dlg.querySelector('[data-r="si"]')).focus({ preventScroll: true });
  });
}

/** Mensaje con un solo botón. */
export function mensaje({ titulo, texto = "", ok = "Entendido" }) {
  return confirmar({ titulo, texto, si: ok, no: null }).then(() => undefined);
}

/** Cierra la pregunta abierta (respuesta "no"). */
export function cerrarConfirmar() {
  if (actual?.dlg.open) actual.dlg.close();
  else actual?.fin();
}
