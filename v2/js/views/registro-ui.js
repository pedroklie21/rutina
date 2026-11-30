// HTML del registro de series de una tarjeta y de la barra de sesión.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc } from "../util.js";
import {
  camposDe, fkg, fechaCorta, serieCompleta, seriesValidas, textoSeries, sugerencia, textoPrimeraVez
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
 */
export function registroHTML({ b, e, tipo, series, previo, rangoAntes }) {
  const campos = camposDe(tipo);
  const n = Math.max(b.series || 1, series.length);
  const rango = { n: b.series || 1, lo: b.repsMin, hi: b.repsMax };

  let prev;
  if (previo) {
    const sug = sugerencia({ series: previo.series, tipo, rango, rangoAntes, inc: e.incrementoKg });
    prev = `La vez pasada (${esc(fechaCorta(previo.fecha))}): ${esc(textoSeries(previo.series, tipo))}${sug ? ` → <b>${esc(sug)}</b>` : ""}`;
  } else {
    prev = esc(textoPrimeraVez(tipo, b.repsMin));
  }

  const celdas = Array.from({ length: n }, (_, j) => {
    const s = series[j] || {}, p = previo?.series?.[j] || {};
    const inputs = campos.map((c) => {
      const ph = p[c] != null ? valorCampo(p[c], c) : PISTA[tipo][c];
      return `<input type="text" inputmode="${c === "kg" ? "decimal" : "numeric"}" enterkeyhint="next" autocomplete="off"
          data-reg="${esc(b.id)}" data-j="${j}" data-campo="${c}" value="${esc(valorCampo(s[c], c))}" placeholder="${esc(ph)}"
          aria-label="Serie ${j + 1}: ${NOMBRE_CAMPO[tipo][c]}">`;
    }).join(`<i aria-hidden="true">×</i>`);
    return `<div class="set${campos.length === 1 ? " uno" : ""}${serieCompleta(s, tipo) ? " done" : ""}"><span class="sn">S${j + 1}</span>${inputs}</div>`;
  }).join("");

  const hechas = seriesValidas(series, tipo).length;
  return `<div class="log">
      <div class="log-h">
        <p class="prev">${prev}</p>
        <span class="cnt${hechas >= rango.n ? " full" : ""}" data-cnt="${esc(b.id)}">${hechas}/${rango.n}</span>
      </div>
      <div class="sets${campos.length === 1 ? " uno" : ""}">${celdas}</div>
    </div>`;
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
