// HTML del Resumen de la semana, el mes y el año, de las Insignias y de la
// tarjeta "Tu semana" (H16, F-43 y F-44) en Progreso → Yo.
// Funciones puras: reciben los datos y devuelven texto HTML. Sin ventanas:
// todo va dentro de las tarjetas.
import { esc } from "../util.js";
import { fechaTabla } from "../progreso.js";
import { conSigno } from "../cuerpo.js";
import { etiquetaPeriodo, textoKg, fnum } from "../resumen-periodo.js";
import { GRUPOS } from "../insignias.js";

const plural = (n, uno, varios) => (n === 1 ? uno : varios);
const TIPOS = [["semana", "Semana"], ["mes", "Mes"], ["anio", "Año"]];

/**
 * Tarjeta "Tu semana" (arriba de Yo, de lunes a miércoles): la semana que terminó.
 * @param {object} op
 * @param {object} op.res  de resumenPeriodo() (semana pasada)
 * @param {string} op.hoy
 */
export function tuSemanaHTML({ res, hoy }) {
  const p = res.periodo;
  const datos = [
    `<span><b>${res.sesiones}${res.previstos ? `<small>/${res.previstos}</small>` : ""}</b> ${plural(res.sesiones, "sesión", "sesiones")}</span>`,
    `<span><b>${fnum(res.series)}</b> series</span>`,
    res.kg >= 1 ? `<span><b>${esc(textoKg(res.kg))}</b> ${res.kg >= 1000 ? "levantadas" : "levantados"}</span>` : "",
    res.racha ? `<span><b>${res.racha}</b> ${plural(res.racha, "semana", "semanas")} de racha 🔥</span>` : ""
  ].filter(Boolean).join("");
  return `<section class="panel tusem" aria-labelledby="tusem-t">
      <div class="tusem-h">
        <h3 id="tusem-t">Tu semana <span class="small">${esc(etiquetaPeriodo(p, hoy))}</span></h3>
        <button class="cerrar-x" type="button" data-accion="tu-semana-ocultar" aria-label="Ocultar el resumen de la semana">×</button>
      </div>
      <div class="gdat">${datos}</div>
      ${res.insignias.length ? `<p class="small">🏅 ${esc(res.insignias.map((i) => i.nombre).join(", "))}</p>` : ""}
      <div class="btns">
        <button class="btn primary" type="button" data-accion="tu-semana-ver">Ver resumen</button>
        <button class="btn quiet" type="button" data-accion="tu-semana-ocultar">Ocultar</button>
      </div>
    </section>`;
}

/**
 * Sección "Resumen" (debajo de Constancia).
 * @param {object} op
 * @param {object} op.res          de resumenPeriodo()
 * @param {string} op.hoy
 * @param {boolean} op.puedeAntes  hay períodos anteriores con registros
 * @param {boolean} op.puedeDespues  no es el período actual
 * @param {string|null} [op.manual]  texto para copiar a mano si no se pudo compartir
 */
export function resumenPeriodoHTML({ res, hoy, puedeAntes, puedeDespues, manual = null }) {
  const p = res.periodo;
  const etiqueta = etiquetaPeriodo(p, hoy);
  const sel = TIPOS.map(([k, txt]) =>
    `<button class="segb" type="button" data-accion="rp-tipo" data-tipo="${k}" aria-pressed="${p.tipo === k}">${txt}</button>`).join("");
  const nav = `<div class="rsm-nav">
      <button class="rsm-flecha" type="button" data-accion="rp-mover" data-n="-1" aria-label="Período anterior"${puedeAntes ? "" : " disabled"}>‹</button>
      <p class="rsm-et"><b>${esc(etiqueta)}</b>${res.enCurso ? ` <span class="tag hoy">en curso</span>` : ""}</p>
      <button class="rsm-flecha" type="button" data-accion="rp-mover" data-n="1" aria-label="Período siguiente"${puedeDespues ? "" : " disabled"}>›</button>
    </div>`;
  const cab = `<div class="rsm-h"><h3 id="resumen-t">Resumen</h3><div class="seg" role="group" aria-label="Período del resumen">${sel}</div></div>${nav}`;

  if (!res.sesiones) {
    return `<section class="panel rsm" id="resumen" aria-labelledby="resumen-t" tabindex="-1">${cab}
        <p class="small">${res.futuro ? "Este período todavía no empieza." : res.enCurso ? "Todavía no hay sesiones en este período." : "No entrenaste en este período."}</p>
      </section>`;
  }

  const sesTxt = p.tipo === "semana"
    ? `<b>${res.sesiones}${res.previstos ? `<small>/${res.previstos}</small>` : ""}</b><span>${plural(res.sesiones, "sesión", "sesiones")}${res.cumplida ? " ✅" : ""}</span>`
    : `<b>${fnum(res.sesiones)}</b><span>${plural(res.sesiones, "sesión", "sesiones")} · ${esc(fnum(res.porSemana, 1))} por semana</span>`;
  const stats = [
    sesTxt,
    `<b>${fnum(res.series)}</b><span>series</span>`,
    `<b>${esc(res.kg >= 1 ? textoKg(res.kg) : "0")}</b><span>kg levantados</span>`,
    `<b>${fnum(res.records.n)}</b><span>${plural(res.records.n, "récord nuevo", "récords nuevos")}</span>`,
    `<b>${res.mejoraron}${res.comparados ? `<small>/${res.comparados}</small>` : ""}</b><span>ejercicios mejoraron</span>`,
    `<b>${res.racha ?? "—"}</b><span>${res.racha === 1 ? "semana" : "semanas"} de racha${res.racha ? " 🔥" : ""}</span>`
  ].map((x) => `<div class="stat">${x}</div>`).join("");

  const recs = res.records.lista.length
    ? `<h4 class="rsm-sub">Récords</h4>
       <ul class="rsm-lista">${res.records.lista.map((r) => `<li>${esc(r.texto)} <span class="small">${esc(fechaTabla(r.fecha, hoy))}</span></li>`).join("")}</ul>
       ${res.records.mas ? `<p class="small">y ${res.records.mas} ${plural(res.records.mas, "ejercicio", "ejercicios")} más</p>` : ""}`
    : "";
  const peso = res.peso
    ? `<p class="small rsm-peso"><span class="lbl">Peso corporal:</span> ${esc(conSigno(res.peso.kg, "kg"))} <span class="small">(${esc(fechaTabla(res.peso.desde, hoy))} → ${esc(fechaTabla(res.peso.hasta, hoy))} · solo lo ves tú)</span></p>`
    : "";
  const ins = res.insignias.length
    ? `<p class="rsm-ins">🏅 ${esc(res.insignias.map((i) => i.nombre).join(", "))}</p>`
    : "";

  return `<section class="panel rsm" id="resumen" aria-labelledby="resumen-t" tabindex="-1">${cab}
      <div class="stats rsm-stats">${stats}</div>
      ${res.equivalencia ? `<p class="rsm-eq">Levantaste el peso de… <b>${esc(res.equivalencia.texto)}</b></p>` : ""}
      ${ins}
      ${recs}
      ${peso}
      <p class="small">≈ Kg levantados: kg × repeticiones de tus series con peso (con la barra o la máquina; las mancuernas, por las dos). Es una estimación.</p>
      ${manual ? `<label class="small" for="rp-manual">No se pudo compartir. Copia el texto:</label>
        <textarea class="field res-manual" id="rp-manual" rows="4" readonly>${esc(manual)}</textarea>` : ""}
      <div class="btns"><button class="btn primary" type="button" data-accion="rp-compartir">Compartir</button></div>
      <p class="small">Se comparte solo el entrenamiento: sin tu peso corporal.</p>
    </section>`;
}

/**
 * Sección "Insignias": las ganadas con su fecha y las que faltan, en gris, con su
 * progreso. La próxima de cada grupo va destacada.
 * @param {object} op
 * @param {object|null} op.res  de insigniasDe() (null = sin la rutina: no se muestra)
 * @param {string} op.hoy
 */
export function insigniasHTML({ res, hoy }) {
  if (!res) return "";
  const grupos = GRUPOS.map((g) => {
    const l = res.lista.filter((i) => i.grupo === g.id);
    if (!l.length) return "";
    const filas = l.map((i) => {
      const prox = res.proximas.get(g.id) === i.id;
      const cls = i.ganada ? "ins ganada" : prox ? "ins falta prox" : "ins falta";
      const det = i.ganada
        ? `<span class="ins-f">${esc(fechaTabla(i.fecha, hoy))}</span>`
        : `<span class="ins-p">${esc(i.progreso)}</span>${prox ? `<span class="ins-c">${esc(i.como)}</span>` : ""}`;
      return `<li class="${cls}">
          <span class="ins-i" aria-hidden="true">${i.ganada ? "🏅" : g.emoji}</span>
          <span class="ins-t"><span class="ins-n">${esc(i.nombre)}${prox ? ` <span class="tag ins-tag">próxima</span>` : ""}</span>${det}</span>
          <span class="sr">${i.ganada ? "Ganada." : "Todavía no."}</span>
        </li>`;
    }).join("");
    return `<h4 class="rsm-sub">${g.emoji} ${esc(g.nombre)}</h4><ul class="ins-grid">${filas}</ul>`;
  }).join("");
  const total = res.lista.length;
  return `<section class="panel insignias" id="insignias" aria-labelledby="ins-t">
      <h3 id="ins-t">Insignias <span class="small">${res.ganadas} de ${total}</span></h3>
      ${grupos}
    </section>`;
}
