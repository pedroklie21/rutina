// Vista de la rutina: pestañas por día, cabecera del día y una tarjeta
// desplegable por bloque. Todo el contenido sale de Firestore: aquí no hay
// texto de la rutina escrito a mano.
import { guardarPerfil, cargarContenido, escucharElecciones, guardarEleccion } from "../db.js";
import { mapaCorporal } from "../mapa.js";
import { aviso, ocultar } from "../aviso.js";
import {
  esc, formatoSeries, discoDe, etiquetaEquipo, yt, img, ICON_PLAY, ICON_IMG, hoyStr, almacen
} from "../util.js";

const CLAVE_PESTANA = "gymbrosio-pestana";

const ICON_FLECHA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Marcador neutro si no hay mapa muscular ni miniatura.
const ICON_MINI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8v8M17.5 8v8M4 10v4M20 10v4M6.5 12h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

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

/**
 * Monta la vista en `vista`. Devuelve una función para desmontarla
 * (corta la escucha de elecciones y los eventos).
 */
export function montarRutina({ vista, usuario, esAdmin, alCerrarSesion }) {
  const control = new AbortController();
  let activo = true;
  let pararElecciones = null;
  let contenido = null;      // { rutinaId, rutina, ejercicios, musculos }
  let elecciones = {};       // bloqueId → ejercicioId
  let diaId = null;
  const abiertas = new Set(); // bloques con la tarjeta abierta
  const consejosAbiertos = new Set(); // bloques con el consejo completo a la vista

  const nombre = usuario.displayName || usuario.email || "Sin nombre";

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
  /** Opciones del bloque que existen en la librería. */
  function opcionesDe(b) {
    return (b.opciones || []).map((id) => contenido.ejercicios.get(id)).filter(Boolean);
  }

  /** Ejercicio en uso: la elección guardada si es válida; si no, la primera opción. */
  function elegidoDe(b, ops = opcionesDe(b)) {
    const g = elecciones[b.id];
    return ops.find((e) => e.id === g) || ops[0] || null;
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

  function opcionHTML(b, o, e) {
    const ko = discoDe(o.equipo), marcada = o.id === e.id;
    return `<li><button class="opt" type="button" role="radio" aria-checked="${marcada}" tabindex="${marcada ? 0 : -1}"
          data-usar="${esc(b.id)}" data-ej="${esc(o.id)}">
          <span class="radio k-${ko}">${ICON_CHECK}</span>
          <span class="body">
            <span class="name">${esc(o.nombre)}</span>
            <span class="type k-${ko}">${esc(etiquetaEquipo(o.equipo))}</span>
          </span>
        </button></li>`;
  }

  function tarjetaHTML(b, i) {
    const ops = opcionesDe(b);
    const e = elegidoDe(b, ops);
    const cambiable = !!e && ops.length > 1;
    const abierta = cambiable && abiertas.has(b.id);
    const k = e ? discoDe(e.equipo) : "a";
    const idc = `tc-${esc(b.id)}`;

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

    const consejoAbierto = consejosAbiertos.has(b.id);
    const info = e ? `
        ${e.consejo ? `<button class="tip${consejoAbierto ? " abierto" : ""}" type="button" data-consejo="${esc(b.id)}" aria-expanded="${consejoAbierto}">${esc(e.consejo)}</button>` : ""}
        <p class="musc">${esc(musculosTexto(e))}</p>
        <div class="links">
          <a href="${yt(e.nombre)}" target="_blank" rel="noopener">${ICON_PLAY}Video</a>
          <a href="${img(e.nombre)}" target="_blank" rel="noopener">${ICON_IMG}Imágenes</a>
        </div>`
      : `<p class="small">Las opciones de este bloque no están en la librería. Hay que volver a cargar los datos en Administración.</p>`;

    const partes = `
      <div class="slot-h">
        ${visualHTML(e)}
        <div class="slot-txt">
          ${cabeza}
          <span class="meta">
            <span><span class="lbl">Series</span> <b>${esc(formatoSeries(b))}</b></span>
            ${b.descanso ? `<span><span class="lbl">Descanso</span> <b>${esc(b.descanso)}</b></span>` : ""}
          </span>
          ${b.nota ? `<span class="note">${esc(b.nota)}</span>` : ""}
          ${info}
        </div>
      </div>`;

    if (!cambiable) return `<article class="slot" data-bloque="${esc(b.id)}">${partes}</article>`;

    return `<article class="slot${abierta ? " abierta" : ""}" data-bloque="${esc(b.id)}">${partes}
      <div class="slot-c" id="${idc}" ${abierta ? "" : "hidden"}>
        ${detallesHTML(e)}
        <h4 class="sec" id="${idc}-t">Cambiar ejercicio</h4>
        <ul class="opts" role="radiogroup" aria-labelledby="${idc}-t">${ops.map((o) => opcionHTML(b, o, e)).join("")}</ul>
      </div>
    </article>`;
  }

  // ---------- Día ----------
  function diaHTML() {
    const { rutina } = contenido;
    const dia = rutina.dias.find((d) => d.id === diaId) || rutina.dias[0];
    const esHoy = diaDeHoy(rutina) === dia.id;
    const bloques = dia.bloques || [];
    return `
      <section class="dayhead">
        <div class="eyebrow">${esc(rutina.nombre || "")}${esHoy ? ` · <span class="hoy">Hoy</span>` : ""}</div>
        <h2>${esc(dia.nombre)}</h2>
        ${dia.desc ? `<p>${esc(dia.desc)}</p>` : ""}
        ${dia.tiempo ? `<p class="small">≈ ${esc(dia.tiempo)}</p>` : ""}
      </section>
      <div class="slots">${bloques.length ? bloques.map(tarjetaHTML).join("") : `<p class="small">Este día no tiene ejercicios.</p>`}</div>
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
   * `enfocar` = bloque cuyo control recibe el foco: la opción marcada si la
   * tarjeta está abierta; si no, el botón de la tarjeta.
   */
  function repintarDia(enfocar) {
    const caja = vista.querySelector("#dia");
    if (!caja) return pintarRutina();
    caja.innerHTML = diaHTML();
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

  // ---------- Acciones ----------
  function elegirDia(id) {
    if (id === diaId) return;
    diaId = id;
    almacen.guardar(CLAVE_PESTANA, { rutinaId: contenido.rutina.id, diaId, fecha: hoyStr() });
    vista.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.dia === id)));
    centrarPestana();
    repintarDia();
    const nav = vista.querySelector("nav.tabs");
    if (nav && nav.getBoundingClientRect().top <= 1) window.scrollTo({ top: vista.querySelector(".rutina").offsetTop });
  }

  function alternar(bloqueId) {
    const art = vista.querySelector(`[data-bloque="${CSS.escape(bloqueId)}"]`);
    if (!art) return;
    const abrir = !abiertas.has(bloqueId);
    abrir ? abiertas.add(bloqueId) : abiertas.delete(bloqueId);
    art.classList.toggle("abierta", abrir);
    const boton = art.querySelector("button.slot-abrir");
    boton?.setAttribute("aria-expanded", String(abrir));
    const c = art.querySelector(".slot-c");
    if (c) c.hidden = !abrir;
  }

  function alternarConsejo(t) {
    const abrir = !consejosAbiertos.has(t.dataset.consejo);
    abrir ? consejosAbiertos.add(t.dataset.consejo) : consejosAbiertos.delete(t.dataset.consejo);
    t.classList.toggle("abierto", abrir);
    t.setAttribute("aria-expanded", String(abrir));
  }

  function fijarEleccion(bloqueId, ejercicioId) {
    consejosAbiertos.delete(bloqueId); // ejercicio nuevo: el consejo vuelve a 2 líneas
    if (ejercicioId) elecciones = { ...elecciones, [bloqueId]: ejercicioId };
    else { elecciones = { ...elecciones }; delete elecciones[bloqueId]; }
    guardarEleccion(usuario.uid, contenido.rutinaId, bloqueId, ejercicioId);
  }

  function usar(bloqueId, ejercicioId) {
    const e = contenido.ejercicios.get(ejercicioId);
    if (!e) return;
    const b = contenido.rutina.dias.flatMap((d) => d.bloques || []).find((x) => x.id === bloqueId);
    if (b && elegidoDe(b)?.id === ejercicioId) return; // ya está en uso
    const antes = Object.prototype.hasOwnProperty.call(elecciones, bloqueId) ? elecciones[bloqueId] : null;
    fijarEleccion(bloqueId, ejercicioId);
    repintarDia(bloqueId);
    aviso(`Cambiaste a ${e.nombre}`, {
      accion: "Deshacer",
      alTocar: () => { fijarEleccion(bloqueId, antes); repintarDia(bloqueId); }
    });
  }

  vista.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-dia],[data-abrir],[data-usar],[data-consejo],[data-accion]");
    if (!t || !vista.contains(t)) return;
    if (t.dataset.dia) elegirDia(t.dataset.dia);
    else if (t.dataset.abrir) alternar(t.dataset.abrir);
    else if (t.dataset.consejo) alternarConsejo(t);
    else if (t.dataset.usar) usar(t.dataset.usar, t.dataset.ej);
    else if (t.dataset.accion === "salir") alCerrarSesion();
    else if (t.dataset.accion === "reintentar") cargar();
  }, { signal: control.signal });

  // Teclado en el selector: las flechas mueven el foco entre las opciones del
  // bloque (sin elegir); Espacio o Enter eligen, como cualquier botón.
  vista.addEventListener("keydown", (ev) => {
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
  }, { signal: control.signal });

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
    if (!diaId || !rutina.dias.some((d) => d.id === diaId)) diaId = diaInicial(rutina);
    return true;
  }

  async function cargar() {
    vista.setAttribute("aria-busy", "true");
    pintar(`<p class="small cargando">Cargando tu rutina…</p>`);
    try {
      const rutinaId = await guardarPerfil(usuario);
      const c = await cargarContenido(rutinaId, (fresco) => {
        // El admin cargó datos nuevos: se repinta con lo último.
        if (activo && aplicarContenido(fresco)) pintarRutina();
      });
      if (!activo) return;
      if (!aplicarContenido(c)) return;

      // Espera la primera lectura de elecciones (de la caché es casi inmediata)
      // para no mostrar un ejercicio y cambiarlo enseguida.
      pararElecciones?.();
      let primera = true;
      await new Promise((listo) => {
        const tope = setTimeout(listo, 2000);
        pararElecciones = escucharElecciones(usuario.uid, rutinaId, (mapa) => {
          elecciones = mapa;
          if (primera) { primera = false; clearTimeout(tope); listo(); }
          else if (activo && contenido?.rutina) repintarDia();
        }, () => {
          if (primera) { primera = false; clearTimeout(tope); listo(); }
          aviso("No se pudieron leer tus elecciones. Se muestran las opciones por defecto.");
        });
      });
      if (activo) pintarRutina();
    } catch (e) {
      if (activo) pintarError(e);
    }
  }

  cargar();

  return function desmontar() {
    activo = false;
    control.abort();
    pararElecciones?.();
    ocultar();
  };
}
