// HTML del grupo (H5.1): la vista Progreso → Grupo y la sección "Grupo" de Ajustes.
// Funciones puras: reciben los datos y devuelven texto HTML.
// Solo se muestran entrenamientos y, si la persona lo comparte (H9), el CAMBIO
// de su peso y cintura: nunca el peso ni la cintura exactos ni otros datos personales.
import { esc } from "../util.js";
import { fechaTabla } from "../progreso.js";
import { puntosSemanas } from "./progreso-ui.js";

export function iniciales(nombre) {
  return (nombre || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

/** Foto de la persona o sus iniciales. Si la foto no carga, la vista pone las iniciales (data-ini). */
export function avatarDe(nombre, foto) {
  const ini = iniciales(nombre);
  return foto
    ? `<img class="avatar mini-av" src="${esc(foto)}" alt="" referrerpolicy="no-referrer" width="32" height="32" data-ini="${esc(ini)}">`
    : `<span class="avatar mini-av ini" aria-hidden="true">${esc(ini)}</span>`;
}

const tu = (m) => (m.esYo ? ` <span class="tag tu">tú</span>` : "");

/** "24–30 nov" o "29 dic – 4 ene". */
function rangoSemana(ini, fin, hoy) {
  const a = fechaTabla(ini, hoy), b = fechaTabla(fin, hoy);
  const pa = a.split(" "), pb = b.split(" ");
  return pa.length === 2 && pb.length === 2 && pa[1] === pb[1] ? `${pa[0]}–${b}` : `${a} – ${b}`;
}

// ---------- Progreso → Grupo ----------

/**
 * @param {object} op
 * @param {{nombre}} op.grupo
 * @param {Array} op.miembros          de miembrosDe()
 * @param {Map} op.resumenes           uid → resumenMiembro()
 * @param {boolean} op.cargando        aún no llegaron los datos del grupo
 * @param {(uid: string) => object|null} op.rutinaDe  rutina de cada miembro (H8.1:
 *   sus días previstos y sus chips salen de SU rutina; null = no está en el teléfono)
 * @param {string} op.hoy
 * @param {{ini, fin}} op.semana
 * @param {Array<{id, nombre}>} op.opciones   ejercicios para comparar
 * @param {string|null} op.compararId
 * @param {object|null} op.comparacion        de compararEjercicio()
 * @param {Map} [op.cuerpo]   uid → cambio corporal (H9: solo si la persona lo comparte; nunca el peso exacto)
 * @param {{porUid: Map, racha: number|null}|null} [op.constancia]  (H11, F-14) uid → constanciaDe() (null = sin
 *   su rutina) y la racha del grupo
 * @param {Map} [op.insignias]  (H16, F-44) uid → {n, ultima} de resumenInsignias() (sin su rutina, no está)
 */
export function grupoHTML({ grupo, miembros, resumenes, cargando, rutinaDe, hoy, semana, opciones, compararId, comparacion, cuerpo = new Map(), constancia = null, insignias = new Map() }) {
  const tarjetas = miembros.map((m) => {
    const s = resumenes.get(m.uid);
    const dias = rutinaDe(m.uid)?.dias || [];
    const chips = dias.map((d, i) => {
      const on = !!s?.dias.has(d.id);
      return `<span class="chip${on ? " on" : ""}">${on ? '<span class="sr">Hecho: </span>' : ""}D${i + 1} ${esc(d.corto || d.nombre)}</span>`;
    }).join("");
    const datos = s
      ? `<div class="gdat">
          <span><b>${s.sesiones}${s.previstos ? `<small>/${s.previstos}</small>` : ""}</b> sesiones</span>
          <span><b>${s.series}</b> series</span>
          <span><b>${s.mejoraron}${s.comparados ? `<small>/${s.comparados}</small>` : ""}</b> mejoraron</span>
        </div>
        ${chips ? `<div class="chips">${chips}</div>` : ""}`
      : `<p class="small">${cargando ? "Cargando…" : "Sin datos todavía."}</p>`;
    const cu = cuerpo.get(m.uid);
    const ins = insignias.get(m.uid);
    return `<li class="gcard${m.esYo ? " yo" : ""}">
        <div class="ghead">${avatarDe(m.nombre, m.foto)}<span class="mname">${esc(m.nombre)}${tu(m)}</span></div>
        ${datos}
        ${ins && !cargando ? `<p class="small gins"><span aria-label="Insignias">🏅</span> ${ins.n}${ins.ultima ? ` · Última: ${esc(ins.ultima.nombre)} (${esc(fechaTabla(ins.ultima.fecha, hoy))})` : ""}</p>` : ""}
        ${cu ? `<p class="small gcuerpo"><span class="lbl">Cuerpo:</span> ${esc(cu)}</p>` : ""}
      </li>`;
  }).join("");

  const solo = miembros.length < 2
    ? `<section class="panel">
        <p class="small">Por ahora estás solo en el grupo. Comparte el link de invitación para que se unan tus compañeros de entrenamiento.</p>
        <div class="btns"><button class="btn" type="button" data-accion="abrir-ajustes">Ir a Ajustes</button></div>
      </section>`
    : "";

  return `<section class="grupo-h">
      <h3 class="gnombre">${esc(grupo.nombre || "Tu grupo")}</h3>
      <p class="small">Esta semana (${esc(rangoSemana(semana.ini, semana.fin, hoy))}). Cada uno se compara consigo mismo.</p>
    </section>
    ${solo}
    <ul class="ggrid">${tarjetas}</ul>
    ${constancia && !cargando ? constanciaGrupoHTML({ miembros, constancia, hoy }) : ""}
    <h3 class="sect">Comparar un ejercicio</h3>
    ${compararHTML({ opciones, compararId, comparacion, hoy })}`;
}

// ---------- Constancia del grupo (H11, F-14) ----------
// Solo días entrenados frente a los previstos de la rutina de cada uno: sin pesos ni rankings.

function constanciaGrupoHTML({ miembros, constancia, hoy }) {
  const sem = (n) => `${n} ${n === 1 ? "semana" : "semanas"}`;
  const filas = miembros.map((m) => {
    const c = constancia.porUid.get(m.uid);
    return `<li class="cst-fila${m.esYo ? " yo" : ""}">
        <span class="cst-cab">${avatarDe(m.nombre, m.foto)}<span class="mname">${esc(m.nombre)}${tu(m)}</span>
          <span class="small cst-racha">${c ? `Racha: ${esc(sem(c.racha))}` : "—"}</span></span>
        ${c ? puntosSemanas(c, hoy) : `<span class="small">Sin su rutina en este teléfono.</span>`}
      </li>`;
  }).join("");
  const r = constancia.racha;
  return `<h3 class="sect">Constancia</h3>
    <p class="small">Una semana se cumple al entrenar los días previstos en la rutina de cada uno. Últimas 8 semanas.</p>
    <p class="cst-grupo"><b>Racha del grupo: ${r == null ? "—" : `${esc(sem(r))} en que todos cumplieron`}</b></p>
    <ul class="cst-lista">${filas}</ul>`;
}

function compararHTML({ opciones, compararId, comparacion, hoy }) {
  if (!opciones.length) return `<p class="small">Cuando alguien del grupo anote series, aquí podrán comparar cada ejercicio.</p>`;
  const sel = `<label class="sr" for="comparar">Ejercicio para comparar</label>
    <select class="field" id="comparar">
      <option value=""${compararId ? "" : " selected"}>Elige un ejercicio…</option>
      ${opciones.map((o) => `<option value="${esc(o.id)}"${o.id === compararId ? " selected" : ""}>${esc(o.nombre)}</option>`).join("")}
    </select>`;
  if (!comparacion) return sel;
  const c = comparacion;
  const orden = !c.porTurnos
    ? "Ordenados por nombre."
    : c.tipo === "asistido"
      ? "Orden de turnos: de menos a más kg de ayuda en su última sesión, así se cambia el peso de a poco."
      : "Orden de turnos: de menos a más kg en su última sesión, así se va subiendo el peso sin descargar.";
  const filas = c.filas.map((f) => `<li class="cfila${f.miembro.esYo ? " yo" : ""}">
      ${avatarDe(f.miembro.nombre, f.miembro.foto)}
      <span class="cdat">
        <span class="mname">${esc(f.miembro.nombre)}${tu(f.miembro)}</span>
        <span class="xlast">${esc(f.series)}</span>
        <span class="small">${esc(fechaTabla(f.fecha, hoy))} · ${esc(f.metrica)}</span>
        <span class="small trend ${f.tendencia.cls}">${esc(f.tendencia.txt)}</span>
      </span>
    </li>`).join("");
  const sin = c.sinDatos.map((m) => `<li class="cfila sin">
      ${avatarDe(m.nombre, m.foto)}
      <span class="cdat"><span class="mname">${esc(m.nombre)}${tu(m)}</span><span class="small">Todavía no lo registró</span></span>
    </li>`).join("");
  return `${sel}
    <p class="small">${esc(orden)}</p>
    <ol class="cmp${c.porTurnos ? " turnos" : ""}">${filas}${sin}</ol>`;
}

// ---------- Ajustes → Grupo ----------

/**
 * @param {object} op
 * @param {object|null|undefined} op.grupo  undefined = cargando
 * @param {boolean} op.sinSenal
 * @param {Array} op.miembros
 * @param {string} op.campoNuevo    borrador del nombre del grupo nuevo
 * @param {string} op.campoNombre   borrador del nombre del grupo actual
 * @param {string|null} op.link     link a la vista para copiarlo a mano (si no hay share ni portapapeles)
 */
/**
 * @param {string} [op.extra]  HTML al final de la sección (H9: "Compartir mi progreso corporal")
 */
export function grupoAjustesHTML({ grupo, sinSenal, miembros, campoNuevo, campoNombre, link, extra = "" }) {
  if (grupo === undefined) {
    return `<section class="panel ajuste">
        <h3>Grupo</h3>
        <p class="small">${sinSenal ? "Sin señal: no se pudo leer tu grupo. Se verá al volver la conexión." : "Cargando tu grupo…"}</p>
        ${extra}
      </section>`;
  }
  if (!grupo) {
    return `<section class="panel ajuste">
        <h3>Grupo</h3>
        <p class="small">En un grupo cada uno ve las sesiones y el avance de los demás en Progreso → Grupo. Se ven solo los entrenamientos.</p>
        <div class="frow">
          <input class="field" id="grupo-nuevo" type="text" maxlength="40" autocomplete="off" enterkeyhint="done"
            value="${esc(campoNuevo)}" placeholder="Nombre del grupo" aria-label="Nombre del grupo nuevo">
          <button class="btn primary" type="button" data-accion="crear-grupo">Crear grupo</button>
        </div>
        <p class="small">¿Te invitaron? Abre el link de invitación que te mandaron y podrás unirte.</p>
        ${extra}
      </section>`;
  }
  const lista = miembros.map((m) => `<li>${avatarDe(m.nombre, m.foto)}<span class="mname">${esc(m.nombre)}${tu(m)}</span></li>`).join("");
  return `<section class="panel ajuste">
      <h3>Grupo</h3>
      <p class="small">Cualquier miembro puede cambiar el nombre del grupo.</p>
      <div class="frow">
        <input class="field" id="grupo-nombre" type="text" maxlength="40" autocomplete="off" enterkeyhint="done"
          value="${esc(campoNombre)}" placeholder="Nombre del grupo" aria-label="Nombre del grupo">
        <button class="btn primary" type="button" data-accion="guardar-grupo">Guardar</button>
      </div>
      <h4 class="sect">Miembros (${miembros.length})</h4>
      <ul class="miembros">${lista}</ul>
      <div class="btns col">
        <button class="btn primary grande" type="button" data-accion="compartir-grupo">Compartir link de invitación</button>
        ${link ? `<input class="field" id="link-grupo" type="text" readonly value="${esc(link)}" aria-label="Link de invitación">
          <p class="small">Copia este link y mándaselo a quien quieras invitar.</p>` : ""}
        <button class="btn grande peligro" type="button" data-accion="salir-grupo">Salir del grupo</button>
      </div>
      ${extra}
    </section>`;
}
