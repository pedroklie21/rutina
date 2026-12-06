// HTML de Progreso → Historial (H9, F-15): las sesiones por fecha.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc } from "../util.js";
import { fechaTabla } from "../progreso.js";

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** "lun 30 nov" (con el año si no es el de hoy). */
export function fechaConDia(fecha, hoy) {
  const [a, m, d] = String(fecha).split("-").map(Number);
  return `${DIAS[new Date(a, m - 1, d).getDay()]} ${fechaTabla(fecha, hoy)}`;
}

const nombreDia = (x) => `D${x.i + 1} ${x.dia.corto || x.dia.nombre}`;

/**
 * @param {object} op
 * @param {Array} op.sesiones     de historialDe()
 * @param {string} op.hoy
 * @param {number} op.limite      cuántas sesiones se muestran
 * @param {(id) => string} op.nombreFase  nombre de una fase por su id ("" si no hay programa)
 * @param {(id) => boolean} op.esDescarga
 * @param {(id) => boolean} [op.dudoso]  (H11.1) el registro parece un error
 */
export function historialHTML({ sesiones, hoy, limite, nombreFase, esDescarga, dudoso = () => false }) {
  if (!sesiones.length) {
    return `<section class="panel">
        <h3>Todavía no hay sesiones</h3>
        <p>Cuando anotes series, aquí verás cada sesión por fecha. Puedes abrirla para corregirla o borrarla.</p>
      </section>`;
  }
  const tarjetas = sesiones.slice(0, limite).map((s) => {
    const fc = fechaConDia(s.fecha, hoy);
    const dias = s.dias.map((x) => {
      if (x.esActual && x.dia) {
        return `<button class="btn h-abrir" type="button" data-accion="hist-abrir" data-fecha="${esc(s.fecha)}" data-dia="${esc(x.diaId)}"
            aria-label="Abrir ${esc(nombreDia(x))} del ${esc(fc)}">${esc(nombreDia(x))} <span aria-hidden="true">›</span></button>`;
      }
      const txt = x.dia ? nombreDia(x) : "Día de otra rutina";
      return `<span class="h-otro">${esc(txt)}${x.rutina ? ` <span class="small">· ${esc(x.rutina.nombre || x.rutina.id)}</span>` : ""}</span>`;
    }).join("");
    const fases = s.fases.map((f) => nombreFase(f) ? `<span class="tag${esDescarga(f) ? " desc" : ""}">${esc(nombreFase(f))}</span>` : "").join("");
    const filas = s.ejercicios.map((e) => `<li>
        <span class="h-ej"><span class="h-nom">${e.superserie ? `<span class="ss-tag">${esc(e.superserie)}</span> ` : ""}${esc(e.nombre)}${e.soloHoy ? ` <span class="tag hoy">Solo hoy</span>` : ""}${dudoso(e.id) ? ` <span class="tag dud">Parece un error</span>` : ""}</span>
          <span class="h-ser">${esc(e.texto)}</span>
          <button class="enlace h-cambiar" type="button" data-accion="cambiar-ej" data-id="${esc(e.id)}" aria-label="Cambiar el ejercicio de ${esc(e.nombre)} del ${esc(fc)}">Cambiar ejercicio</button></span>
        <button class="cerrar-x" type="button" data-accion="hist-borrar" data-id="${esc(e.id)}" aria-label="Borrar ${esc(e.nombre)} del ${esc(fc)}">×</button>
      </li>`).join("");
    return `<li class="hcard">
        <div class="h-cab">
          <h3 class="h-fecha">${esc(fc)}</h3>
          <span class="small mono">${s.ejercicios.length} ${s.ejercicios.length === 1 ? "ejercicio" : "ejercicios"} · ${s.nSeries} ${s.nSeries === 1 ? "serie" : "series"}</span>
          ${fases}
        </div>
        ${dias ? `<div class="h-dias">${dias}</div>` : ""}
        <ul class="h-lista">${filas}</ul>
        <div class="h-pie"><button class="btn quiet peligro" type="button" data-accion="hist-borrar-fecha" data-fecha="${esc(s.fecha)}">Borrar sesión</button></div>
      </li>`;
  }).join("");
  const faltan = sesiones.length - limite;
  return `<p class="small">Toca el día de una sesión para abrirla con esa fecha y corregirla.</p>
    <ul class="hgrid">${tarjetas}</ul>
    ${faltan > 0 ? `<div class="btns col"><button class="btn grande" type="button" data-accion="hist-mas">Ver más sesiones (${faltan})</button></div>` : ""}`;
}
