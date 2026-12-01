// HTML de la sección "Cuerpo" de Progreso → Yo (H9, F-05): peso corporal y
// cintura, con el promedio semanal del peso y una gráfica de cada uno.
// Funciones puras: reciben los datos y devuelven texto HTML. Privado: esto
// solo lo ve la persona (el grupo, si se comparte, ve solo el cambio).
import { esc } from "../util.js";
import { fechaTabla } from "../progreso.js";
import { f1, conSigno, tendenciaLineal, puntosPeso, puntosCintura } from "../cuerpo.js";

/** Gráfica con un punto por dato y la recta de tendencia (línea punteada). */
function grafica({ puntos, unidad, titulo, hoy }) {
  if (puntos.length < 2) return `<p class="small">Con dos datos o más aparece la gráfica de ${esc(titulo.toLocaleLowerCase("es"))}.</p>`;
  const W = 320, H = 130, L = 40, R = 10, T = 12, B = 24;
  const ys = puntos.map((p) => p.y), mn = Math.min(...ys), mx = Math.max(...ys);
  const pad = (mx - mn) * 0.1 || 1, lo = mn - pad, hi = mx + pad;
  const x0 = puntos[0].x, x1 = puntos[puntos.length - 1].x, rx = x1 - x0 || 1;
  const x = (v) => L + ((v - x0) / rx) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const tl = tendenciaLineal(puntos);
  const tendencia = tl ? `<line x1="${x(x0).toFixed(1)}" y1="${y(tl.a + tl.b * x0).toFixed(1)}" x2="${x(x1).toFixed(1)}" y2="${y(tl.a + tl.b * x1).toFixed(1)}"
      stroke="var(--muted)" stroke-width="1.6" stroke-dasharray="5 4"/>` : "";
  const ultimo = puntos[puntos.length - 1], primero = puntos[0];
  const desc = `${titulo}: de ${f1(primero.y)} ${unidad} el ${fechaTabla(primero.fecha, hoy)} a ${f1(ultimo.y)} ${unidad} el ${fechaTabla(ultimo.fecha, hoy)}.`;
  const eje = (v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)"/>
    <text x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(f1(v))}</text>`;
  return `<figure class="grafica">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(desc)}">
        ${eje(mx)}${mx !== mn ? eje(mn) : ""}
        ${tendencia}
        <polyline points="${puntos.map((p) => `${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
        ${puntos.map((p) => `<circle cx="${x(p.x).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="3" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>`).join("")}
        <text x="${L}" y="${H - 6}" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(fechaTabla(primero.fecha, hoy))}</text>
        <text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(fechaTabla(ultimo.fecha, hoy))}</text>
      </svg>
      <figcaption class="small">${esc(titulo)} · la línea punteada es la tendencia</figcaption>
    </figure>`;
}

/**
 * @param {object} op
 * @param {object} op.r          de resumenCuerpo()
 * @param {Array} op.recientes   últimas medidas [{id, fecha, pesoKg, cinturaCm}] (de la más nueva a la más vieja)
 * @param {string} op.hoy
 * @param {{fecha, peso, cintura}} op.campos  valores de los campos (borrador)
 * @param {boolean} op.compartido  la persona comparte su progreso corporal con el grupo
 * @param {{fecha, pesoKg}|null} [op.inicial]  (H10, F-57) primer peso anotado; null = ningún peso:
 *   arriba se pide "Anota tu peso de hoy…"
 * @param {string} [op.pesoHoy]  borrador de la casilla de esa tarjeta
 */
export function cuerpoHTML({ r, recientes, hoy, campos, compartido, inicial = null, pesoHoy = "" }) {
  // Sin ningún peso anotado (ni aquí ni en Mi perfil): tarjeta para empezar.
  const empezar = inicial ? "" : `<section class="panel cu-empezar" aria-labelledby="cu-empezar-t">
      <h4 id="cu-empezar-t">Anota tu peso de hoy para empezar a ver tu progreso</h4>
      <div class="cu-form">
        <label class="cu-campo"><span class="lbl">Peso (kg)</span>
          <input class="field" id="cu-peso-hoy" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(pesoHoy)}" placeholder="78,5"></label>
        <button class="btn primary" type="button" data-accion="guardar-peso-hoy">Guardar</button>
      </div>
    </section>`;
  const peso = r.esta
    ? `<div class="stat"><b>${esc(f1(r.esta.prom))}<small> kg</small></b><span>promedio de esta semana (${r.esta.n} ${r.esta.n === 1 ? "dato" : "datos"})${r.cambioSemana != null ? ` · ${esc(conSigno(r.cambioSemana, "kg"))} vs. la semana anterior con datos` : ""}</span></div>`
    : `<div class="stat"><b>—</b><span>${r.anterior ? `sin peso esta semana · la anterior: ${esc(f1(r.anterior.prom))} kg` : "sin datos de peso"}</span></div>`;
  const cint = r.ultimaCintura
    ? `<div class="stat"><b>${esc(f1(r.ultimaCintura.cm))}<small> cm</small></b><span>cintura el ${esc(fechaTabla(r.ultimaCintura.fecha, hoy))}${r.cambioCintura != null ? ` · ${esc(conSigno(r.cambioCintura, "cm"))} vs. la anterior` : ""}</span></div>`
    : `<div class="stat"><b>—</b><span>sin datos de cintura</span></div>`;
  const lista = recientes.length ? `<ul class="h-lista cu-lista">${recientes.map((m) => `<li>
      <span class="h-ej"><span class="h-nom">${esc(fechaTabla(m.fecha, hoy))}</span>
        <span class="h-ser">${[m.pesoKg != null ? `${f1(m.pesoKg)} kg` : null, m.cinturaCm != null ? `${f1(m.cinturaCm)} cm` : null].filter(Boolean).join(" · ")}</span></span>
      <button class="cerrar-x" type="button" data-accion="borrar-medida" data-id="${esc(m.id)}" aria-label="Borrar la medida del ${esc(fechaTabla(m.fecha, hoy))}">×</button>
    </li>`).join("")}</ul>` : "";
  const ini = inicial
    ? `<p class="small mono cu-ini">Peso inicial: ${esc(f1(inicial.pesoKg))} kg (${esc(fechaTabla(inicial.fecha, hoy))})</p>` : "";
  return `<h3 class="sect" id="cuerpo">Cuerpo</h3>
    ${empezar}
    <section class="panel cuerpo">
      <p class="small">Privado${compartido ? ". Tu grupo ve solo el cambio (no tu peso ni tu cintura)" : ""}. Pésate en condiciones parecidas (por ejemplo, al despertar) y compara promedios semanales, no días sueltos.</p>
      <div class="cu-form">
        <label class="ses-fecha">Fecha <input type="date" id="cu-fecha" value="${esc(campos.fecha || hoy)}" max="${esc(hoy)}"></label>
        <label class="cu-campo"><span class="lbl">Peso (kg)</span>
          <input class="field" id="cu-peso" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(campos.peso)}" placeholder="78,5"></label>
        <label class="cu-campo"><span class="lbl">Cintura (cm)</span>
          <input class="field" id="cu-cintura" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(campos.cintura)}" placeholder="85"></label>
        <button class="btn primary" type="button" data-accion="guardar-medida">Guardar</button>
      </div>
      <div class="stats cu-stats">${peso}${cint}</div>
      ${ini}
      ${grafica({ puntos: puntosPeso(r.semanas), unidad: "kg", titulo: "Peso (promedio semanal)", hoy })}
      ${grafica({ puntos: puntosCintura(r.cintura), unidad: "cm", titulo: "Cintura", hoy })}
      ${lista ? `<h4 class="sec">Últimas medidas</h4>${lista}` : ""}
    </section>`;
}
