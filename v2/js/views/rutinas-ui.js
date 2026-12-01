// HTML de las rutinas por persona (H8.1, F-34): tarjeta "Rutina nueva", aviso
// de fin de bloque, vista previa de una rutina, hoja para empezar o volver a
// una rutina y la sección "Mi rutina" de Ajustes.
// Funciones puras: reciben los datos y devuelven texto HTML. Los nombres de
// rutinas, días y bloques salen de los datos: aquí solo hay etiquetas.
import { esc, formatoSeries, discoDe } from "../util.js";
import { fechaCorta } from "../registro.js";

/** Nombre de una rutina (si no está en el teléfono, un texto genérico). */
export const nombreRutina = (r) => r?.nombre || r?.id || "Rutina anterior";

/** "8 semanas · disponible desde el 7 dic" (lo que haya). */
function datosRutina(r) {
  return [
    r.semanas ? `${r.semanas} semanas` : null,
    r.disponibleDesde ? `desde el ${fechaCorta(r.disponibleDesde)}` : null,
    Array.isArray(r.dias) ? `${r.dias.length} días` : null
  ].filter(Boolean).join(" · ");
}

// ---------- Vista de día ----------

/** Tarjeta arriba de la vista de día: hay una rutina nueva para empezar. */
export function tarjetaRutinaNuevaHTML(r) {
  return `<section class="rut-nueva" aria-labelledby="rut-nueva-t">
      <div class="eyebrow">${esc(datosRutina(r))}</div>
      <h3 id="rut-nueva-t">Rutina nueva: ${esc(nombreRutina(r))}</h3>
      ${r.descripcion ? `<p>${esc(r.descripcion)}</p>` : ""}
      <div class="rut-btns">
        <button class="btn primary" type="button" data-accion="empezar-rutina" data-rutina="${esc(r.id)}">Empezar</button>
        <button class="btn" type="button" data-accion="ver-rutina" data-rutina="${esc(r.id)}">Ver ejercicios</button>
        <button class="btn quiet" type="button" data-accion="ahora-no-rutina" data-rutina="${esc(r.id)}">Ahora no</button>
      </div>
    </section>`;
}

/** Aviso discreto cuando la semana del programa pasó las semanas de la rutina. */
export function finBloqueHTML(semanas) {
  return `<div class="aviso-v1 fin-bloque" role="note">
      <span>Terminaste tu bloque de ${esc(semanas)} semanas. Cuando haya una rutina nueva, aparecerá aquí.</span>
    </div>`;
}

// ---------- Hoja: vista previa ----------

/**
 * Vista previa de solo lectura: días y bloques de la rutina, con los
 * ejercicios recomendados de cada bloque (el primero es el que se usa al empezar).
 * @param {object} op
 * @param {object} op.rutina
 * @param {Map} op.ejercicios      librería (id → ejercicio)
 * @param {boolean} op.puedeEmpezar  se muestra el botón "Empezar"
 * @param {boolean} op.esActual    es la rutina que la persona ya sigue
 */
export function vistaPreviaHTML({ rutina, ejercicios, puedeEmpezar, esActual = false }) {
  const dias = (rutina.dias || []).map((d, i) => {
    const bloques = (d.bloques || []).map((b) => {
      const ops = (b.opciones || []).map((id) => ejercicios.get(id)).filter((e) => e && e.activo !== false);
      return `<li class="pv-bloque">
          <span class="pv-b"><span class="pv-bn">${esc(b.nombre)}</span><span class="pv-bs mono">${esc(formatoSeries(b))}${b.descanso ? ` · ${esc(b.descanso)}` : ""}</span></span>
          ${ops.length ? `<span class="pv-ops">${ops.map((e, j) =>
            `<span class="pv-op${j === 0 ? " rec" : ""}"><i class="plate k-${discoDe(e.equipo)}" aria-hidden="true"></i>${esc(e.nombre)}</span>`).join("")}</span>` : ""}
        </li>`;
    }).join("");
    return `<section class="pv-dia">
        <h4><small>D${i + 1}</small> ${esc(d.nombre || d.corto || "")}</h4>
        ${d.desc ? `<p class="small">${esc(d.desc)}</p>` : ""}
        ${d.tiempo ? `<p class="small">≈ ${esc(d.tiempo)}</p>` : ""}
        ${bloques ? `<ul class="pv-bloques">${bloques}</ul>` : `<p class="small">Este día no tiene ejercicios.</p>`}
      </section>`;
  }).join("");
  return `<div class="ficha-c rut-ficha">
      <div class="eyebrow">Vista previa${esActual ? " · tu rutina" : ""}</div>
      <h3 id="rut-t" tabindex="-1">${esc(nombreRutina(rutina))}</h3>
      ${datosRutina(rutina) ? `<p class="small mono">${esc(datosRutina(rutina))}</p>` : ""}
      ${rutina.descripcion ? `<p class="ficha-tip">${esc(rutina.descripcion)}</p>` : ""}
      <p class="small">En cada bloque, el primer ejercicio es el que se usa al empezar. Después puedes cambiarlo en la tarjeta.</p>
      ${dias}
      <div class="ficha-b">
        ${puedeEmpezar ? `<button class="btn primary" type="button" data-accion="empezar-rutina" data-rutina="${esc(rutina.id)}">Empezar</button>` : ""}
        <button class="btn quiet" type="button" data-accion="cerrar-rutina">Cerrar</button>
      </div>
    </div>`;
}

// ---------- Hoja: empezar o volver ----------

/**
 * @param {object} op
 * @param {object} op.rutina   la rutina a empezar
 * @param {object} op.actual   la rutina que sigue hoy
 * @param {string} op.fecha    fecha de inicio propuesta (lunes de esta semana)
 * @param {string} op.hoy
 * @param {boolean} op.volver  es una rutina que ya usó
 */
export function empezarHTML({ rutina, actual, fecha, hoy, volver }) {
  const verbo = volver ? "Volver" : "Empezar";
  return `<div class="ficha-c rut-ficha">
      <div class="eyebrow">${volver ? "Rutina anterior" : "Rutina nueva"}</div>
      <h3 id="rut-t" tabindex="-1">${verbo} ${volver ? "a " : ""}${esc(nombreRutina(rutina))}</h3>
      <p class="conf-x">Tu semana 1 empieza el lunes de esta semana. Si empezaste otro día, cámbialo.</p>
      <label class="ses-fecha fecha-ini">Inicio
        <input type="date" id="fecha-rutina" value="${esc(fecha)}" max="${esc(hoy)}">
      </label>
      <p class="small">Tus registros y tus elecciones de ${esc(nombreRutina(actual))} se guardan. Puedes volver a esa rutina desde Ajustes → Mi rutina.</p>
      <div class="btns col">
        <button class="btn grande primary" type="button" data-accion="confirmar-rutina" data-rutina="${esc(rutina.id)}">${verbo}</button>
        <button class="btn grande" type="button" data-accion="cerrar-rutina">Cancelar</button>
      </div>
    </div>`;
}

// ---------- Ajustes → Mi rutina ----------

/**
 * @param {object} op
 * @param {object} op.actual          rutina actual
 * @param {string|null} op.fechaInicio  inicio guardado (null = sin confirmar)
 * @param {string} op.propuesta       inicio propuesto si no hay guardado
 * @param {number|null} op.n          semana del programa hoy
 * @param {object|null} op.recomendada  rutina recomendada si es distinta (cargada)
 * @param {boolean} op.disponibleRec  la recomendada ya se puede empezar
 * @param {Array<{rutinaId, desde}>} op.anteriores
 * @param {Map} op.rutinas            id → rutina (las que están en el teléfono)
 */
export function miRutinaHTML({ actual, fechaInicio, propuesta, n, recomendada, disponibleRec, anteriores, rutinas }) {
  const inicio = fechaInicio || propuesta;
  const semana = n != null && n >= 1 ? `Semana ${n}${actual.semanas ? ` de ${actual.semanas}` : ""}` : null;
  const rec = recomendada ? `<div class="rut-rec">
        <div class="eyebrow">Rutina nueva</div>
        <b class="rut-nom">${esc(nombreRutina(recomendada))}</b>
        ${recomendada.descripcion ? `<p class="small">${esc(recomendada.descripcion)}</p>` : ""}
        ${!disponibleRec && recomendada.disponibleDesde ? `<p class="small mono">Disponible desde el ${esc(fechaCorta(recomendada.disponibleDesde))}</p>` : ""}
        <div class="btns">
          ${disponibleRec ? `<button class="btn primary" type="button" data-accion="empezar-rutina" data-rutina="${esc(recomendada.id)}">Empezar</button>` : ""}
          <button class="btn" type="button" data-accion="ver-rutina" data-rutina="${esc(recomendada.id)}">Ver ejercicios</button>
        </div>
      </div>` : "";
  const ant = anteriores.length ? `<h4 class="sec">Volver a una rutina anterior</h4>
      <ul class="rut-ant">${anteriores.map((h) => {
        const r = rutinas.get(h.rutinaId);
        return `<li>
          <span class="rut-ant-t"><b>${esc(nombreRutina(r))}</b>${h.desde ? `<span class="small">Desde el ${esc(fechaCorta(h.desde))}</span>` : ""}</span>
          <button class="btn" type="button" data-accion="volver-rutina" data-rutina="${esc(h.rutinaId)}" aria-label="Volver a ${esc(nombreRutina(r))}">Volver</button>
        </li>`;
      }).join("")}</ul>
      <p class="small">Al volver, vuelven también tus elecciones de esa rutina. No se borra nada.</p>` : "";
  return `<section class="panel ajuste mi-rutina">
      <h3>Mi rutina</h3>
      <div class="rut-act">
        <b class="rut-nom">${esc(nombreRutina(actual))}</b>
        <span class="small">Desde el ${esc(fechaCorta(inicio))}${fechaInicio ? "" : " (sin confirmar)"}${semana ? ` · ${esc(semana)}` : ""}</span>
        <div class="btns"><button class="btn" type="button" data-accion="ver-rutina" data-rutina="${esc(actual.id)}">Ver ejercicios</button></div>
      </div>
      ${rec}
      ${ant}
    </section>`;
}
