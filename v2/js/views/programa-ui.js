// HTML del programa (H8): barra de semana y fase, avisos, calentamiento,
// secciones de Ajustes y la sección "Programa" de Claves.
// Funciones puras: reciben los datos y devuelven texto HTML. Todo el
// contenido sale de config/programa: aquí solo hay etiquetas de la interfaz.
import { esc } from "../util.js";
import { fkg, fechaCorta } from "../registro.js";
import { esDescarga } from "../programa.js";

const lista = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : []);
const ul = (items) => (items.length ? `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");
const mayus = (t) => String(t || "").replace(/^./, (c) => c.toLocaleUpperCase("es"));

/**
 * "40 % · 25 kg × 10" (sin kg: "40 % × 10"). H9: con peso de barra o máquina,
 * los kg son de discos ("40 % · 5 kg en discos × 10") o `soloBase` ("solo la barra").
 */
export function pasoTexto(p) {
  const reps = p.reps != null ? ` × ${p.reps}` : "";
  if (p.soloBase) return `${p.porcentaje} % · ${p.soloBase}${reps}`;
  return p.kg != null ? `${p.porcentaje} % · ${fkg(p.kg)} kg${p.enDiscos ? " en discos" : ""}${reps}` : `${p.porcentaje} %${reps}`;
}

// ---------- Vista de día ----------

/**
 * Barra "Semana N · fase · esfuerzo". Al tocarla se ve el texto de la fase
 * y el enlace a Claves.
 */
export function barraProgramaHTML({ n, fase, abierta }) {
  if (!fase) return "";
  const desc = esDescarga(fase);
  return `<div class="prog-barra${desc ? " descarga" : ""}">
      <button class="prog-b" type="button" data-accion="barra-programa" aria-expanded="${abierta}" aria-controls="prog-det">
        <span class="prog-t"><span class="prog-n">Semana ${n}</span> · <span class="prog-f">${esc(fase.nombre || fase.id)}</span>${fase.esfuerzo ? ` · <span class="prog-e">${esc(fase.esfuerzo)}</span>` : ""}</span>
      </button>
      <div class="prog-det" id="prog-det" ${abierta ? "" : "hidden"}>
        ${fase.texto ? `<p>${esc(fase.texto)}</p>` : ""}
        <button class="enlace" type="button" data-accion="ver-programa">Ver el programa en Claves</button>
      </div>
    </div>`;
}

/** Aviso visible en la semana de descarga. */
export function avisoDescargaHTML(fase) {
  if (!esDescarga(fase)) return "";
  return `<div class="aviso-desc" role="note">
      <b>${esc(fase.nombre || fase.id)}</b>${fase.esfuerzo ? `<span class="d-esf">${esc(fase.esfuerzo)}</span>` : ""}${fase.texto ? `<span>${esc(fase.texto)}</span>` : ""}
    </div>`;
}

/** Aviso discreto: confirmar una vez la fecha de inicio propuesta. */
export function avisoInicioHTML(propuesta, hoy) {
  const txt = propuesta === hoy ? "¿Empiezas el programa hoy?" : `¿Empezaste el programa el ${fechaCorta(propuesta)}?`;
  return `<div class="aviso-v1 aviso-ini" role="note">
      <span>${esc(txt)}</span>
      <button class="btn" type="button" data-accion="confirmar-inicio">Confirmar</button>
      <button class="btn quiet" type="button" data-accion="cambiar-inicio">Cambiar</button>
    </div>`;
}

/**
 * Bloque desplegable "Calentamiento · 10 min" (cerrado por defecto).
 * @param {object} op
 * @param {object} op.cal        programa.calentamiento
 * @param {string} op.tipoDia    dia.calentamiento ("torso", "pierna"…)
 * @param {{nombre, pasos}|null} op.aprox  series de aproximación del primer bloque
 * @param {boolean} op.abierto
 * @param {string} op.diaId
 */
export function calentamientoHTML({ cal, tipoDia, aprox, abierto, diaId }) {
  if (!cal) return "";
  const general = lista(cal.general);
  const movilidad = lista(cal.movilidad?.[tipoDia]);
  if (!general.length && !movilidad.length && !aprox) return "";
  return `<details class="calent" data-calent="${esc(diaId)}"${abierto ? " open" : ""}>
      <summary>Calentamiento${cal.duracion ? ` · ${esc(cal.duracion)}` : ""}</summary>
      <div class="calent-c">
        ${general.length ? `<h4 class="sec">General</h4>${ul(general)}` : ""}
        ${movilidad.length ? `<h4 class="sec">Movilidad</h4>${ul(movilidad)}` : ""}
        ${aprox ? `<h4 class="sec">Series de aproximación · ${esc(aprox.nombre)}</h4>
          <ol class="aprox">${aprox.pasos.map((p) => `<li><b>${esc(pasoTexto(p))}</b>${p.nota ? ` <span class="small">(${esc(p.nota)})</span>` : ""}</li>`).join("")}</ol>
          ${aprox.sinHistorial ? `<p class="small">Aún no hay un registro de este ejercicio: aplica los porcentajes a tu peso de trabajo.</p>` : ""}
          ${cal.aproximacion?.texto ? `<p class="small">${esc(cal.aproximacion.texto)}</p>` : ""}` : ""}
      </div>
    </details>`;
}

/** Línea de la serie ligera en la tarjeta del segundo bloque (músculo distinto). */
export function serieLigeraHTML(pasos) {
  if (!pasos?.length) return "";
  return `<p class="ligera"><span class="lbl">Calentamiento</span> ${pasos.map((p) =>
    `<b>${esc(pasoTexto(p))}</b>${p.nota ? ` <span class="small">(${esc(p.nota)})</span>` : ""}`).join(" · ")}</p>`;
}

// ---------- Ajustes ----------

/**
 * Inicio del programa (fecha de inicio y reiniciar). Desde H9 va en Ajustes → Mi rutina.
 * @param {object} op
 * @param {object|null} op.programa
 * @param {string|null} op.fechaInicio  guardada (null = sin confirmar)
 * @param {string} op.propuesta         la que se usa si no hay guardada
 * @param {{n, fase}} op.hoyFase        semana y fase de hoy
 * @param {string} op.hoy
 */
export function ajustesProgramaHTML({ programa, fechaInicio, propuesta, hoyFase, hoy }) {
  const prog = programa ? `<section class="panel ajuste">
      <h3>Inicio del programa</h3>
      <p class="small">La semana del programa se cuenta desde el lunes de la semana de inicio.${fechaInicio ? "" : " Aún no confirmaste la fecha: se usa la propuesta."}</p>
      <label class="ses-fecha fecha-ini">Inicio
        <input type="date" id="fecha-inicio" value="${esc(fechaInicio || propuesta)}" max="${esc(hoy)}">
      </label>
      ${hoyFase?.fase ? `<p class="small mono">Hoy: semana ${hoyFase.n} · ${esc(hoyFase.fase.nombre || hoyFase.fase.id)}</p>` : ""}
      <div class="btns col">
        ${fechaInicio ? "" : `<button class="btn primary grande" type="button" data-accion="confirmar-inicio">Confirmar ${esc(fechaCorta(propuesta))}</button>`}
        <button class="btn grande" type="button" data-accion="reiniciar-programa">Reiniciar programa</button>
      </div>
    </section>` : "";
  return prog;
}

/**
 * Ajustes → Descanso (H8; sección propia desde H9).
 * @param {object} op
 * @param {boolean} op.auto         iniciar el descanso automáticamente
 * @param {boolean} op.pantalla     mantener la pantalla encendida
 * @param {boolean} op.hayWakeLock  el navegador lo permite
 * @param {boolean} [op.pasar]      (H13, F-39) pasar solo al siguiente ejercicio
 */
export function ajustesDescansoHTML({ auto, pantalla, hayWakeLock, pasar = true }) {
  return `<section class="panel ajuste">
      <h3>Descanso</h3>
      <label class="eq toggle"><input type="checkbox" id="aj-auto"${auto ? " checked" : ""}><span>Iniciar el descanso automáticamente</span></label>
      <p class="small">Al completar una serie empieza la cuenta del descanso del bloque. También puedes tocar el descanso de cada tarjeta.</p>
      <label class="eq toggle"><input type="checkbox" id="aj-pantalla"${pantalla && hayWakeLock ? " checked" : ""}${hayWakeLock ? "" : " disabled"}><span>Mantener la pantalla encendida mientras entreno</span></label>
      ${hayWakeLock ? "" : `<p class="small">Este navegador no lo permite.</p>`}
      <label class="eq toggle"><input type="checkbox" id="aj-pasar"${pasar ? " checked" : ""}><span>Pasar solo al siguiente ejercicio</span></label>
      <p class="small">Al completar todas las series, la tarjeta se cierra con un resumen y se abre la siguiente. Tócala para corregir.</p>
    </section>`;
}

// ---------- Claves → Programa ----------

const semanasTexto = (s) => (Array.isArray(s) ? (s[1] != null && s[1] !== s[0] ? `Semanas ${s[0]}–${s[1]}` : `Semana ${s[0]}`) : "");

/** Sección "Programa" de Claves (de config/programa). */
export function clavesProgramaHTML(programa) {
  if (!programa) return "";
  const fases = Array.isArray(programa.fases) ? programa.fases : [];
  const cal = programa.calentamiento || {};
  const mov = cal.movilidad && typeof cal.movilidad === "object" ? Object.entries(cal.movilidad) : [];
  const pasos = [...(cal.aproximacion?.primerEjercicio || []), ...(cal.aproximacion?.musculoDistinto || [])];
  const glos = (Array.isArray(programa.glosario) ? programa.glosario : []).filter((g) => g?.termino);
  return `<section class="panel clave" id="clave-programa" tabindex="-1">
      <h3>Programa</h3>
      ${fases.length ? `<h4 class="sec">Fases</h4>
      <table class="tabla-claves">
        <thead><tr><th scope="col">Semanas</th><th scope="col">Fase</th><th scope="col">Esfuerzo</th><th scope="col">Qué buscar</th></tr></thead>
        <tbody>${fases.map((f) => `<tr><th scope="row">${esc(semanasTexto(f.semanas))}</th>
          <td data-col="Fase">${esc(f.nombre || f.id)}</td><td data-col="Esfuerzo">${esc(f.esfuerzo || "")}</td><td data-col="Qué buscar">${esc(f.texto || "")}</td></tr>`).join("")}</tbody>
      </table>` : ""}
      ${programa.ciclo?.texto ? `<p>${esc(programa.ciclo.texto)}</p>` : ""}
      ${lista(cal.general).length || mov.length || pasos.length ? `<h4 class="sec">Calentamiento${cal.duracion ? ` · ${esc(cal.duracion)}` : ""}</h4>
      ${ul(lista(cal.general))}
      ${mov.map(([k, v]) => lista(v).length ? `<p><b>Movilidad · ${esc(mayus(k))}:</b> ${esc(lista(v).join(" · "))}</p>` : "").join("")}
      ${pasos.length ? `<table class="tabla-claves">
        <thead><tr><th scope="col">Serie</th><th scope="col">Reps</th><th scope="col">Nota</th></tr></thead>
        <tbody>${pasos.map((p) => `<tr><th scope="row">${esc(p.porcentaje)} %</th><td data-col="Reps">${esc(p.reps ?? "")}</td><td data-col="Nota">${esc(p.nota || "")}</td></tr>`).join("")}</tbody>
      </table>` : ""}
      ${cal.aproximacion?.texto ? `<p>${esc(cal.aproximacion.texto)}</p>` : ""}` : ""}
      ${glos.length ? `<h4 class="sec">Glosario</h4>
      <dl class="glosario">${glos.map((g) => `<dt>${esc(g.termino)}</dt><dd>${esc(g.definicion || "")}</dd>`).join("")}</dl>` : ""}
      ${programa.consejoRpe ? `<h4 class="sec">Cómo calcular el RPE</h4><p>${esc(programa.consejoRpe)}</p>` : ""}
    </section>`;
}
