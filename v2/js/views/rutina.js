// Vista de la rutina: pestañas por día, cabecera del día, barra de sesión y
// una tarjeta por bloque con su registro de series. Todo el contenido sale de
// Firestore: aquí no hay texto de la rutina escrito a mano.
import {
  guardarPerfil, cargarContenido, escucharElecciones, guardarEleccion, guardarSoloHoy,
  escucharRegistros, guardarRegistro, borrarRegistro
} from "../db.js";
import { mapaCorporal } from "../mapa.js";
import { aviso, ocultar } from "../aviso.js";
import {
  esc, formatoSeries, discoDe, etiquetaEquipo, yt, img, ICON_PLAY, ICON_IMG, hoyStr, almacen
} from "../util.js";
import { tipoDe, leerNumero, limpiarSeries, seriesValidas, serieCompleta, idRegistro, vezPasada } from "../registro.js";
import { registroHTML, sesionHTML, estadoSync } from "./registro-ui.js";

const CLAVE_PESTANA = "gymbrosio-pestana";
const ESPERA_GUARDADO = 700; // ms sin teclear antes de guardar

const ICON_FLECHA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Marcador neutro si no hay mapa muscular ni miniatura.
const ICON_MINI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8v8M17.5 8v8M4 10v4M20 10v4M6.5 12h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

const NIVEL = { principiante: "Principiante", intermedio: "Intermedio", avanzado: "Avanzado" };
const ORDEN_NIVEL = { principiante: 0, intermedio: 1, avanzado: 2 };

function iniciales(nombre) {
  return (nombre || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

/** Día que toca hoy según rutina.semanaTipo (índice 0 = lunes). null = descanso. */
function diaDeHoy(rutina, fecha = new Date()) {
  const id = (rutina.semanaTipo || [])[(fecha.getDay() + 6) % 7];
  return rutina.dias.some((d) => d.id === id) ? id : null;
}

/** Pestaña al abrir: la elegida hoy (si hay), si no la de hoy, si no la primera. */
function diaInicial(rutina) {
  const g = almacen.leer(CLAVE_PESTANA);
  if (g && g.rutinaId === rutina.id && g.fecha === hoyStr() && rutina.dias.some((d) => d.id === g.diaId)) return g.diaId;
  return diaDeHoy(rutina) || rutina.dias[0].id;
}

/** Firma del contenido de un registro (para saber si cambió algo visible). */
const firma = (r) => JSON.stringify([r.ejercicioId, r.soloHoy, r.series]);

/**
 * Monta la vista en `vista`. Devuelve una función para desmontarla
 * (guarda lo pendiente, corta las escuchas y los eventos).
 */
export function montarRutina({ vista, usuario, esAdmin, alCerrarSesion }) {
  const control = new AbortController();
  const senal = { signal: control.signal };
  let activo = true;
  let pararElecciones = null, pararRegistros = null;
  let contenido = null;      // { rutinaId, rutina, ejercicios, musculos }
  let bloques = new Map();   // bloqueId → { b, diaId }
  let grupoId = null;
  let elecciones = {};       // elección habitual: bloqueId → ejercicioId
  let soloHoy = null;        // { fecha, mapa: bloqueId → ejercicioId }
  let registros = new Map(); // id → registro (todos los de la persona)
  let firmas = new Map();    // id → firma
  let syncPendiente = false; // Firestore tiene escrituras sin subir
  const borradores = new Map(); // id → { datos, timer }: lo tecleado aún sin guardar
  let fechaElegida = null;   // null = hoy (cambia sola a medianoche)
  let diaId = null;
  const abiertas = new Set(); // bloques con la tarjeta abierta
  const consejosAbiertos = new Set(); // bloques con el consejo completo a la vista
  const verMas = new Set();   // bloques con "Ver más" desplegado
  let preguntando = null;     // { bloqueId, ejId }: "¿Siempre o solo hoy?"

  const nombre = usuario.displayName || usuario.email || "Sin nombre";
  const fecha = () => fechaElegida || hoyStr();

  // ---------- Piezas comunes ----------
  function cuentaHTML() {
    const foto = usuario.photoURL
      ? `<img class="avatar mini-av" src="${esc(usuario.photoURL)}" alt="" referrerpolicy="no-referrer" width="32" height="32">`
      : `<span class="avatar mini-av ini" aria-hidden="true">${esc(iniciales(nombre))}</span>`;
    return `<section class="cuenta" aria-label="Tu cuenta">
        ${foto}
        <span class="cuenta-nombre">${esc(nombre)}</span>
        <span class="cuenta-btns">
          ${esAdmin ? `<a class="btn quiet" href="admin.html">Administración</a>` : ""}
          <button class="btn quiet" type="button" data-accion="salir">Cerrar sesión</button>
        </span>
      </section>`;
  }

  function pintar(html) {
    vista.innerHTML = html + cuentaHTML();
    vista.removeAttribute("aria-busy");
    const av = vista.querySelector("img.avatar");
    if (av) av.onerror = () => av.replaceWith(Object.assign(document.createElement("span"), {
      className: "avatar mini-av ini", textContent: iniciales(nombre)
    }));
  }

  function pintarMensaje(titulo, texto, { reintentar = false, admin = false } = {}) {
    pintar(`<section class="panel">
        <h3>${esc(titulo)}</h3>
        <p class="small">${esc(texto)}</p>
        ${reintentar || (admin && esAdmin) ? `<div class="btns col">
          ${reintentar ? `<button class="btn primary grande" type="button" data-accion="reintentar">Reintentar</button>` : ""}
          ${admin && esAdmin ? `<a class="btn grande" href="admin.html">Ir a Administración</a>` : ""}
        </div>` : ""}
      </section>`);
  }

  function pintarError(e) {
    const codigo = e?.code || "";
    if (codigo === "permission-denied") {
      pintarMensaje("Sin permiso para leer los datos",
        "Firestore no dejó leer la rutina. Revisa que las reglas de firestore.rules estén publicadas en la consola de Firebase.",
        { reintentar: true, admin: true });
    } else if (codigo === "unavailable" || !navigator.onLine) {
      pintarMensaje("Sin señal y sin datos en este teléfono",
        "Conéctate una vez para descargar la rutina. Después funciona sin señal.", { reintentar: true });
    } else {
      console.error(e);
      pintarMensaje("No se pudo cargar la rutina", "Inténtalo otra vez." + (codigo ? ` (${codigo})` : ""), { reintentar: true });
    }
  }

  // ---------- Bloques y ejercicios ----------
  /** Ejercicio de la librería si existe y está activo. */
  const ejercicio = (id) => {
    const e = id ? contenido.ejercicios.get(id) : null;
    return e && e.activo !== false ? e : null;
  };

  /** Opciones del bloque que existen en la librería. */
  const opcionesDe = (b) => (b.opciones || []).map(ejercicio).filter(Boolean);

  /** Elección habitual: la guardada (cualquier ejercicio de la librería) o la primera opción. */
  const habitualDe = (b) => ejercicio(elecciones[b.id]) || opcionesDe(b)[0] || null;

  /** "Solo hoy" guardado para la fecha de la sesión (id o null). */
  const soloHoyId = (bloqueId) => (soloHoy?.fecha === fecha() ? soloHoy.mapa?.[bloqueId] ?? null : null);

  const idDe = (b) => idRegistro(usuario.uid, fecha(), b.id);

  /** Registro de esta sesión para el bloque: lo tecleado sin guardar o lo guardado. */
  const registroDe = (b) => borradores.get(idDe(b))?.datos || registros.get(idDe(b)) || null;

  /**
   * Ejercicio que se hace en la sesión: el del registro (si ya hay), si no el
   * "solo hoy", si no la elección habitual.
   */
  function usadoDe(b) {
    const r = registroDe(b);
    return (r && contenido.ejercicios.get(r.ejercicioId)) || ejercicio(soloHoyId(b.id)) || habitualDe(b);
  }

  /** Ejercicios de la librería con el mismo patrón y músculo que alguna opción del bloque. */
  function alternativasDe(b, mostrados) {
    const claves = new Set(opcionesDe(b).map((o) => `${o.patron}|${o.musculoPrincipal}`));
    const lista = [];
    for (const e of contenido.ejercicios.values()) {
      if (e.activo === false || mostrados.has(e.id) || !claves.has(`${e.patron}|${e.musculoPrincipal}`)) continue;
      lista.push(e);
    }
    return lista.sort((a, c) => (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[c.nivel] ?? 9) || a.nombre.localeCompare(c.nombre, "es"));
  }

  // Si falta config/musculos, se muestra el id legible ("hombro_frontal" → "Hombro frontal").
  const nombreMusculo = (id) => contenido.musculos.get(id)?.nombre ||
    String(id || "").replace(/_/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es"));

  /** Mapa muscular del ejercicio (o null si no hay datos de músculos). */
  function mapaDe(e) {
    return contenido.musculos.size ? mapaCorporal(e.musculoPrincipal, e.musculosSecundarios, contenido.musculos) : null;
  }

  /**
   * Imagen de la tarjeta cerrada. Hoy, el mapa muscular. Cuando el ejercicio
   * tenga miniatura (media.miniatura), va la miniatura y el mapa pasa a la
   * parte abierta (ver detallesHTML).
   */
  function visualHTML(e) {
    const src = e?.media?.miniatura;
    if (src) return `<div class="slot-vis mini"><img src="${esc(src)}" alt="" loading="lazy"></div>`;
    const mapa = e ? mapaDe(e) : null;
    return mapa
      ? `<div class="slot-vis">${mapa}</div>`
      : `<div class="slot-vis mini vacia" aria-hidden="true">${ICON_MINI}</div>`;
  }

  /** Solo cuando hay miniatura: el mapa se muestra al abrir la tarjeta. */
  function detallesHTML(e) {
    const mapa = e?.media?.miniatura ? mapaDe(e) : null;
    return mapa ? `<div class="det-map">${mapa}</div>` : "";
  }

  /** "Pecho · + tríceps, hombro frontal" */
  function musculosTexto(e) {
    const sec = (e.musculosSecundarios || []).map((id) => nombreMusculo(id).toLocaleLowerCase("es"));
    return nombreMusculo(e.musculoPrincipal) + (sec.length ? ` · + ${sec.join(", ")}` : "");
  }

  const etiquetaHoy = () => (fecha() === hoyStr() ? "Solo hoy" : "Solo esta sesión");

  /** Fila de opción: el círculo (elección habitual) y la acción "Solo hoy". */
  function opcionHTML(b, o, hab, usado) {
    const ko = discoDe(o.equipo), marcada = o.id === hab.id;
    const hoyActivo = o.id === usado.id && usado.id !== hab.id;
    return `<li class="opt-fila">
        <button class="opt" type="button" role="radio" aria-checked="${marcada}" tabindex="${marcada ? 0 : -1}"
          data-usar="${esc(b.id)}" data-ej="${esc(o.id)}">
          <span class="radio k-${ko}">${ICON_CHECK}</span>
          <span class="body">
            <span class="name">${esc(o.nombre)}</span>
            <span class="type k-${ko}">${esc(etiquetaEquipo(o.equipo))}</span>
          </span>
        </button>
        ${marcada ? "" : `<button class="hoy-btn${hoyActivo ? " on" : ""}" type="button" data-solohoy="${esc(b.id)}" data-ej="${esc(o.id)}"
          aria-pressed="${hoyActivo}" aria-label="${esc(etiquetaHoy())}: ${esc(o.nombre)}">${esc(etiquetaHoy())}</button>`}
      </li>`;
  }

  /** Fila de "Ver más": al tocarla pregunta "¿Siempre o solo hoy?". */
  function alternativaHTML(b, a) {
    const ka = discoDe(a.equipo);
    const etiquetas = [NIVEL[a.nivel], a.lateralidad === "unilateral" ? "Unilateral" : null].filter(Boolean)
      .map((t) => `<span class="tag">${esc(t)}</span>`).join("");
    const cuerpo = `<i class="plate k-${ka}"></i>
        <span class="body">
          <span class="name">${esc(a.nombre)}</span>
          <span class="alt-meta"><span class="type k-${ka}">${esc(etiquetaEquipo(a.equipo))}</span>${etiquetas}</span>
        </span>`;
    if (preguntando?.bloqueId === b.id && preguntando.ejId === a.id) {
      return `<li class="alt preg">
          <div class="alt-row">${cuerpo}</div>
          <div class="preg-q" role="group" aria-label="¿Siempre o ${esc(etiquetaHoy().toLowerCase())}?">
            <span class="preg-t">¿Siempre o ${esc(etiquetaHoy().toLowerCase())}?</span>
            <span class="preg-b">
              <button class="btn" type="button" data-siempre="${esc(b.id)}" data-ej="${esc(a.id)}">Siempre</button>
              <button class="btn" type="button" data-solohoy="${esc(b.id)}" data-ej="${esc(a.id)}">${esc(etiquetaHoy())}</button>
              <button class="btn quiet" type="button" data-cancelar="${esc(b.id)}">Cancelar</button>
            </span>
          </div>
        </li>`;
    }
    return `<li class="alt"><button class="alt-row" type="button" data-alt="${esc(b.id)}" data-ej="${esc(a.id)}">${cuerpo}</button></li>`;
  }

  function tarjetaHTML(b, i) {
    const hab = habitualDe(b);
    const e = hab ? usadoDe(b) : null;
    const idc = `tc-${esc(b.id)}`;

    // Lista: opciones del bloque + la habitual o la de hoy si vienen de la librería.
    const lista = opcionesDe(b);
    for (const x of [hab, e]) if (x && !lista.some((o) => o.id === x.id)) lista.push(x);
    const mostrados = new Set(lista.map((o) => o.id));
    const alternativas = e ? alternativasDe(b, mostrados) : [];
    const cambiable = !!e && (lista.length > 1 || alternativas.length > 0);
    const abierta = cambiable && abiertas.has(b.id);
    const k = e ? discoDe(e.equipo) : "a";

    const titulo = `
        <span class="num">${i + 1} · ${esc(b.nombre)}</span>
        <span class="ex-nombre">${e ? esc(e.nombre) : "Sin ejercicio disponible"}</span>
        ${e ? `<span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(e.equipo))}</span>` : ""}`;
    const cabeza = cambiable
      ? `<button class="slot-abrir" type="button" data-abrir="${esc(b.id)}" aria-expanded="${abierta}" aria-controls="${idc}">
          <span class="slot-tit">${titulo}</span>
          <span class="flecha" aria-hidden="true">${ICON_FLECHA}</span>
        </button>`
      : `<div class="slot-abrir fijo"><span class="slot-tit">${titulo}</span></div>`;

    const marcaHoy = e && hab && e.id !== hab.id
      ? `<p class="solohoy"><span>${esc(etiquetaHoy())}: <b>${esc(e.nombre)}</b></span>
          <button class="enlace" type="button" data-volver="${esc(b.id)}">Volver a ${esc(hab.nombre)}</button></p>`
      : "";

    const consejoAbierto = consejosAbiertos.has(b.id);
    const info = e ? `
        ${e.consejo ? `<button class="tip${consejoAbierto ? " abierto" : ""}" type="button" data-consejo="${esc(b.id)}" aria-expanded="${consejoAbierto}">${esc(e.consejo)}</button>` : ""}
        <p class="musc">${esc(musculosTexto(e))}</p>
        <div class="links">
          <a href="${yt(e.nombre)}" target="_blank" rel="noopener">${ICON_PLAY}Video</a>
          <a href="${img(e.nombre)}" target="_blank" rel="noopener">${ICON_IMG}Imágenes</a>
        </div>`
      : `<p class="small">Las opciones de este bloque no están en la librería. Hay que volver a cargar los datos en Administración.</p>`;

    const arriba = `
      <div class="slot-h">
        ${visualHTML(e)}
        <div class="slot-txt">
          ${cabeza}
          ${marcaHoy}
          <span class="meta">
            <span><span class="lbl">Series</span> <b>${esc(formatoSeries(b))}</b></span>
            ${b.descanso ? `<span><span class="lbl">Descanso</span> <b>${esc(b.descanso)}</b></span>` : ""}
          </span>
          ${b.nota ? `<span class="note">${esc(b.nota)}</span>` : ""}
          ${info}
        </div>
      </div>`;

    const opciones = cambiable ? `
      <div class="slot-c" id="${idc}" ${abierta ? "" : "hidden"}>
        ${detallesHTML(e)}
        <h4 class="sec" id="${idc}-t">Cambiar ejercicio</h4>
        <ul class="opts" role="radiogroup" aria-labelledby="${idc}-t">${lista.map((o) => opcionHTML(b, o, hab, e)).join("")}</ul>
        ${alternativas.length ? (verMas.has(b.id)
          ? `<h4 class="sec">Más alternativas</h4><ul class="alts">${alternativas.map((a) => alternativaHTML(b, a)).join("")}</ul>
             <button class="btn quiet vermas" type="button" data-vermas="${esc(b.id)}" aria-expanded="true">Ver menos</button>`
          : `<button class="btn vermas" type="button" data-vermas="${esc(b.id)}" aria-expanded="false">Ver más (${alternativas.length})</button>`) : ""}
      </div>` : "";

    let registro = "";
    if (e) {
      const tipo = tipoDe(e);
      const r = registroDe(b);
      const previo = vezPasada(registros.values(), e.id, fecha(), tipo);
      const bAntes = previo ? bloques.get(previo.bloqueId)?.b : null;
      registro = registroHTML({
        b, e, tipo,
        series: r?.series || [],
        previo,
        rangoAntes: bAntes ? { lo: bAntes.repsMin, hi: bAntes.repsMax } : null
      });
    }

    return `<article class="slot${abierta ? " abierta" : ""}" data-bloque="${esc(b.id)}">${arriba}${opciones}${registro}</article>`;
  }

  // ---------- Día ----------
  function syncActual() {
    return estadoSync({ pendientes: syncPendiente || borradores.size > 0, enLinea: navigator.onLine });
  }

  function pintarSync() {
    const el = vista.querySelector("[data-sync]");
    if (!el) return;
    const s = syncActual();
    el.textContent = s.txt;
    el.className = `sync ${s.cls}`;
  }

  function diaHTML() {
    const { rutina } = contenido;
    const dia = rutina.dias.find((d) => d.id === diaId) || rutina.dias[0];
    const esHoy = diaDeHoy(rutina) === dia.id;
    const lista = dia.bloques || [];
    return `
      <section class="dayhead">
        <div class="eyebrow">${esc(rutina.nombre || "")}${esHoy ? ` · <span class="hoy">Hoy</span>` : ""}</div>
        <h2>${esc(dia.nombre)}</h2>
        ${dia.desc ? `<p>${esc(dia.desc)}</p>` : ""}
        ${dia.tiempo ? `<p class="small">≈ ${esc(dia.tiempo)}</p>` : ""}
      </section>
      ${sesionHTML({ fecha: fecha(), hoy: hoyStr(), sync: syncActual() })}
      <div class="slots">${lista.length ? lista.map(tarjetaHTML).join("") : `<p class="small">Este día no tiene ejercicios.</p>`}</div>
      ${dia.cardio ? `<div class="cardio"><b>Cardio:</b> ${esc(dia.cardio)}</div>` : ""}`;
  }

  function pestanasHTML() {
    return contenido.rutina.dias.map((d, i) =>
      `<button class="tab" type="button" role="tab" data-dia="${esc(d.id)}" aria-selected="${d.id === diaId}" aria-controls="dia">` +
      `<small>D${i + 1}</small>${esc(d.corto || d.nombre)}</button>`).join("");
  }

  function pintarRutina() {
    pintar(`<div class="rutina">
        <nav class="tabs" aria-label="Días"><div class="tabrow" role="tablist">${pestanasHTML()}</div></nav>
        <div id="dia" role="tabpanel">${diaHTML()}</div>
      </div>`);
    centrarPestana();
  }

  /**
   * Repinta solo el día (las pestañas y el scroll se quedan como están).
   * Si había una casilla del registro con el foco, lo recupera (con el cursor
   * en el mismo lugar). `enfocar` = bloque cuyo control recibe el foco: la
   * opción marcada si la tarjeta está abierta; si no, el botón de la tarjeta.
   */
  function repintarDia(enfocar) {
    const caja = vista.querySelector("#dia");
    if (!caja) return pintarRutina();
    const a = document.activeElement;
    const foco = a?.dataset?.campo && caja.contains(a)
      ? { reg: a.dataset.reg, j: a.dataset.j, campo: a.dataset.campo, ini: a.selectionStart, fin: a.selectionEnd }
      : null;
    caja.innerHTML = diaHTML();
    if (foco && !enfocar) {
      const el = caja.querySelector(`input[data-reg="${CSS.escape(foco.reg)}"][data-j="${foco.j}"][data-campo="${foco.campo}"]`);
      if (el) {
        el.focus({ preventScroll: true });
        try { el.setSelectionRange(foco.ini, foco.fin); } catch { /* sin cursor */ }
      }
      return;
    }
    if (!enfocar) return;
    const art = vista.querySelector(`[data-bloque="${CSS.escape(enfocar)}"]`);
    const destino = abiertas.has(enfocar) ? art?.querySelector('[role="radio"][aria-checked="true"]') : null;
    (destino || art?.querySelector("button.slot-abrir"))?.focus({ preventScroll: true });
  }

  function centrarPestana() {
    const t = vista.querySelector('.tab[aria-selected="true"]');
    const fila = t?.parentElement;
    if (t && fila) fila.scrollLeft = t.offsetLeft - (fila.clientWidth - t.offsetWidth) / 2;
  }

  // ---------- Registro: guardar ----------
  /** Copia editable de un registro (las series se copian una por una). */
  const copiar = (r) => ({ ...r, series: (r.series || []).map((x) => ({ ...x })) });

  /** Datos de un registro nuevo para el bloque en esta sesión. */
  function registroNuevo(b) {
    const e = usadoDe(b), hab = habitualDe(b);
    return {
      uid: usuario.uid, grupoId, fecha: fecha(), rutinaId: contenido.rutinaId,
      diaId: bloques.get(b.id)?.diaId ?? null, bloqueId: b.id,
      ejercicioId: e?.id ?? null, soloHoy: !!(e && hab && e.id !== hab.id), series: []
    };
  }

  /** Escribe en Firestore (sin esperar) o borra si no quedan series. */
  function escribir(id, datos) {
    const e = contenido.ejercicios.get(datos.ejercicioId);
    const series = limpiarSeries(datos.series, tipoDe(e));
    const { _ms, id: _id, actualizado, origen, ...limpio } = datos;
    if (!series.length) {
      if (registros.has(id)) { borrarRegistro(id); registros.delete(id); firmas.delete(id); }
      return;
    }
    const final = { ...limpio, series };
    guardarRegistro(id, final);
    // Copia local inmediata (la confirmación de Firestore llega enseguida).
    registros.set(id, { ...final, id, _ms: Date.now() });
    firmas.set(id, firma(final));
    syncPendiente = true;
  }

  function guardarYa(id) {
    const bo = borradores.get(id);
    if (!bo) return;
    clearTimeout(bo.timer);
    borradores.delete(id);
    escribir(id, bo.datos);
    pintarSync();
  }

  const guardarTodo = () => [...borradores.keys()].forEach(guardarYa);

  /** Cambia una casilla: va al borrador y se guarda tras una pequeña espera. */
  function anotar(input) {
    const b = bloques.get(input.dataset.reg)?.b;
    if (!b) return;
    const id = idDe(b);
    const previo = borradores.get(id);
    const datos = previo?.datos || copiar(registros.get(id) || registroNuevo(b));
    const j = +input.dataset.j;
    while (datos.series.length <= j) datos.series.push({});
    datos.series[j] = { ...datos.series[j], [input.dataset.campo]: leerNumero(input.value, input.dataset.campo) };
    clearTimeout(previo?.timer);
    borradores.set(id, { datos, timer: setTimeout(() => guardarYa(id), ESPERA_GUARDADO) });

    // Actualiza solo la casilla y el contador (sin repintar la tarjeta).
    const tipo = tipoDe(contenido.ejercicios.get(datos.ejercicioId));
    input.closest(".set")?.classList.toggle("done", serieCompleta(datos.series[j], tipo));
    const cnt = vista.querySelector(`[data-cnt="${CSS.escape(b.id)}"]`);
    if (cnt) {
      const n = seriesValidas(datos.series, tipo).length, total = b.series || 1;
      cnt.textContent = `${n}/${total}`;
      cnt.classList.toggle("full", n >= total);
    }
    pintarSync();
  }

  /**
   * Si ya hay series anotadas en esta sesión, el registro pasa al ejercicio
   * nuevo (como en la v1.2).
   */
  function moverRegistro(b, ejercicioId, esSoloHoy) {
    const id = idDe(b);
    const bo = borradores.get(id);
    const r = bo?.datos || registros.get(id);
    if (!r) return;
    const datos = { ...copiar(r), ejercicioId, soloHoy: esSoloHoy };
    if (bo) { clearTimeout(bo.timer); borradores.delete(id); }
    escribir(id, datos);
  }

  // ---------- Elecciones: habitual, solo hoy, volver ----------
  function fijarHabitual(bloqueId, ejercicioId) {
    if ((elecciones[bloqueId] ?? null) === (ejercicioId ?? null)) return;
    if (ejercicioId) elecciones = { ...elecciones, [bloqueId]: ejercicioId };
    else { elecciones = { ...elecciones }; delete elecciones[bloqueId]; }
    guardarEleccion(usuario.uid, contenido.rutinaId, bloqueId, ejercicioId);
  }

  function fijarSoloHoy(bloqueId, ejercicioId) {
    if (soloHoyId(bloqueId) === (ejercicioId ?? null)) return;
    const mapa = soloHoy?.fecha === fecha() ? { ...soloHoy.mapa } : {};
    if (ejercicioId) mapa[bloqueId] = ejercicioId; else delete mapa[bloqueId];
    soloHoy = { fecha: fecha(), mapa };
    guardarSoloHoy(usuario.uid, contenido.rutinaId, soloHoy);
  }

  /** Foto del estado de un bloque, para "Deshacer". */
  function estadoDe(b) {
    const r = registroDe(b);
    return { hab: elecciones[b.id] ?? null, solo: soloHoyId(b.id), reg: r ? { ej: r.ejercicioId, solo: !!r.soloHoy } : null };
  }

  function restaurar(b, st) {
    consejosAbiertos.delete(b.id);
    fijarHabitual(b.id, st.hab);
    fijarSoloHoy(b.id, st.solo);
    if (st.reg) moverRegistro(b, st.reg.ej, st.reg.solo);
    repintarDia(b.id);
  }

  function cambio(b, texto, hacer) {
    const antes = estadoDe(b);
    consejosAbiertos.delete(b.id); // ejercicio nuevo: el consejo vuelve a 2 líneas
    preguntando = null;
    hacer();
    repintarDia(b.id);
    aviso(texto, { accion: "Deshacer", alTocar: () => restaurar(b, antes) });
  }

  /** Círculo: nueva elección habitual (y se quita el "solo hoy" del bloque). */
  function elegirHabitual(bloqueId, ejId) {
    const b = bloques.get(bloqueId)?.b, e = ejercicio(ejId);
    if (!b || !e) return;
    if (habitualDe(b)?.id === ejId && usadoDe(b)?.id === ejId) return; // ya está en uso
    cambio(b, `Cambiaste a ${e.nombre}`, () => {
      fijarHabitual(bloqueId, ejId);
      fijarSoloHoy(bloqueId, null);
      moverRegistro(b, ejId, false);
    });
  }

  /** "Solo hoy": cambia el ejercicio de esta sesión sin tocar la habitual. */
  function usarSoloHoy(bloqueId, ejId) {
    const b = bloques.get(bloqueId)?.b, e = ejercicio(ejId);
    if (!b || !e) return;
    const hab = habitualDe(b);
    if (hab?.id === ejId) return volver(bloqueId);
    if (usadoDe(b)?.id === ejId) return;
    cambio(b, `${etiquetaHoy()}: ${e.nombre}`, () => {
      fijarSoloHoy(bloqueId, ejId);
      moverRegistro(b, ejId, true);
    });
  }

  /** "Volver a Y": deja la elección habitual para esta sesión. */
  function volver(bloqueId) {
    const b = bloques.get(bloqueId)?.b, hab = b && habitualDe(b);
    if (!hab) return;
    cambio(b, `Volviste a ${hab.nombre}`, () => {
      fijarSoloHoy(bloqueId, null);
      moverRegistro(b, hab.id, false);
    });
  }

  // ---------- Acciones de pantalla ----------
  function elegirDia(id) {
    if (id === diaId) return;
    guardarTodo();
    diaId = id;
    preguntando = null;
    almacen.guardar(CLAVE_PESTANA, { rutinaId: contenido.rutina.id, diaId, fecha: hoyStr() });
    vista.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.dia === id)));
    centrarPestana();
    repintarDia();
    const nav = vista.querySelector("nav.tabs");
    if (nav && nav.getBoundingClientRect().top <= 1) window.scrollTo({ top: vista.querySelector(".rutina").offsetTop });
  }

  function cambiarFecha(valor) {
    guardarTodo();
    const hoy = hoyStr();
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(valor) && valor <= hoy;
    fechaElegida = ok && valor !== hoy ? valor : null;
    preguntando = null;
    repintarDia();
    if (valor && !ok) aviso("La fecha no puede ser futura. Se usa hoy.");
  }

  function alternar(bloqueId) {
    const art = vista.querySelector(`[data-bloque="${CSS.escape(bloqueId)}"]`);
    if (!art) return;
    const abrir = !abiertas.has(bloqueId);
    abrir ? abiertas.add(bloqueId) : abiertas.delete(bloqueId);
    art.classList.toggle("abierta", abrir);
    art.querySelector("button.slot-abrir")?.setAttribute("aria-expanded", String(abrir));
    const c = art.querySelector(".slot-c");
    if (c) c.hidden = !abrir;
  }

  function alternarConsejo(t) {
    const abrir = !consejosAbiertos.has(t.dataset.consejo);
    abrir ? consejosAbiertos.add(t.dataset.consejo) : consejosAbiertos.delete(t.dataset.consejo);
    t.classList.toggle("abierto", abrir);
    t.setAttribute("aria-expanded", String(abrir));
  }

  function enfocarEn(bloqueId, selector) {
    vista.querySelector(`[data-bloque="${CSS.escape(bloqueId)}"] ${selector}`)?.focus({ preventScroll: true });
  }

  vista.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-dia],[data-abrir],[data-usar],[data-solohoy],[data-volver],[data-vermas],[data-alt],[data-siempre],[data-cancelar],[data-consejo],[data-accion]");
    if (!t || !vista.contains(t)) return;
    const d = t.dataset;
    if (d.dia) elegirDia(d.dia);
    else if (d.abrir) alternar(d.abrir);
    else if (d.consejo) alternarConsejo(t);
    else if (d.usar) elegirHabitual(d.usar, d.ej);
    else if (d.siempre) elegirHabitual(d.siempre, d.ej);
    else if (d.solohoy) usarSoloHoy(d.solohoy, d.ej);
    else if (d.volver) volver(d.volver);
    else if (d.vermas) {
      verMas.has(d.vermas) ? verMas.delete(d.vermas) : verMas.add(d.vermas);
      preguntando = null;
      repintarDia();
      enfocarEn(d.vermas, verMas.has(d.vermas) ? ".alt-row" : ".vermas");
    } else if (d.alt) {
      preguntando = { bloqueId: d.alt, ejId: d.ej };
      repintarDia();
      enfocarEn(d.alt, "[data-siempre]");
    } else if (d.cancelar) {
      const ej = preguntando?.ejId;
      preguntando = null;
      repintarDia();
      if (ej) enfocarEn(d.cancelar, `[data-alt][data-ej="${CSS.escape(ej)}"]`);
    }
    else if (d.accion === "salir") { guardarTodo(); alCerrarSesion(); }
    else if (d.accion === "reintentar") cargar();
  }, senal);

  // Casillas del registro: se guarda mientras se teclea.
  vista.addEventListener("input", (ev) => {
    if (ev.target.dataset?.campo) anotar(ev.target);
  }, senal);

  vista.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "fecha-sesion") cambiarFecha(t.value);
    else if (t.dataset?.campo) {
      const b = bloques.get(t.dataset.reg)?.b;
      if (b) guardarYa(idDe(b));
    }
  }, senal);

  vista.addEventListener("keydown", (ev) => {
    // Enter en una casilla: pasa a la siguiente.
    if (ev.key === "Enter" && ev.target.dataset?.campo) {
      ev.preventDefault();
      const todas = [...vista.querySelectorAll("input[data-campo]")];
      const sig = todas[todas.indexOf(ev.target) + 1];
      sig ? sig.focus() : ev.target.blur();
      return;
    }
    // Selector: las flechas mueven el foco entre las opciones del bloque
    // (sin elegir); Espacio o Enter eligen, como cualquier botón.
    const r = ev.target.closest?.('[role="radio"]');
    if (!r) return;
    const paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
    const radios = [...r.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]')];
    let j = radios.indexOf(r);
    if (paso) j = (j + paso + radios.length) % radios.length;
    else if (ev.key === "Home") j = 0;
    else if (ev.key === "End") j = radios.length - 1;
    else return;
    ev.preventDefault();
    radios.forEach((x, n) => { x.tabIndex = n === j ? 0 : -1; });
    radios[j].focus();
  }, senal);

  // Al salir de la app se guarda lo pendiente; al volver, si cambió el día, se repinta.
  let ultimoHoy = hoyStr();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") return guardarTodo();
    if (hoyStr() !== ultimoHoy) {
      ultimoHoy = hoyStr();
      if (fechaElegida && fechaElegida >= ultimoHoy) fechaElegida = null;
      if (contenido?.rutina) repintarDia();
    }
  }, senal);
  addEventListener("pagehide", guardarTodo, senal);
  addEventListener("online", pintarSync, senal);
  addEventListener("offline", pintarSync, senal);

  // ---------- Carga ----------
  function aplicarContenido(c) {
    contenido = c;
    const { rutina } = c;
    if (!rutina) {
      pintarMensaje("Todavía no hay una rutina cargada",
        `La rutina "${c.rutinaId}" no está en Firestore. El administrador puede cargarla desde Administración.`,
        { reintentar: true, admin: true });
      return false;
    }
    if (!Array.isArray(rutina.dias) || !rutina.dias.length) {
      pintarMensaje("La rutina no tiene días", "Hay que volver a cargar los datos desde Administración.", { reintentar: true, admin: true });
      return false;
    }
    if (!c.ejercicios.size) {
      pintarMensaje("No se cargó la librería de ejercicios",
        navigator.onLine
          ? "La rutina está, pero faltan los ejercicios. El administrador puede cargarlos desde Administración."
          : "Sin señal y sin la librería en este teléfono. Conéctate una vez para descargarla.",
        { reintentar: true, admin: true });
      return false;
    }
    bloques = new Map();
    rutina.dias.forEach((d) => (d.bloques || []).forEach((b) => bloques.set(b.id, { b, diaId: d.id })));
    if (!diaId || !rutina.dias.some((d) => d.id === diaId)) diaId = diaInicial(rutina);
    return true;
  }

  /** Nuevos registros desde Firestore: repinta solo si cambió algo visible. */
  function alRecibirRegistros(lista, { pendientes }) {
    const nuevo = new Map(), nuevasFirmas = new Map();
    let cambio = lista.length !== registros.size;
    for (const r of lista) {
      nuevo.set(r.id, r);
      const f = firma(r);
      nuevasFirmas.set(r.id, f);
      if (firmas.get(r.id) !== f) cambio = true;
    }
    registros = nuevo;
    firmas = nuevasFirmas;
    syncPendiente = pendientes;
    if (!activo || !contenido?.rutina) return;
    if (cambio) repintarDia(); else pintarSync();
  }

  /** Espera la primera respuesta de una escucha (máx. 2 s; de la caché es casi inmediata). */
  function primeraLectura(arrancar) {
    return new Promise((listo) => {
      const tope = setTimeout(listo, 2000);
      arrancar(() => { clearTimeout(tope); listo(); });
    });
  }

  async function cargar() {
    vista.setAttribute("aria-busy", "true");
    pintar(`<p class="small cargando">Cargando tu rutina…</p>`);
    try {
      const perfil = await guardarPerfil(usuario);
      const rutinaId = perfil.rutinaId;
      grupoId = perfil.grupoId;
      const c = await cargarContenido(rutinaId, (fresco) => {
        // El admin cargó datos nuevos: se repinta con lo último.
        if (activo && aplicarContenido(fresco)) pintarRutina();
      });
      if (!activo) return;
      if (!aplicarContenido(c)) return;

      // Espera la primera lectura de elecciones y registros para no mostrar
      // un ejercicio y cambiarlo enseguida.
      pararElecciones?.();
      pararRegistros?.();
      await Promise.all([
        primeraLectura((listo) => {
          let primera = true;
          pararElecciones = escucharElecciones(usuario.uid, rutinaId, (x) => {
            elecciones = x.mapa;
            soloHoy = x.soloHoy;
            if (primera) { primera = false; listo(); }
            else if (activo && contenido?.rutina) repintarDia();
          }, () => {
            if (primera) { primera = false; listo(); }
            aviso("No se pudieron leer tus elecciones. Se muestran las opciones por defecto.");
          });
        }),
        primeraLectura((listo) => {
          let primera = true;
          pararRegistros = escucharRegistros(usuario.uid, (lista, meta) => {
            if (primera) {
              primera = false;
              registros = new Map(lista.map((r) => [r.id, r]));
              firmas = new Map(lista.map((r) => [r.id, firma(r)]));
              syncPendiente = meta.pendientes;
              listo();
            } else alRecibirRegistros(lista, meta);
          }, () => {
            if (primera) { primera = false; listo(); }
            aviso("No se pudieron leer tus registros.");
          });
        })
      ]);
      if (activo) pintarRutina();
    } catch (e) {
      if (activo) pintarError(e);
    }
  }

  cargar();

  return function desmontar() {
    guardarTodo();
    activo = false;
    control.abort();
    pararElecciones?.();
    pararRegistros?.();
    ocultar();
  };
}
