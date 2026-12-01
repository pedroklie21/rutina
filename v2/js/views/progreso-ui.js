// HTML de la pestaña Progreso: Yo (resumen de la semana y tarjetas por
// ejercicio), el detalle de un ejercicio (F-16) y Ajustes.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc, discoDe, etiquetaEquipo, EQUIPO_AJUSTES } from "../util.js";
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

// ---------- Cabecera y selector Yo / Grupo / Ajustes ----------

/** `conGrupo`: la opción Grupo solo aparece si la persona tiene grupo (H5.1). */
export function progresoCabeza(vista, conGrupo = false) {
  const opciones = [["yo", "Yo"], ...(conGrupo ? [["grupo", "Grupo"]] : []), ["ajustes", "Ajustes"]];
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
 */
export function yoHTML({ p, rutina, hoy, irA }) {
  if (!p.tarjetas.length) {
    return `<section class="panel">
        <h3>Todavía no hay registros</h3>
        <p>Entra a un día y anota tu primera serie. Aquí verás tu semana y el avance de cada ejercicio.</p>
        ${irA ? `<div class="btns col"><button class="btn primary grande" type="button" data-pestana="${esc(irA.id)}">Ir a ${esc(irA.txt)}</button></div>` : ""}
      </section>`;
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
            <span class="small">${esc(fechaTabla(t.ultima.fecha, hoy))} · ${esc(t.metrica)}</span>
            <span class="small trend ${t.tendencia.cls}">${esc(t.tendencia.txt)}</span>
          </span>
          ${minigrafica(t.valores)}
        </span>
      </button></li>`;
  }).join("");
  return `<div class="stats">
      <div class="stat"><b>${s.sesiones}<small>/${s.previstos}</small></b><span>sesiones esta semana</span></div>
      <div class="stat"><b>${s.series}</b><span>series anotadas esta semana</span></div>
      <div class="stat"><b>${s.mejoraron}${s.comparados ? `<small>/${s.comparados}</small>` : ""}</b><span>ejercicios mejoraron vs. la vez anterior</span></div>
    </div>
    <h3 class="sect">Días hechos esta semana</h3>
    <div class="chips">${chips}</div>
    <h3 class="sect">Por ejercicio</h3>
    <ul class="xgrid">${tarjetas}</ul>
    <p class="small"><b>1RM est.</b>: el peso que podrías levantar una sola vez, calculado con tu mejor serie. Sube si subes peso o repeticiones. Toca un ejercicio para ver todas sus sesiones.</p>`;
}

// ---------- Detalle de un ejercicio (F-16) ----------

/**
 * @param {object} op
 * @param {object} op.t        tarjeta de progresoDe()
 * @param {object} op.rutina   rutina actual
 * @param {Map} [op.rutinas]   id → rutina cargada (H8.1): el día de cada
 *   registro sale de SU rutina; si no está cargada, se muestra sin día.
 */
export function detalleHTML({ t, rutina, rutinas = new Map(), hoy, nombreFase = () => "Descarga" }) {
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
  const filas = [...t.sesiones].reverse().map((s) => `<tr>
      <td class="nw">${esc(fechaTabla(s.fecha, hoy))}</td>
      <td>${dia(s)}</td>
      <td>${esc(textoSeries(s.series, t.tipo))}${s.soloHoy ? ` <span class="tag hoy">Solo hoy</span>` : ""}${s.descarga ? ` <span class="tag desc">${esc(nombreFase(s))}</span>` : ""}</td>
    </tr>`).join("");
  return `<div class="ficha-c">
      <div class="eyebrow">Progreso</div>
      <h3 id="det-t" tabindex="-1">${esc(t.nombre)}</h3>
      ${t.e ? `<div class="alt-meta"><span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(t.e.equipo))}</span></div>` : ""}
      <p class="det-met"><b>${esc(t.metrica)}</b> · <span class="trend ${t.tendencia.cls}">${esc(t.tendencia.txt)}</span></p>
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

// ---------- Ajustes ----------

/**
 * @param {object} op
 * @param {string} op.nombreCampo   valor del campo (borrador o guardado)
 * @param {string} op.nombreGoogle  nombre de la cuenta de Google
 * @param {string} op.nombre        nombre que se muestra
 * @param {Set}    op.equipoNo      equipos no disponibles
 * @param {object} op.usuario       usuario de Firebase (foto, correo)
 * @param {boolean} op.esAdmin
 * @param {string} op.version
 * @param {string} op.avatar        HTML del avatar
 * @param {string} op.grupo         HTML de la sección Grupo (H5.1)
 * @param {boolean} op.migrado      ya trajo sus datos de la v1.2 (H6)
 * @param {string} op.programa      HTML de "Programa" y "Durante el entrenamiento" (H8)
 * @param {string} op.miRutina      HTML de "Mi rutina" (H8.1)
 */
export function ajustesHTML({ nombreCampo, nombreGoogle, nombre, equipoNo, usuario, esAdmin, version, avatar, grupo = "", migrado = false, programa = "", miRutina = "" }) {
  const casillas = EQUIPO_AJUSTES.map((q) => `<label class="eq">
      <input type="checkbox" data-equipo="${esc(q.id)}"${equipoNo.has(q.id) ? "" : " checked"}>
      <span>${esc(q.txt)}</span>
    </label>`).join("");
  return `<section class="panel ajuste">
      <h3>Tu nombre</h3>
      <p class="small">Es el nombre que se muestra en la app. Si lo dejas vacío, se usa el de tu cuenta de Google${nombreGoogle ? ` (${esc(nombreGoogle)})` : ""}.</p>
      <div class="frow">
        <input class="field" id="nombre-visible" type="text" maxlength="40" autocomplete="nickname" enterkeyhint="done"
          value="${esc(nombreCampo)}" placeholder="${esc(nombreGoogle || "Tu nombre")}" aria-label="Nombre visible">
        <button class="btn primary" type="button" data-accion="guardar-nombre">Guardar</button>
      </div>
    </section>
    ${miRutina}
    ${programa}
    ${grupo}
    <section class="panel ajuste">
      <h3>Equipo de mi gimnasio</h3>
      <p class="small">Desmarca lo que no hay en tu gimnasio: esos ejercicios se ocultan de las alternativas y en Recomendados se ven atenuados. Tu elección habitual nunca se oculta. El peso corporal siempre está disponible.</p>
      <fieldset class="equipos"><legend class="sr">Equipo disponible en tu gimnasio</legend>${casillas}</fieldset>
    </section>
    <section class="panel ajuste">
      <h3>Datos de la v1.2</h3>
      <p class="small">${migrado
        ? "Ya trajiste tus datos. Si seguiste anotando en la v1.2, puedes traer lo nuevo: no se duplica nada."
        : "Trae tus registros y elecciones de la v1.2 (de este teléfono, de la hoja del grupo o de un respaldo). La v1.2 no cambia."}</p>
      <div class="btns col"><button class="btn grande" type="button" data-accion="abrir-migracion">Traer mis datos de la v1.2</button></div>
    </section>
    <section class="panel ajuste">
      <h3>Cuenta</h3>
      <div class="cuenta">
        ${avatar}
        <span class="cuenta-nombre">${esc(nombre)}${usuario.email ? `<span class="small">${esc(usuario.email)}</span>` : ""}</span>
      </div>
      <div class="btns col">
        <button class="btn grande" type="button" data-accion="salir">Cerrar sesión</button>
        <a class="btn grande" href="../">Ir a la v1.2</a>
        ${esAdmin ? `<a class="btn grande" href="admin.html">Administración</a>` : ""}
      </div>
      <p class="small mono">Versión ${esc(version)}</p>
    </section>`;
}
