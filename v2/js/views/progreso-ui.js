// HTML de la pestaña Progreso: Yo (resumen de la semana y tarjetas por
// ejercicio) y el detalle de un ejercicio (F-16). Historial (H9) está en
// historial-ui.js y Ajustes, desde H9, es una pantalla propia (ajustes-ui.js).
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc, discoDe, etiquetaEquipo } from "../util.js";
import { textoSeries, fkg } from "../registro.js";
import { fechaTabla, unidadDe, menorEsMejor, nombreMetrica } from "../progreso.js";

const nDias = (rutina, ids) => (rutina.dias || []).map((d, i) => (ids.includes(d.id) ? `D${i + 1}` : null)).filter(Boolean);
const numero = (clase, v) => (unidadDe(clase) === "kg" ? fkg(v) : String(v));

// ---------- Gráficas ----------

/** Minigráfica de la tarjeta (como la v1.2). Vacía con menos de 2 sesiones. */
export function minigrafica(vals) {
  if (vals.length < 2) return "";
  const W = 110, H = 34, p = 4, mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn;
  const pts = vals.map((v, i) => [p + (i * (W - 2 * p)) / (vals.length - 1), rg ? H - p - ((v - mn) / rg) * (H - 2 * p) : H / 2]);
  const u = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${u[0].toFixed(1)}" cy="${u[1].toFixed(1)}" r="3" fill="var(--accent)"/></svg>`;
}

/** Gráfica grande del detalle: un punto por sesión, valores mín./máx. y fechas extremas. */
function grafica(t, hoy) {
  const vals = t.valores, ss = t.cuentan || t.sesiones; // sin las de descarga (H8)
  if (vals.length < 2) return `<p class="small">Con dos sesiones o más aparece la gráfica.</p>`;
  const W = 320, H = 150, L = 40, R = 10, T = 12, B = 24;
  const mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn;
  const x = (i) => L + (i * (W - L - R)) / (vals.length - 1);
  const y = (v) => (rg ? T + (1 - (v - mn) / rg) * (H - T - B) : (T + H - B) / 2);
  const pts = vals.map((v, i) => [x(i), y(v)]);
  const u = unidadDe(t.clase);
  const desc = `${t.metrica}. De ${numero(t.clase, vals[0])} ${u} el ${fechaTabla(ss[0].fecha, hoy)} a ${numero(t.clase, vals[vals.length - 1])} ${u} el ${fechaTabla(ss[ss.length - 1].fecha, hoy)}.`;
  const lineaY = (v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/>` +
    `<text x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(numero(t.clase, v))}</text>`;
  return `<figure class="grafica">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(desc)}">
        ${lineaY(mx)}${rg ? lineaY(mn) : ""}
        <polyline points="${pts.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
        ${pts.map((q) => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3.2" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>`).join("")}
        <text x="${L}" y="${H - 6}" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(fechaTabla(ss[0].fecha, hoy))}</text>
        <text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="10" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(fechaTabla(ss[ss.length - 1].fecha, hoy))}</text>
      </svg>
      <figcaption class="small">${esc(nombreMetrica(t.clase))} por sesión${menorEsMejor(t.clase) ? " (menos es mejor)" : ""}</figcaption>
    </figure>`;
}

// ---------- Cabecera y selector Yo / Historial / Grupo ----------

/** `conGrupo`: la opción Grupo solo aparece si la persona tiene grupo (H5.1). H11: Fuerza. */
export function progresoCabeza(vista, conGrupo = false) {
  const opciones = [["yo", "Yo"], ["fuerza", "Fuerza"], ["historial", "Historial"], ...(conGrupo ? [["grupo", "Grupo"]] : [])];
  return `<section class="dayhead prog-h">
      <h2>Progreso</h2>
      <div class="seg" role="group" aria-label="Vista de progreso">${opciones.map(([k, txt]) =>
        `<button class="segb" type="button" data-pv="${k}" aria-pressed="${vista === k}">${txt}</button>`).join("")}</div>
    </section>`;
}

// ---------- Yo ----------

/**
 * @param {object} op
 * @param {object} op.p         resultado de progresoDe()
 * @param {object} op.rutina    rutina actual
 * @param {string} op.hoy
 * @param {{id, txt}|null} op.irA  pestaña del día al que invita el mensaje sin registros
 * @param {(id: string) => string} [op.notaBase]  (H9) "incluye la barra (20 kg)" si el ejercicio suma un peso base
 * @param {object|null} [op.constancia]  (H11, F-14) de constanciaDe()
 * @param {{tuSemana?: string, resumen?: string, insignias?: string}} [op.extra]  (H16) HTML de la
 *   tarjeta "Tu semana" (arriba de todo), el Resumen (debajo de Constancia) y las Insignias (al final)
 */
export function yoHTML({ p, rutina, hoy, irA, notaBase = () => "", constancia = null, extra = {} }) {
  // H11.1: la constancia va arriba de todo y siempre a la vista (también con racha 0 o sin registros).
  // H16: "Tu semana" va encima, y el Resumen justo debajo de la constancia.
  const cst = (extra.tuSemana || "") + (constancia ? rachaHTML(constancia, hoy) : "") + (extra.resumen || "");
  const ins = extra.insignias || "";
  if (!p.tarjetas.length) {
    return cst + `<section class="panel">
        <h3>Todavía no hay registros</h3>
        <p>Entra a un día y anota tu primera serie. Aquí verás tu semana y el avance de cada ejercicio.</p>
        ${irA ? `<div class="btns col"><button class="btn primary grande" type="button" data-pestana="${esc(irA.id)}">Ir a ${esc(irA.txt)}</button></div>` : ""}
      </section>` + ins;
  }
  const s = p.semana;
  const chips = (rutina.dias || []).map((d, i) => {
    const on = s.dias.has(d.id);
    return `<span class="chip${on ? " on" : ""}">${on ? '<span class="sr">Hecho: </span>' : ""}D${i + 1} ${esc(d.corto || d.nombre)}</span>`;
  }).join("");
  const tarjetas = p.tarjetas.map((t) => {
    const k = discoDe(t.e?.equipo);
    const dias = nDias(rutina, t.dias);
    const n = t.sesiones.length;
    return `<li><button class="xcard" type="button" data-detalle="${esc(t.id)}" aria-haspopup="dialog">
        <span class="xtop"><i class="plate k-${k}"></i><span>
          <span class="xname">${esc(t.nombre)}</span>
          <span class="xsub">${dias.length ? `${dias.join(", ")} · ` : ""}${n} ${n === 1 ? "sesión" : "sesiones"}</span>
        </span></span>
        <span class="xrow">
          <span class="xdat">
            <span class="xlast">${esc(textoSeries(t.ultima.series, t.tipo))}</span>
            ${notaBase(t.id) ? `<span class="small">${esc(notaBase(t.id))}</span>` : ""}
            <span class="small">${esc(fechaTabla(t.ultima.fecha, hoy))} · ${esc(t.metrica)}</span>
            <span class="small trend ${t.tendencia.cls}">${esc(t.tendencia.txt)}</span>
          </span>
          ${minigrafica(t.valores)}
        </span>
      </button></li>`;
  }).join("");
  return `${cst}<div class="stats">
      <div class="stat"><b>${s.sesiones}<small>/${s.previstos}</small></b><span>sesiones esta semana</span></div>
      <div class="stat"><b>${s.series}</b><span>series anotadas esta semana</span></div>
      <div class="stat"><b>${s.mejoraron}${s.comparados ? `<small>/${s.comparados}</small>` : ""}</b><span>ejercicios mejoraron vs. la vez anterior</span></div>
    </div>
    <h3 class="sect">Días hechos esta semana</h3>
    <div class="chips">${chips}</div>
    <h3 class="sect">Por ejercicio</h3>
    <ul class="xgrid">${tarjetas}</ul>
    <p class="small"><b>1RM est.</b>: el peso que podrías levantar una sola vez, calculado con tu mejor serie. Sube si subes peso o repeticiones. Toca un ejercicio para ver todas sus sesiones.</p>${ins}`;
}

// ---------- Constancia (H11, F-14) ----------

const ESTADO_SEM = { cumplida: "cumplida", no: "no cumplida", encurso: "en curso" };

/** Las últimas semanas como puntos (cumplida / no cumplida / en curso). */
export function puntosSemanas(c, hoy) {
  return `<ol class="racha-pts">${c.semanas.map((s) =>
    `<li class="rp rp-${s.estado}" title="${esc(`${fechaTabla(s.ini, hoy)}: ${ESTADO_SEM[s.estado]}`)}"><span class="sr">Semana del ${esc(fechaTabla(s.ini, hoy))}: ${ESTADO_SEM[s.estado]} (${s.dias} de ${c.previstos} días). </span></li>`).join("")}</ol>`;
}

const semanasTxt = (n) => `${n} ${n === 1 ? "semana" : "semanas"}`;

function rachaHTML(c, hoy) {
  const esta = c.semanas[c.semanas.length - 1]?.dias || 0;
  return `<section class="panel racha" aria-labelledby="racha-t">
      <h3 id="racha-t">Constancia</h3>
      <p><b>Racha: ${esc(semanasTxt(c.racha ?? 0))}</b> · esta semana llevas ${esc(String(esta))} de ${esc(String(c.previstos))} días</p>
      <p class="small">Cumples una semana cuando entrenas los días que pide tu rutina (lunes a domingo). La semana en curso no corta la racha.</p>
      ${puntosSemanas(c, hoy)}
      <p class="small racha-ley"><span class="rp rp-cumplida" aria-hidden="true"></span> cumplida <span class="rp rp-no" aria-hidden="true"></span> no cumplida <span class="rp rp-encurso" aria-hidden="true"></span> en curso · últimas 8 semanas</p>
    </section>`;
}

// ---------- Detalle de un ejercicio (F-16) ----------

/**
 * @param {object} op
 * @param {object} op.t        tarjeta de progresoDe()
 * @param {object} op.rutina   rutina actual
 * @param {Map} [op.rutinas]   id → rutina cargada (H8.1): el día de cada
 *   registro sale de SU rutina; si no está cargada, se muestra sin día.
 * @param {string} [op.notaBase]  (H9) aclaración del peso de la barra o la máquina
 *   (las series de la tabla son los discos; el 1RM y la gráfica usan el total)
 * @param {object|null} [op.equivalente] (H10) kg equivalentes en el ancla de la familia:
 *   {kg, unidad, nombreAncla, confianza ("Alta"/"Media"/"Baja"), aclaracion}. null = no se muestra.
 * @param {boolean} [op.equivAbierto] (H10) la explicación "¿Qué es esto?" está abierta
 */
export function detalleHTML({ t, rutina, rutinas = new Map(), hoy, nombreFase = () => "Descarga", notaBase = "", equivalente = null, equivAbierto = false, dudosos = new Set() }) {
  const k = discoDe(t.e?.equipo);
  const dia = (s) => {
    for (const r of s.registros) {
      if (!r.diaId) continue;
      const rr = !r.rutinaId || r.rutinaId === rutina.id ? rutina : rutinas.get(r.rutinaId);
      const i = rr ? (rr.dias || []).findIndex((d) => d.id === r.diaId) : -1;
      if (i < 0) continue;
      const txt = esc(`D${i + 1} ${rr.dias[i].corto || rr.dias[i].nombre}`);
      return rr === rutina ? txt : `${txt}<span class="small det-rut">${esc(rr.nombre || rr.id)}</span>`;
    }
    return "—";
  };
  // H11.1: "Cambiar ejercicio" por registro (por si quedó mal asignado) y la marca de los que parecen un error.
  const cambiar = (s) => (s.registros || []).filter((r) => r?.id).map((r) =>
    `${dudosos.has(r.id) ? ` <span class="tag dud">Parece un error</span>` : ""}<button class="enlace det-cambiar" type="button" data-accion="cambiar-ej" data-id="${esc(r.id)}"
      aria-label="Cambiar el ejercicio del registro del ${esc(fechaTabla(s.fecha, hoy))}">Cambiar ejercicio</button>`).join("");
  const filas = [...t.sesiones].reverse().map((s) => `<tr>
      <td class="nw">${esc(fechaTabla(s.fecha, hoy))}</td>
      <td>${dia(s)}</td>
      <td>${esc(textoSeries(s.series, t.tipo))}${s.soloHoy ? ` <span class="tag hoy">Solo hoy</span>` : ""}${s.descarga ? ` <span class="tag desc">${esc(nombreFase(s))}</span>` : ""}${cambiar(s)}</td>
    </tr>`).join("");
  return `<div class="ficha-c">
      <div class="eyebrow">Progreso</div>
      <h3 id="det-t" tabindex="-1">${esc(t.nombre)}</h3>
      ${t.e ? `<div class="alt-meta"><span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(t.e.equipo))}</span></div>` : ""}
      <p class="det-met"><b>${esc(t.metrica)}</b> · <span class="trend ${t.tendencia.cls}">${esc(t.tendencia.txt)}</span></p>
      ${notaBase ? `<p class="small">${esc(notaBase)}</p>` : ""}
      ${equivalente ? equivalenteHTML(equivalente, equivAbierto) : ""}
      ${grafica(t, hoy)}
      ${t.sesiones.some((s) => s.descarga) ? `<p class="small">Las sesiones de descarga se marcan en la tabla y no cuentan para la tendencia ni la gráfica.</p>` : ""}
      <table class="det-tabla">
        <caption class="sr">Todas las sesiones de ${esc(t.nombre)}</caption>
        <thead><tr><th scope="col">Fecha</th><th scope="col">Día</th><th scope="col">Series</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>
      <div class="ficha-b"><button class="btn quiet" type="button" data-cerrar>Cerrar</button></div>
    </div>`;
}

/**
 * Línea pequeña de kg equivalentes (H10): "≈ 61 kg en press de banca con barra
 * (1RM estimado) · Confianza media" y "¿Qué es esto?" (explicación corta).
 */
function equivalenteHTML(q, abierto) {
  const kg = String(Math.round(q.kg)).replace(".", ",");
  return `<p class="small det-eq">≈ ${esc(kg)} ${esc(q.unidad)} en ${esc(q.nombreAncla)} (1RM estimado) · Confianza ${esc(String(q.confianza).toLocaleLowerCase("es"))}${q.aclaracion ? ` · ${esc(q.aclaracion)}` : ""}
      <button class="enlace" type="button" data-accion="que-es-equiv" aria-expanded="${abierto}" aria-controls="det-eq-txt">¿Qué es esto?</button></p>
    <p class="small det-eq-txt" id="det-eq-txt"${abierto ? "" : " hidden"}>Es una estimación: el peso máximo para 1 repetición que te correspondería en ${esc(q.nombreAncla)}, calculado desde tu última sesión de este ejercicio. Sirve para comparar ejercicios parecidos; no es un dato exacto ni una meta.</p>`;
}
