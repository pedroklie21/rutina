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
// Marcador neutro mientras no haya miniaturas (media.miniatura).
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

  const nombreMusculo = (id) => contenido.musculos.get(id)?.nombre || id;

  function miniaturaHTML(e) {
    const src = e?.media?.miniatura;
    return src
      ? `<span class="mini"><img src="${esc(src)}" alt="" loading="lazy"></span>`
      : `<span class="mini vacia" aria-hidden="true">${ICON_MINI}</span>`;
  }

  function tarjetaHTML(b, i) {
    const ops = opcionesDe(b);
    const e = elegidoDe(b, ops);
    const abierta = abiertas.has(b.id);
    const k = e ? discoDe(e.equipo) : "a";
    const idc = `tc-${esc(b.id)}`;

    const cabecera = `
      <button class="slot-h" type="button" data-abrir="${esc(b.id)}" aria-expanded="${abierta}" aria-controls="${idc}">
        ${miniaturaHTML(e)}
        <span class="slot-txt">
          <span class="num">${i + 1} · ${esc(b.nombre)}</span>
          <span class="ex-nombre">${e ? esc(e.nombre) : "Sin ejercicio disponible"}</span>
          ${e ? `<span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(e.equipo))}</span>` : ""}
          <span class="meta">
            <span><span class="lbl">Series</span> <b>${esc(formatoSeries(b))}</b></span>
            ${b.descanso ? `<span><span class="lbl">Descanso</span> <b>${esc(b.descanso)}</b></span>` : ""}
          </span>
          ${b.nota ? `<span class="note">${esc(b.nota)}</span>` : ""}
        </span>
        <span class="flecha">${ICON_FLECHA}</span>
      </button>`;

    if (!e) {
      return `<article class="slot" data-bloque="${esc(b.id)}">${cabecera}
        <div class="slot-c" id="${idc}" ${abierta ? "" : "hidden"}>
          <p class="small">Las opciones de este bloque no están en la librería. Hay que volver a cargar los datos en Administración.</p>
        </div></article>`;
    }

    const opciones = ops.map((o) => {
      const ko = discoDe(o.equipo), enUso = o.id === e.id;
      return `<li class="opt${enUso ? " chosen" : ""}">
          <i class="plate k-${ko}"></i>
          <div class="body">
            <div class="name">${esc(o.nombre)}</div>
            <div class="type k-${ko}">${esc(etiquetaEquipo(o.equipo))}</div>
          </div>
          <button class="pick" type="button" data-usar="${esc(b.id)}" data-ej="${esc(o.id)}" ${enUso ? 'disabled aria-pressed="true"' : 'aria-pressed="false"'}>${enUso ? "✓ En uso" : "Usar"}</button>
        </li>`;
    }).join("");

    const secundarios = (e.musculosSecundarios || []).map(nombreMusculo);
    const detalles = `
      <div class="det">
        ${contenido.musculos.size ? `<div class="det-map">${mapaCorporal(e.musculoPrincipal, e.musculosSecundarios, contenido.musculos)}</div>` : ""}
        <dl class="musc">
          <dt>Principal</dt><dd>${esc(nombreMusculo(e.musculoPrincipal))}</dd>
          ${secundarios.length ? `<dt>Secundarios</dt><dd>${esc(secundarios.join(", "))}</dd>` : ""}
        </dl>
      </div>
      ${e.consejo ? `<p class="tip">${esc(e.consejo)}</p>` : ""}
      <div class="links">
        <a href="${yt(e.nombre)}" target="_blank" rel="noopener">${ICON_PLAY}Video</a>
        <a href="${img(e.nombre)}" target="_blank" rel="noopener">${ICON_IMG}Imágenes</a>
      </div>`;

    return `<article class="slot${abierta ? " abierta" : ""}" data-bloque="${esc(b.id)}">${cabecera}
      <div class="slot-c" id="${idc}" ${abierta ? "" : "hidden"}>
        ${ops.length > 1 ? `<h4 class="sec">Opciones</h4><ul class="opts">${opciones}</ul>` : ""}
        <h4 class="sec">Detalles · ${esc(e.nombre)}</h4>
        ${detalles}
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

  /** Repinta solo el día (las pestañas y el scroll se quedan como están). */
  function repintarDia(enfocar) {
    const caja = vista.querySelector("#dia");
    if (!caja) return pintarRutina();
    caja.innerHTML = diaHTML();
    if (enfocar) vista.querySelector(`[data-bloque="${CSS.escape(enfocar)}"] .slot-h`)?.focus({ preventScroll: true });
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
    art.querySelector(".slot-h").setAttribute("aria-expanded", String(abrir));
    art.querySelector(".slot-c").hidden = !abrir;
  }

  function fijarEleccion(bloqueId, ejercicioId) {
    if (ejercicioId) elecciones = { ...elecciones, [bloqueId]: ejercicioId };
    else { elecciones = { ...elecciones }; delete elecciones[bloqueId]; }
    guardarEleccion(usuario.uid, contenido.rutinaId, bloqueId, ejercicioId);
  }

  function usar(bloqueId, ejercicioId) {
    const e = contenido.ejercicios.get(ejercicioId);
    if (!e) return;
    const antes = Object.prototype.hasOwnProperty.call(elecciones, bloqueId) ? elecciones[bloqueId] : null;
    fijarEleccion(bloqueId, ejercicioId);
    repintarDia(bloqueId);
    aviso(`Cambiaste a ${e.nombre}`, {
      accion: "Deshacer",
      alTocar: () => { fijarEleccion(bloqueId, antes); repintarDia(bloqueId); }
    });
  }

  vista.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-dia],[data-abrir],[data-usar],[data-accion]");
    if (!t || !vista.contains(t)) return;
    if (t.dataset.dia) elegirDia(t.dataset.dia);
    else if (t.dataset.abrir) alternar(t.dataset.abrir);
    else if (t.dataset.usar) usar(t.dataset.usar, t.dataset.ej);
    else if (t.dataset.accion === "salir") alCerrarSesion();
    else if (t.dataset.accion === "reintentar") cargar();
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
