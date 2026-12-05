// HTML de "instalar la app" (H12): sección "App" de Ajustes y tarjeta discreta
// arriba de la vista de día. Funciones puras: reciben el estado de
// plataforma.estadoInstalacion() y devuelven texto HTML.

/** Ícono de "Compartir" de iPhone (cuadro con flecha hacia arriba), dibujado aquí. */
export const ICONO_COMPARTIR = `<svg class="ic-compartir" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M8.5 10H6.5a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5h-2"/></svg>`;

const PASOS_IOS = `Toca <b>Compartir</b> ${ICONO_COMPARTIR} y después <b>‘Agregar a inicio’</b>.`;

/**
 * Ajustes → App. En la app nativa ("nativa") no hay sección: devuelve "".
 * @param {string} estado  "instalada" | "lista" | "ios" | "interno" | "sin-aviso" | "nativa"
 */
export function appSeccionHTML(estado) {
  if (estado === "nativa") return "";
  const cuerpo = {
    instalada: `<p class="inst-ok">Ya la tienes instalada ✓</p>`,
    lista: `<p class="small">Ábrela desde la pantalla de inicio, a pantalla completa y también sin señal.</p>
      <div class="btns col"><button class="btn primary grande" type="button" data-accion="instalar">Instalar Gymbrosio</button></div>`,
    ios: `<p class="small">En iPhone se instala desde Safari:</p><p class="inst-pasos">${PASOS_IOS}</p>`,
    interno: `<p>Abre Gymbrosio en Chrome o Safari para instalarla.</p>`,
    "sin-aviso": `<p class="small">Abre el menú del navegador (<b>⋮</b>) y elige <b>‘Instalar app’</b> o <b>‘Agregar a la pantalla principal’</b>.</p>`
  }[estado] || "";
  return `<section class="panel ajuste">
      <h3>Gymbrosio en tu teléfono</h3>
      ${cuerpo}
    </section>`;
}

/**
 * Tarjeta "Instala Gymbrosio" (solo con estado "lista" o "ios").
 * @param {string} estado
 * @param {boolean} pasos  en iPhone, los pasos de "Cómo instalar" desplegados
 */
export function tarjetaInstalarHTML(estado, pasos = false) {
  if (estado !== "lista" && estado !== "ios") return "";
  const ios = estado === "ios";
  return `<div class="aviso-v1 inst-tarjeta" role="note">
      <img class="inst-ic" src="icons/favicon.svg" width="32" height="32" alt="">
      <span>Instala Gymbrosio para abrirla como una app</span>
      <span class="inst-btns">
        ${ios
          ? `<button class="btn" type="button" data-accion="instalar-como" aria-expanded="${pasos}" aria-controls="inst-pasos">Cómo instalar</button>`
          : `<button class="btn primary" type="button" data-accion="instalar">Instalar</button>`}
        <button class="btn quiet" type="button" data-accion="instalar-ahora-no">Ahora no</button>
      </span>
      ${ios ? `<p class="inst-pasos" id="inst-pasos"${pasos ? "" : " hidden"}>${PASOS_IOS}</p>` : ""}
    </div>`;
}
