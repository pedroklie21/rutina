// HTML del registro de series de una tarjeta y de la barra de sesión.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc } from "../util.js";
import {
  camposDe, fkg, fechaCorta, serieCompleta, seriesValidas, textoSeries, sugerencia, textoPrimeraVez, sugerenciaDescarga
} from "../registro.js";

// Lo que se escribe en cada campo según el tipo de registro.
const PISTA = {
  peso: { kg: "kg", reps: "reps" },
  lastrado: { kg: "+kg", reps: "reps" },
  asistido: { kg: "ayuda", reps: "reps" },
  peso_corporal: { reps: "reps" },
  tiempo: { seg: "seg" }
};
const NOMBRE_CAMPO = {
  peso: { kg: "peso en kg", reps: "repeticiones" },
  lastrado: { kg: "lastre en kg (vacío = sin lastre)", reps: "repeticiones" },
  asistido: { kg: "ayuda en kg", reps: "repeticiones" },
  peso_corporal: { reps: "repeticiones" },
  tiempo: { seg: "segundos" }
};

const valorCampo = (v, campo) => (v == null ? "" : campo === "kg" ? fkg(v) : String(v));

/**
 * @param {object} op
 * @param {object} op.b         bloque de la rutina
 * @param {object} op.e         ejercicio que se hace en esta sesión
 * @param {string} op.tipo      tipoRegistro del ejercicio
 * @param {Array}  op.series    series anotadas en esta sesión
 * @param {object|null} op.previo   registro de la vez pasada (mismo ejercicio)
 * @param {{lo, hi}|null} op.rangoAntes rango del bloque de la vez pasada
 * @param {number} [op.objetivo]  casillas de la sesión (H8: menos en descarga; + las agregadas)
 * @param {{series, ultima}|null} [op.rpe] RPE objetivo de la fase (H8)
 * @param {boolean} [op.descarga] semana de descarga (H8)
 * @param {boolean} [op.masSerie] mostrar "+ serie" (H8, en descarga)
 * @param {object} [op.carga]     (H9, F-29) peso de barra o máquina: {base, nombreBase, etiqueta, seriesPrevio};
 *   H12.1: en una máquina de placas, {placas: true, etiqueta: "Placas · cambiar"} (sin peso base)
 *   base = peso base de hoy; seriesPrevio = series de la vez pasada con la carga total;
 *   etiqueta = texto del botón ("+ 20 kg barra"). Las casillas siguen siendo los discos.
 * @param {string} [op.unidad]    (H9) "mancuerna" o "kettlebell": la casilla dice "kg c/u" (se anota el peso de UNA)
 * @param {string} [op.nota]      (H9) aclaración bajo las casillas ("Anota el peso de una mancuerna")
 * @param {{texto, aprox, porQue}|null} [op.parecido] (H10, F-33) sin vez pasada: sugerencia desde
 *   un ejercicio parecido (de fuerza.js → sugerenciaParecida). Reemplaza el texto de "Primera vez".
 * @param {boolean} [op.porQueAbierto] (H10) la explicación de "¿Por qué?" está abierta
 * @param {{id, texto}|null} [op.pareja] (H12.3) la otra versión de la máquina (placas ↔ discos): botón
 *   "Cambiar a máquina de discos" junto al peso de la máquina (el CSS lo muestra solo con la tarjeta desplegada).
 * @param {{texto, pareja}|null} [op.avisoCarga] (H12.3) la persona había marcado la carga contraria
 *   de una máquina con carga fija: aviso con el botón de la pareja (si hay) y "Entendido".
 * @param {string} [op.seguro]    (H11.1) "¿Seguro? Tu máximo aquí es 35 kg c/u." si un peso es más de 1,5 veces
 *   el máximo anotado en ese ejercicio. No bloquea nada; se actualiza mientras se teclea.
 */
export function registroHTML({ b, e, tipo, series, previo, rangoAntes, objetivo, rpe = null, descarga = false, masSerie = false,
  carga = null, unidad = "", nota = "", parecido = null, porQueAbierto = false, seguro = "", pareja = null, avisoCarga = null }) {
  const campos = camposDe(tipo);
  const cu = unidad && tipo === "peso"; // "kg c/u" (H9)
  const total = objetivo || b.series || 1;
  const n = Math.max(total, series.length);
  const rango = { n: b.series || 1, lo: b.repsMin, hi: b.repsMax };

  let prev, porQue = "";
  if (previo) {
    const sug = descarga ? sugerenciaDescarga(tipo) : carga?.seriesPrevio
      ? sugerencia({ series: carga.seriesPrevio, tipo, rango, rangoAntes, inc: e.incrementoKg, base: carga.base, nombreBase: carga.nombreBase })
      : sugerencia({ series: previo.series, tipo, rango, rangoAntes, inc: e.incrementoKg });
    prev = `La vez pasada (${esc(fechaCorta(previo.fecha))}): ${esc(textoSeries(previo.series, tipo))}${sug ? ` → <b>${esc(sug)}</b>` : ""}`;
  } else if (parecido?.texto) {
    // H10: con confianza baja, "¿Por qué?" abre una explicación corta (sin ventanas emergentes).
    prev = `<b>${esc(parecido.texto)}</b>`;
    if (parecido.aprox && parecido.porQue) {
      const idp = `pq-${esc(b.id)}`;
      prev += ` <button class="enlace porque" type="button" data-accion="por-que-fuerza" data-bloque-id="${esc(b.id)}"
          aria-expanded="${porQueAbierto}" aria-controls="${idp}">¿Por qué?</button>`;
      porQue = `<p class="small porque-txt" id="${idp}"${porQueAbierto ? "" : " hidden"}>${esc(parecido.porQue)}</p>`;
    }
  } else {
    prev = esc(textoPrimeraVez(tipo, b.repsMin));
  }

  // RPE (H8): si la última serie tiene otro objetivo, se marca junto a la última casilla.
  const ultimaDistinta = rpe && rpe.ultima !== rpe.series;
  const celdas = Array.from({ length: n }, (_, j) => {
    const s = series[j] || {}, p = previo?.series?.[j] || {};
    const esUltima = ultimaDistinta && j === total - 1;
    const inputs = campos.map((c) => {
      const ph = p[c] != null ? valorCampo(p[c], c) : cu && c === "kg" ? "kg c/u" : PISTA[tipo][c];
      const nombre = cu && c === "kg" ? `peso de una ${unidad} en kg` : NOMBRE_CAMPO[tipo][c];
      return `<input type="text" inputmode="${c === "kg" ? "decimal" : "numeric"}" enterkeyhint="next" autocomplete="off"
          data-reg="${esc(b.id)}" data-j="${j}" data-campo="${c}" value="${esc(valorCampo(s[c], c))}" placeholder="${esc(ph)}"
          aria-label="Serie ${j + 1}: ${nombre}${esUltima ? ` (última serie, RPE ${esc(rpe.ultima)})` : ""}">`;
    }).join(`<i aria-hidden="true">×</i>`);
    const celda = `<div class="set${campos.length === 1 ? " uno" : ""}${serieCompleta(s, tipo) ? " done" : ""}${esUltima ? " ult" : ""}"><span class="sn">S${j + 1}</span>${inputs}</div>`;
    return esUltima ? celda + `<p class="rpe-ult" aria-hidden="true">última serie RPE ${esc(rpe.ultima)}</p>` : celda;
  }).join("");

  const hechas = seriesValidas(series, tipo).length;
  const rpeTxt = rpe ? `<span class="rpe" title="Esfuerzo objetivo">RPE ${esc(rpe.series)}</span>` : "";
  return `<div class="log">
      <div class="log-h">
        <p class="prev">${prev}</p>
        <span class="log-d">${rpeTxt}<span class="cnt${hechas >= total ? " full" : ""}" data-cnt="${esc(b.id)}">${hechas}/${total}</span></span>
      </div>
      ${porQue}
      ${avisoCarga ? `<div class="aviso-carga" role="status">
        <p>${esc(avisoCarga.texto)}</p>
        <div class="btns">
          ${avisoCarga.pareja ? botonPareja(b, avisoCarga.pareja) : ""}
          <button class="btn quiet" type="button" data-accion="carga-entendido" data-bloque-id="${esc(b.id)}" data-ej="${esc(e.id)}">Entendido</button>
        </div>
      </div>` : ""}
      ${carga?.etiqueta || cu || pareja ? `<div class="log-x${carga?.etiqueta || cu ? "" : " solo-pareja"}">
        ${cu ? `<span class="unidad">kg c/u</span>` : ""}
        ${carga?.etiqueta ? `<button class="base-btn${carga.placas ? " placas" : ""}" type="button" data-accion="peso-base" data-ej="${esc(e.id)}" aria-label="${carga.placas ? "Máquina de placas. Cambiar cómo se carga" : `Peso sin discos: ${esc(carga.etiqueta)}. Cambiar`}">${esc(carga.etiqueta)}</button>` : ""}
        ${pareja ? botonPareja(b, pareja) : ""}
      </div>` : ""}
      <div class="sets${campos.length === 1 ? " uno" : ""}">${celdas}</div>
      <p class="small log-seguro" data-seguro="${esc(b.id)}" role="status"${seguro ? "" : " hidden"}>${esc(seguro)}</p>
      ${nota ? `<p class="small log-nota">${esc(nota)}</p>` : ""}
      ${masSerie ? `<div class="mas-serie"><button class="btn quiet" type="button" data-accion="mas-serie" data-bloque-id="${esc(b.id)}">+ serie</button></div>` : ""}
    </div>`;
}

/** H12.3: botón para pasar a la otra versión de la máquina (placas ↔ discos). */
function botonPareja(b, p) {
  return `<button class="btn pareja-btn" type="button" data-accion="pareja" data-bloque-id="${esc(b.id)}" data-ej="${esc(p.id)}">${esc(p.texto)}</button>`;
}

/** Texto y clase del estado de sincronización. */
export function estadoSync({ pendientes, enLinea }) {
  if (pendientes) return enLinea ? { txt: "Guardando…", cls: "" } : { txt: "Sin señal: se subirá después", cls: "warn" };
  return enLinea ? { txt: "Guardado", cls: "ok" } : { txt: "Sin señal", cls: "" };
}

/** Barra con la fecha de la sesión y el estado de sincronización. */
export function sesionHTML({ fecha, hoy, sync }) {
  return `<div class="sesion">
      <label class="ses-fecha">Sesión
        <input type="date" id="fecha-sesion" value="${esc(fecha)}" max="${esc(hoy)}" required>
      </label>
      ${fecha !== hoy ? `<span class="chip warn">Otro día</span>` : ""}
      <span class="sync ${sync.cls}" data-sync>${esc(sync.txt)}</span>
    </div>`;
}
