// Vista principal: pestañas por día (cabecera, barra de sesión y una tarjeta
// por bloque con su registro de series) y, después, las pestañas fijas
// Progreso, Por músculo y Claves (H5). Todo el contenido sale de Firestore:
// aquí no hay texto de la rutina escrito a mano.
import {
  guardarPerfil, cargarContenido, escucharElecciones, guardarEleccion, guardarSoloHoy,
  escucharRegistros, guardarRegistro, borrarRegistro, escucharPerfil, marcarFavorito,
  guardarNombreVisible, marcarEquipo, escucharGrupo, leerGrupo, crearGrupo, entrarAGrupo, quitarmeDeGrupo,
  ponerGrupoEnPerfil, renombrarGrupo, ponerGrupoEnRegistros, escucharPerfilesGrupo, escucharRegistrosGrupo,
  guardarFechaInicio, leerRutina, cambiarRutina
} from "../db.js";
import { mapaCorporal } from "../mapa.js";
import { aviso, ocultar } from "../aviso.js";
import {
  esc, formatoSeries, discoDe, etiquetaEquipo, yt, img, ICON_PLAY, ICON_IMG, hoyStr, almacen, equipoDisponible
} from "../util.js";
import { VERSION } from "../version.js";
import { progresoDe, semanaDe } from "../progreso.js";
import { progresoCabeza, yoHTML, detalleHTML, ajustesHTML } from "./progreso-ui.js";
import { miembrosDe, resumenMiembro, ejerciciosDelGrupo, compararEjercicio } from "../grupo.js";
import { grupoHTML, grupoAjustesHTML } from "./grupo-ui.js";
import * as invitacion from "../invitacion.js";
import { confirmar, mensaje, cerrarConfirmar } from "../confirmar.js";
import { musculosHTML } from "./musculos-ui.js";
import { clavesHTML } from "./claves-ui.js";
import {
  tipoDe, camposDe, leerNumero, limpiarSeries, seriesValidas, serieCompleta, idRegistro, vezPasada, fechaCorta, textoSeries
} from "../registro.js";
import { registroHTML, sesionHTML, estadoSync } from "./registro-ui.js";
import { crearMigracion } from "./migracion-ui.js";
import { leerV1, hayRegistrosV1 } from "../migracion.js";
import {
  faseDeSesion, esDescarga, idsDescarga, casillasObjetivo, rpeDe, segundosDescanso, kgTrabajo, aproximacion,
  fechaPropuesta, fechaValida, lunesDe
} from "../programa.js";
import {
  disponible, rutinaNuevaPendiente, ocultaHoy, ahoraNo, agregarAlHistorial, historialInicial, ajustarDesdeActual, anteriores, finDeBloque
} from "../rutinas.js";
import { tarjetaRutinaNuevaHTML, finBloqueHTML, vistaPreviaHTML, empezarHTML, miRutinaHTML, nombreRutina } from "./rutinas-ui.js";
import {
  barraProgramaHTML, avisoDescargaHTML, avisoInicioHTML, calentamientoHTML, serieLigeraHTML, ajustesProgramaHTML
} from "./programa-ui.js";
import * as descanso from "../descanso.js";

const CLAVE_PESTANA = "gymbrosio-pestana";
const CLAVE_PROGRESO = "gymbrosio-progreso"; // "yo", "grupo" o "ajustes"
const CLAVE_AVISO_V1 = "gymbrosio-aviso-v1";  // true = se cerró el aviso de la v1.2 (H6)
const CLAVE_AUTO = "gymbrosio-descanso-auto"; // H8: iniciar el descanso al completar una serie (sí por defecto)
const CLAVE_PANTALLA = "gymbrosio-pantalla";  // H8: mantener la pantalla encendida (no por defecto)
const CLAVE_AHORA_NO = "gymbrosio-rutina-ahora-no"; // H8.1: {rutinaId, hasta}: "Ahora no" oculta la rutina nueva 3 días

// Pestañas fijas después de los días. Los ids empiezan con ":" para que nunca
// choquen con el id de un día (los ids de la rutina son slugs).
const P_PROGRESO = ":progreso", P_MUSCULOS = ":musculos", P_CLAVES = ":claves";
const FIJAS = [
  { id: P_PROGRESO, txt: "Progreso" },
  { id: P_MUSCULOS, txt: "Por músculo" },
  { id: P_CLAVES, txt: "Claves" }
];
const esFija = (id) => FIJAS.some((f) => f.id === id);
const ESPERA_GUARDADO = 700; // ms sin teclear antes de guardar

const ICON_FLECHA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Marcador neutro si no hay mapa muscular ni miniatura.
const ICON_MINI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8v8M17.5 8v8M4 10v4M20 10v4M6.5 12h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

const NIVEL = { principiante: "Principiante", intermedio: "Intermedio", avanzado: "Avanzado" };
const ORDEN_NIVEL = { principiante: 0, intermedio: 1, avanzado: 2 };
/** Orden de las listas: primero el nivel más fácil, después por nombre. */
const porNivel = (a, c) => (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[c.nivel] ?? 9) || a.nombre.localeCompare(c.nombre, "es");

// Filtro por equipo de "Ver más" (campo `equipo` de la librería).
const FILTROS = [
  { id: "todos", txt: "Todos" },
  { id: "maquina", txt: "Máquina", equipos: ["maquina_selector", "maquina_discos", "smith"] },
  { id: "mancuernas", txt: "Mancuernas", equipos: ["mancuernas"] },
  { id: "barra", txt: "Barra", equipos: ["barra", "barra_z"] },
  { id: "polea", txt: "Polea", equipos: ["polea"] },
  { id: "peso_corporal", txt: "Peso corporal", equipos: ["peso_corporal"] },
  { id: "otros", txt: "Otros" } // kettlebell, banda, fitball, otro y cualquier valor desconocido
];
const categoriaDe = (equipo) => FILTROS.find((f) => f.equipos?.includes(equipo))?.id || "otros";

function iniciales(nombre) {
  return (nombre || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

/** Día que toca hoy según rutina.semanaTipo (índice 0 = lunes). null = descanso. */
function diaDeHoy(rutina, fecha = new Date()) {
  const id = (rutina.semanaTipo || [])[(fecha.getDay() + 6) % 7];
  return rutina.dias.some((d) => d.id === id) ? id : null;
}

/**
 * Pestaña al abrir: la elegida hoy (un día o una pestaña fija), si no la del
 * día que toca hoy, si no la primera.
 */
function pestanaInicial(rutina) {
  const g = almacen.leer(CLAVE_PESTANA);
  if (g && g.rutinaId === rutina.id && g.fecha === hoyStr() &&
    (esFija(g.diaId) || rutina.dias.some((d) => d.id === g.diaId))) return g.diaId;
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
  let pararElecciones = null, pararRegistros = null, pararPerfil = null;
  let contenido = null;      // { rutinaId, rutina, ejercicios, musculos, grupos, claves }
  let bloques = new Map();   // bloqueId → { b, diaId }
  let grupoId = null;
  let elecciones = {};       // elección habitual: bloqueId → ejercicioId
  let soloHoy = null;        // { fecha, mapa: bloqueId → ejercicioId }
  let registros = new Map(); // id → registro (todos los de la persona)
  let firmas = new Map();    // id → firma
  let syncPendiente = false; // Firestore tiene escrituras sin subir
  const borradores = new Map(); // id → { datos, timer }: lo tecleado aún sin guardar
  let fechaElegida = null;   // null = hoy (cambia sola a medianoche)
  let pestana = null;        // id del día o una pestaña fija (P_*)
  let vistaProgreso = ["ajustes", "grupo"].includes(almacen.leer(CLAVE_PROGRESO)) ? almacen.leer(CLAVE_PROGRESO) : "yo";
  const abiertas = new Set(); // bloques con la tarjeta abierta
  const consejosAbiertos = new Set(); // bloques con el consejo completo a la vista
  const verMas = new Set();   // bloques con "Ver más" desplegado
  const filtroEquipo = new Map(); // bloqueId → categoría del filtro de "Ver más"
  let favoritos = new Set();  // ejercicioId marcados con la estrella (perfil)
  let ficha = null;           // { bloqueId, ejId }: vista previa abierta
  let dialogo = null;         // <dialog> de la vista previa
  let fichaSinFoco = false;   // al cerrar la ficha, no devolver el foco (otro control lo toma)
  let detalle = null;         // ejercicioId con el detalle de Progreso abierto (F-16)
  let dialogoDet = null;      // <dialog> del detalle
  let nombreVisible = null;   // usuarios/{uid}.nombreVisible
  let borradorNombre = null;  // lo tecleado en Ajustes sin guardar (null = nada)
  let equipoNo = new Set();   // usuarios/{uid}.equipoNoDisponible (F-22)
  let pintado = false;        // ya se pintó la rutina por primera vez

  // Programa (H8): semana, fase, descarga, calentamiento y descanso.
  let fechaInicio = null;     // usuarios/{uid}.fechaInicio (null = sin confirmar: se usa la propuesta)
  const extras = new Map();   // id del registro → casillas agregadas con "+ serie" (descarga)
  let barraAbierta = false;   // barra "Semana N · fase" desplegada
  const calentAbierto = new Set(); // días con el calentamiento desplegado
  let autoDescanso = almacen.leer(CLAVE_AUTO, true) !== false;

  // Rutinas por persona (H8.1). La actual es contenido.rutina; aquí se guardan
  // también la recomendada, las del historial, las de los registros propios y
  // las de los miembros del grupo (para su nombre de día y sus días previstos).
  const rutinas = new Map();  // rutinaId → rutina
  const pedidas = new Set();  // rutinaId que se están leyendo o ya se leyeron
  let historial = [];         // usuarios/{uid}.historialRutinas
  let rutinaDlg = null;       // { modo: "previa" | "empezar", rutinaId, volver, origen }
  let dialogoRut = null;      // <dialog> de la vista previa y de "Empezar"
  let repintarRutinas = null; // repintado agrupado cuando llegan rutinas
  let pantalla = almacen.leer(CLAVE_PANTALLA, false) === true;

  // Migración de la v1.2 (H6). Las claves rutina-* solo se leen.
  const hayV1 = hayRegistrosV1(leerV1().log); // este teléfono tiene registros de la v1.2
  let migracionV1 = null;     // usuarios/{uid}.migracionV1 existe (null = aún no se sabe)
  let avisoV1Cerrado = almacen.leer(CLAVE_AVISO_V1) === true;
  let migrando = false;       // Ajustes muestra la pantalla "Traer mis datos de la v1.2"
  const mig = crearMigracion({
    usuario,
    contenido: () => contenido,
    grupoEfectivo: () => grupoEfectivo(),
    repintar: () => { if (pintado && activo && pestana === P_PROGRESO && migrando) repintarPanel(); },
    alCerrar: () => {
      migrando = false;
      repintarPanel();
      vista.querySelector('[data-accion="abrir-migracion"]')?.focus({ preventScroll: true });
    }
  });

  // Grupo (H5.1). `grupoId` (arriba) es el del perfil; `grupo` es el grupo
  // leído y solo se llena si la persona está en su lista de miembros.
  let grupo = null;           // undefined = cargando · null = sin grupo · objeto = mi grupo
  let escuchandoGrupoId = null;
  let pararGrupo = null, pararDatosGrupo = null;
  let grupoPendiente = false; // el grupo tiene escrituras sin subir
  let perfilesGrupo = new Map(); // uid → {nombre, nombreVisible, foto}
  let registrosGrupo = [];    // registros del grupo (los propios salen de `registros`)
  let datosGrupoListos = false;
  let perfilConfirmado = false; // el último perfil vino del servidor sin cambios pendientes
  const intentados = new Set(); // "id|grupoId" ya enviados (no se reintenta en esta sesión)
  let compararId = null;      // ejercicio elegido en "Comparar un ejercicio"
  let borradorGrupoNuevo = null, borradorGrupoNombre = null;
  let linkManual = null;      // link a la vista si no se pudo compartir ni copiar
  let revisandoInv = false;
  let enfocarCompartir = false;
  let ocupadoGrupo = false;   // creando o uniéndose: se ignoran toques repetidos

  const nombreGoogle = usuario.displayName || "";
  /** Nombre que se muestra: el visible (Ajustes) o el de Google. */
  const nombre = () => nombreVisible || nombreGoogle || usuario.email || "Sin nombre";
  const fecha = () => fechaElegida || hoyStr();

  // ---------- Piezas comunes ----------
  function avatarHTML() {
    return usuario.photoURL
      ? `<img class="avatar mini-av" src="${esc(usuario.photoURL)}" alt="" referrerpolicy="no-referrer" width="40" height="40">`
      : `<span class="avatar mini-av ini" aria-hidden="true">${esc(iniciales(nombre()))}</span>`;
  }

  /** Si una foto no carga, se muestran las iniciales (data-ini, o las propias). */
  function arreglarAvatar() {
    vista.querySelectorAll("img.avatar").forEach((av) => {
      av.onerror = () => {
        const s = Object.assign(document.createElement("span"), {
          className: "avatar mini-av ini", textContent: av.dataset.ini || iniciales(nombre())
        });
        s.setAttribute("aria-hidden", "true");
        av.replaceWith(s);
      };
    });
  }

  /** Cuenta en las pantallas sin pestañas (errores): para poder cerrar sesión. */
  function cuentaHTML() {
    return `<section class="cuenta" aria-label="Tu cuenta">
        ${avatarHTML()}
        <span class="cuenta-nombre">${esc(nombre())}</span>
        <span class="cuenta-btns">
          ${esAdmin ? `<a class="btn quiet" href="admin.html">Administración</a>` : ""}
          <button class="btn quiet" type="button" data-accion="salir">Cerrar sesión</button>
        </span>
      </section>`;
  }

  function pintar(html) {
    vista.innerHTML = html;
    vista.removeAttribute("aria-busy");
    arreglarAvatar();
  }

  function pintarMensaje(titulo, texto, { reintentar = false, admin = false } = {}) {
    pintar(`<section class="panel">
        <h3>${esc(titulo)}</h3>
        <p class="small">${esc(texto)}</p>
        ${reintentar || (admin && esAdmin) ? `<div class="btns col">
          ${reintentar ? `<button class="btn primary grande" type="button" data-accion="reintentar">Reintentar</button>` : ""}
          ${admin && esAdmin ? `<a class="btn grande" href="admin.html">Ir a Administración</a>` : ""}
        </div>` : ""}
      </section>` + cuentaHTML());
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

  // ---------- Programa (H8) ----------
  const programa = () => contenido?.programa || null;
  /** Ids de las fases de descarga (salen del programa, no están escritos aquí). */
  const descargaIds = () => idsDescarga(programa());
  /** Fecha de inicio propuesta: la del primer registro con series, si no hoy. */
  const propuesta = () => fechaPropuesta(registros.values(), hoyStr(), (r) => tipoDe(contenido.ejercicios.get(r.ejercicioId)));
  /** {n, fase} de una fecha, con la fecha de inicio guardada o la propuesta. */
  const faseEn = (f) => (programa() ? faseDeSesion(programa(), fechaInicio || propuesta(), f) : { n: null, fase: null });
  const faseSesion = () => faseEn(fecha());

  /** Casillas del bloque en la sesión: menos en descarga, más las agregadas con "+ serie". */
  function objetivoDe(b, fase = faseSesion().fase) {
    const base = casillasObjetivo(b, fase);
    if (!esDescarga(fase)) return base;
    return Math.min(Math.max(b.series || 1, base), base + (extras.get(idDe(b)) || 0));
  }

  /** "La vez pasada" para la sugerencia y el calentamiento: salta las sesiones de descarga. */
  const previoDe = (e, tipo) => vezPasada(registros.values(), e.id, fecha(), tipo, { descarga: descargaIds() });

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
    return lista.sort(porNivel);
  }

  /**
   * Último registro de ESTE bloque en una fecha anterior a la sesión (o null).
   * H8.1: si en esta rutina el bloque todavía no tiene registros (rutina
   * nueva), el último registro de OTRA rutina con un ejercicio que sirve para
   * el bloque (mismo patrón y músculo que alguna opción, como "Ver más").
   */
  function ultimoDe(b) {
    const masNuevo = (r, mejor) => !mejor || r.fecha > mejor.fecha || (r.fecha === mejor.fecha && (r._ms || 0) > (mejor._ms || 0));
    let mejor = null, otro = null, hayEnRutina = false;
    const claves = new Set(opcionesDe(b).map((o) => `${o.patron}|${o.musculoPrincipal}`));
    for (const r of registros.values()) {
      const deEsta = !r.rutinaId || r.rutinaId === contenido.rutinaId;
      if (deEsta && r.bloqueId === b.id) {
        hayEnRutina = true;
        if (r.fecha < fecha() && masNuevo(r, mejor)) mejor = r;
      } else if (!deEsta && r.fecha < fecha()) {
        const e = ejercicio(r.ejercicioId);
        if (e && claves.has(`${e.patron}|${e.musculoPrincipal}`) && masNuevo(r, otro)) otro = r;
      }
    }
    return mejor || (hayEnRutina ? null : otro);
  }

  /**
   * Opciones de la tarjeta abierta, en secciones y sin repetir ejercicios:
   *  rec    = Recomendados (bloque.opciones)
   *  ultimo = Último hecho: {e, fecha} si el último registro del bloque no es un recomendado
   *  favs   = Favoritos que sirven para el bloque (mismo criterio que "Ver más"),
   *           más la elección habitual y la de la sesión si no salieron arriba:
   *           así la elección nunca queda escondida en "Ver más".
   *  resto  = Ver más
   */
  function seccionesDe(b) {
    const hab = habitualDe(b);
    const e = hab ? usadoDe(b) : null;
    const rec = opcionesDe(b);
    const vistos = new Set(rec.map((o) => o.id));
    // Equipo de mi gimnasio (F-22): fuera de Recomendados se ocultan los
    // ejercicios con equipo no disponible, salvo la habitual y el de la sesión.
    const visible = (x) => x.id === hab?.id || x.id === e?.id || equipoDisponible(x, equipoNo);
    const u = ultimoDe(b);
    const ue = u && !vistos.has(u.ejercicioId) ? ejercicio(u.ejercicioId) : null;
    const ultimo = ue && visible(ue) ? { e: ue, fecha: u.fecha } : null;
    if (ultimo) vistos.add(ue.id);
    const pool = alternativasDe(b, vistos).filter(visible);
    const favs = pool.filter((x) => favoritos.has(x.id));
    for (const x of [hab, e]) if (x && !vistos.has(x.id) && !favs.some((f) => f.id === x.id)) favs.push(x);
    favs.sort(porNivel);
    favs.forEach((x) => vistos.add(x.id));
    const resto = pool.filter((x) => !vistos.has(x.id));
    return { hab, e, rec, ultimo, favs, resto };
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

  /** Estrella de favorito (no elige el ejercicio). */
  function estrellaHTML(b, x, conTexto = false) {
    const on = favoritos.has(x.id);
    return `<button class="fav${on ? " on" : ""}${conTexto ? " btn" : ""}" type="button" data-fav="${esc(b.id)}" data-ej="${esc(x.id)}"
        aria-pressed="${on}" aria-label="Marcar como favorito: ${esc(x.nombre)}"><span class="estrella" aria-hidden="true">${on ? "★" : "☆"}</span>${conTexto ? "Favorito" : ""}</button>`;
  }

  /** Etiquetas pequeñas: nivel y "Unilateral" (y otras que se pasen antes). */
  function etiquetasHTML(x, ...antes) {
    return [...antes, NIVEL[x.nivel], x.lateralidad === "unilateral" ? "Unilateral" : null].filter(Boolean)
      .map((t) => `<span class="tag">${esc(t)}</span>`).join("");
  }

  /** Recomendados: toda la fila es el círculo (elige directo), más "Solo hoy" y la estrella. */
  function opcionHTML(b, o, hab, usado) {
    const ko = discoDe(o.equipo), marcada = o.id === hab.id;
    const hoyActivo = o.id === usado.id && usado.id !== hab.id;
    const noDisp = !equipoDisponible(o, equipoNo); // se ve atenuada, pero no se oculta
    return `<li class="opt-fila${noDisp ? " no-disp" : ""}">
        <button class="opt" type="button" role="radio" aria-checked="${marcada}" tabindex="${marcada ? 0 : -1}"
          data-usar="${esc(b.id)}" data-ej="${esc(o.id)}">
          <span class="radio k-${ko}">${ICON_CHECK}</span>
          <span class="body">
            <span class="name">${esc(o.nombre)}</span>
            <span class="type k-${ko}">${esc(etiquetaEquipo(o.equipo))}</span>
            ${noDisp ? `<span class="tag nd">No disponible en tu gimnasio</span>` : ""}
          </span>
        </button>
        ${marcada ? "<span></span>" : `<button class="hoy-btn${hoyActivo ? " on" : ""}" type="button" data-solohoy="${esc(b.id)}" data-ej="${esc(o.id)}"
          aria-pressed="${hoyActivo}" aria-label="${esc(etiquetaHoy())}: ${esc(o.nombre)}">${esc(etiquetaHoy())}</button>`}
        ${estrellaHTML(b, o)}
      </li>`;
  }

  /**
   * Último hecho, Favoritos y Ver más: el círculo elige directo, el nombre
   * abre la vista previa (sin elegir) y la estrella marca el favorito.
   */
  function filaHTML(b, x, hab, usado, fechaTag = null) {
    const k = discoDe(x.equipo), marcada = x.id === hab.id;
    const hoyActivo = x.id === usado.id && usado.id !== hab.id;
    return `<li class="fila-x">
        <button class="opt-radio" type="button" role="radio" aria-checked="${marcada}" tabindex="${marcada ? 0 : -1}"
          aria-label="${esc(x.nombre)}" data-usar="${esc(b.id)}" data-ej="${esc(x.id)}"><span class="radio k-${k}">${ICON_CHECK}</span></button>
        <button class="opt-nombre" type="button" data-ficha="${esc(b.id)}" data-ej="${esc(x.id)}" aria-haspopup="dialog">
          <span class="name">${esc(x.nombre)}</span>
          <span class="alt-meta"><span class="type k-${k}">${esc(etiquetaEquipo(x.equipo))}</span>${hoyActivo ? `<span class="tag hoy">${esc(etiquetaHoy())}</span>` : ""}${etiquetasHTML(x, fechaTag)}</span>
        </button>
        ${estrellaHTML(b, x)}
      </li>`;
  }

  /** "Ver más": chips de equipo, lista filtrada y el número que se ve. */
  function verMasHTML(b, resto, hab, usado) {
    if (!resto.length) return "";
    const cuenta = {};
    resto.forEach((x) => { const c = categoriaDe(x.equipo); cuenta[c] = (cuenta[c] || 0) + 1; });
    const pedido = filtroEquipo.get(b.id) || "todos";
    const filtro = cuenta[pedido] ? pedido : "todos"; // si el filtro quedó vacío, vuelve a Todos
    const visibles = filtro === "todos" ? resto : resto.filter((x) => categoriaDe(x.equipo) === filtro);
    if (!verMas.has(b.id)) {
      return `<button class="btn vermas" type="button" data-vermas="${esc(b.id)}" aria-expanded="false">Ver más (${visibles.length})</button>`;
    }
    const usados = FILTROS.filter((f) => f.id === "todos" || cuenta[f.id]);
    const chips = usados.length > 2
      ? `<div class="chips" role="group" aria-label="Filtrar por equipo">${usados.map((f) => {
          const n = f.id === "todos" ? resto.length : cuenta[f.id];
          return `<button class="chip-f" type="button" data-filtro="${esc(b.id)}" data-valor="${f.id}" aria-pressed="${f.id === filtro}">${esc(f.txt)} <span class="n">${n}</span></button>`;
        }).join("")}</div>`
      : "";
    return `<div class="vm">
        <h4 class="sec">Más alternativas (${visibles.length})</h4>
        ${chips}
        <ul class="opts">${visibles.map((x) => filaHTML(b, x, hab, usado)).join("")}</ul>
        <button class="btn quiet vermas" type="button" data-vermas="${esc(b.id)}" aria-expanded="true">Ver menos</button>
      </div>`;
  }

  function tarjetaHTML(b, i) {
    const { hab, e, rec, ultimo, favs, resto } = seccionesDe(b);
    const tipo = e ? tipoDe(e) : null;
    const previo = e ? previoDe(e, tipo) : null;
    const { fase } = faseSesion();
    const idc = `tc-${esc(b.id)}`;
    const total = rec.length + (ultimo ? 1 : 0) + favs.length + resto.length;
    const cambiable = !!e && total > 1;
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
            ${b.descanso ? (e && segundosDescanso(b.descanso)
              ? `<button class="desc-btn" type="button" data-accion="iniciar-descanso" data-bloque-id="${esc(b.id)}" aria-label="Iniciar descanso de ${esc(b.descanso)}"><span class="lbl">Descanso</span> <b>${esc(b.descanso)}</b><span class="play" aria-hidden="true">▶</span></button>`
              : `<span><span class="lbl">Descanso</span> <b>${esc(b.descanso)}</b></span>`) : ""}
          </span>
          ${i === 1 ? serieLigeraHTML(serieLigeraDe(b, e, previo)) : ""}
          ${b.nota ? `<span class="note">${esc(b.nota)}</span>` : ""}
          ${info}
        </div>
      </div>`;

    const opciones = cambiable ? `
      <div class="slot-c" id="${idc}" ${abierta ? "" : "hidden"}>
        ${detallesHTML(e)}
        <div class="secciones" role="radiogroup" aria-label="Ejercicio de ${esc(b.nombre)}">
          ${rec.length ? `<h4 class="sec">Recomendados</h4>
          <ul class="opts">${rec.map((o) => opcionHTML(b, o, hab, e)).join("")}</ul>` : ""}
          ${ultimo ? `<h4 class="sec">Último hecho</h4>
          <ul class="opts">${filaHTML(b, ultimo.e, hab, e, fechaCorta(ultimo.fecha))}</ul>` : ""}
          ${favs.length ? `<h4 class="sec">Favoritos</h4>
          <ul class="opts">${favs.map((x) => filaHTML(b, x, hab, e)).join("")}</ul>` : ""}
          ${verMasHTML(b, resto, hab, e)}
        </div>
      </div>` : "";

    let registro = "";
    if (e) {
      const r = registroDe(b);
      const bAntes = previo ? bloques.get(previo.bloqueId)?.b : null;
      const desc = esDescarga(fase);
      const objetivo = objetivoDe(b, fase);
      registro = registroHTML({
        b, e, tipo,
        series: r?.series || [],
        previo,
        rangoAntes: bAntes ? { lo: bAntes.repsMin, hi: bAntes.repsMax } : null,
        objetivo, rpe: rpeDe(fase), descarga: desc,
        masSerie: desc && objetivo < (b.series || 1)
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

  /**
   * Serie ligera del SEGUNDO bloque si trabaja otro grupo muscular que el
   * primero (solo tipoRegistro peso). Devuelve los pasos o null.
   */
  function serieLigeraDe(b, e, previo) {
    const pasos = programa()?.calentamiento?.aproximacion?.musculoDistinto;
    if (!e || tipoDe(e) !== "peso" || !Array.isArray(pasos) || !pasos.length) return null;
    const dia = contenido.rutina.dias.find((d) => d.id === bloques.get(b.id)?.diaId);
    const primero = dia?.bloques?.[0];
    if (!primero || primero.id === b.id || !primero.grupo || !b.grupo || primero.grupo === b.grupo) return null;
    return aproximacion(pasos, previo ? kgTrabajo(previo.series) : 0, e.incrementoKg);
  }

  /** Calentamiento del día: general, movilidad y aproximación del primer bloque. */
  function calentamientoDia(dia) {
    const cal = programa()?.calentamiento;
    if (!cal) return "";
    const b0 = (dia.bloques || [])[0];
    const e0 = b0 ? usadoDe(b0) : null;
    let aprox = null;
    const pasos = cal.aproximacion?.primerEjercicio;
    if (e0 && tipoDe(e0) === "peso" && Array.isArray(pasos) && pasos.length) {
      const prev = previoDe(e0, "peso");
      const kg = prev ? kgTrabajo(prev.series) : 0;
      aprox = { nombre: e0.nombre, pasos: aproximacion(pasos, kg, e0.incrementoKg), sinHistorial: !(kg > 0) };
    }
    return calentamientoHTML({ cal, tipoDia: dia.calentamiento, aprox, abierto: calentAbierto.has(dia.id), diaId: dia.id });
  }

  /** Aviso discreto (H8): confirmar una vez la fecha de inicio del programa. */
  function avisoInicio() {
    return programa() && !fechaInicio ? avisoInicioHTML(propuesta(), hoyStr()) : "";
  }

  function diaHTML() {
    const { rutina } = contenido;
    const dia = rutina.dias.find((d) => d.id === pestana) || rutina.dias[0];
    const esHoy = diaDeHoy(rutina) === dia.id;
    const lista = dia.bloques || [];
    const { n, fase } = faseSesion();
    return `
      ${avisoRutinaHTML()}
      ${barraProgramaHTML({ n, fase, abierta: barraAbierta })}
      <section class="dayhead">
        <div class="eyebrow">${esc(rutina.nombre || "")}${esHoy ? ` · <span class="hoy">Hoy</span>` : ""}</div>
        <h2>${esc(dia.nombre)}</h2>
        ${dia.desc ? `<p>${esc(dia.desc)}</p>` : ""}
        ${dia.tiempo ? `<p class="small">≈ ${esc(dia.tiempo)}</p>` : ""}
      </section>
      ${avisoInicio()}
      ${avisoV1HTML()}
      ${sesionHTML({ fecha: fecha(), hoy: hoyStr(), sync: syncActual() })}
      ${avisoDescargaHTML(fase)}
      ${calentamientoDia(dia)}
      <div class="slots">${lista.length ? lista.map(tarjetaHTML).join("") : `<p class="small">Este día no tiene ejercicios.</p>`}</div>
      ${dia.cardio ? `<div class="cardio"><b>Cardio:</b> ${esc(dia.cardio)}</div>` : ""}`;
  }

  // ---------- Rutinas por persona (H8.1) ----------
  const rutinaDeId = (id) => (id === contenido?.rutinaId ? contenido.rutina : rutinas.get(id) || null);
  /** La recomendada (cargada) si es distinta de la actual; si no, null. */
  const recomendadaDistinta = () => {
    const id = contenido?.recomendada;
    return id && id !== contenido.rutinaId ? rutinas.get(id) || null : null;
  };

  /**
   * Arriba de la vista de día: la tarjeta "Rutina nueva" o, si no hay, el
   * aviso de fin de bloque (si la semana del programa pasó las semanas de la rutina).
   */
  function avisoRutinaHTML() {
    const hoy = hoyStr();
    const rec = recomendadaDistinta();
    const oculta = almacen.leer(CLAVE_AHORA_NO);
    if (rutinaNuevaPendiente({ recomendada: contenido.recomendada, actualId: contenido.rutinaId, rutina: rec, hoy, oculta })) {
      return tarjetaRutinaNuevaHTML(rec);
    }
    // Hay una nueva oculta con "Ahora no": el aviso de fin de bloque diría lo contrario.
    if (rec && disponible(rec, hoy) && ocultaHoy(oculta, rec.id, hoy)) return "";
    return programa() && finDeBloque(faseEn(hoy).n, contenido.rutina.semanas) ? finBloqueHTML(contenido.rutina.semanas) : "";
  }

  /** Lee una rutina (primero la caché) y la guarda; al llegar, repinta una sola vez. */
  function asegurarRutina(id, { servidor = false } = {}) {
    if (!id || typeof id !== "string" || (!servidor && (pedidas.has(id) || id === contenido?.rutinaId))) return;
    pedidas.add(id);
    leerRutina(id, servidor ? { servidor: true } : undefined).then((r) => {
      if (!activo || !r) return;
      rutinas.set(id, r);
      if (repintarRutinas) return;
      repintarRutinas = setTimeout(() => {
        repintarRutinas = null;
        if (activo && pintado && contenido?.rutina) repintarPanel();
      }, 50);
    }).catch(() => { pedidas.delete(id); }); // sin señal y sin caché: se reintenta con "online"
  }

  /** Rutinas que hacen falta: recomendada, historial, registros propios y miembros del grupo. */
  function asegurarRutinas() {
    if (!contenido) return;
    asegurarRutina(contenido.recomendada);
    historial.forEach((h) => asegurarRutina(h.rutinaId));
    for (const r of registros.values()) asegurarRutina(r.rutinaId);
    for (const p of perfilesGrupo.values()) asegurarRutina(p.rutinaId);
  }

  /** Aviso discreto (H6): registros de la v1.2 en este teléfono que aún no se trajeron. */
  function avisoV1HTML() {
    if (!hayV1 || migracionV1 !== false || avisoV1Cerrado) return "";
    return `<div class="aviso-v1" role="note">
        <span>Tienes registros de la v1.2 en este teléfono</span>
        <button class="btn" type="button" data-accion="ir-migracion">Traer</button>
        <button class="cerrar-x" type="button" data-accion="cerrar-aviso-v1" aria-label="Cerrar aviso">×</button>
      </div>`;
  }

  // ---------- Pestañas fijas: Progreso, Por músculo y Claves ----------
  /** Datos de Progreso → Yo (se calculan al pintar: son pocos registros). */
  const progreso = () => progresoDe({
    registros: registros.values(), ejercicios: contenido.ejercicios, rutina: contenido.rutina, hoy: hoyStr(),
    descarga: descargaIds()
  });

  /** ¿Se muestra la opción Grupo? (con grupo, o mientras se lee el del perfil) */
  const conGrupo = () => !!grupo || (grupo === undefined && !!escuchandoGrupoId);

  /** Miembros del grupo (solo los de grupo.miembros), con el nombre y la foto propios al día. */
  const miembros = () => (grupo
    ? miembrosDe({ grupo, perfiles: perfilesGrupo, uid: usuario.uid, propio: { nombre: nombre(), foto: usuario.photoURL || "" } })
    : []);

  /** uid → registros: los propios (con lo pendiente) y los de los demás miembros. */
  function registrosPorUid(ms) {
    const ids = new Set(ms.map((m) => m.uid));
    const m = new Map([[usuario.uid, [...registros.values()]]]);
    for (const r of registrosGrupo) {
      if (!r?.uid || r.uid === usuario.uid || !ids.has(r.uid)) continue;
      if (!m.has(r.uid)) m.set(r.uid, []);
      m.get(r.uid).push(r);
    }
    return m;
  }

  function grupoVistaHTML() {
    if (!grupo) {
      return `<section class="panel"><p class="small">${navigator.onLine ? "Cargando tu grupo…" : "Sin señal: no se pudo leer tu grupo. Se verá al volver la conexión."}</p></section>`;
    }
    const hoy = hoyStr();
    const ms = miembros();
    const porUid = registrosPorUid(ms);
    const { ejercicios } = contenido;
    // H8.1: los días previstos de cada miembro salen de SU rutina.
    const rutinaDe = (uid) => (uid === usuario.uid ? contenido.rutina : rutinaDeId(perfilesGrupo.get(uid)?.rutinaId));
    const resumenes = new Map();
    for (const m of ms) {
      if (m.esYo || datosGrupoListos) resumenes.set(m.uid, resumenMiembro({ registros: porUid.get(m.uid) || [], ejercicios, rutina: rutinaDe(m.uid), hoy, descarga: descargaIds() }));
    }
    const opciones = ejerciciosDelGrupo(porUid, ejercicios);
    const cid = opciones.some((o) => o.id === compararId) ? compararId : null;
    const comparacion = cid ? compararEjercicio({ ejercicioId: cid, miembros: ms, registrosPorUid: porUid, ejercicios, hoy, descarga: descargaIds() }) : null;
    return grupoHTML({
      grupo, miembros: ms, resumenes, cargando: !datosGrupoListos, rutinaDe, hoy, semana: semanaDe(hoy),
      opciones, compararId: cid, comparacion
    });
  }

  /** Ajustes → Mi rutina (H8.1). */
  function miRutinaAjustes() {
    const rec = recomendadaDistinta();
    return miRutinaHTML({
      actual: contenido.rutina, fechaInicio, propuesta: propuesta(), n: faseEn(hoyStr()).n,
      recomendada: rec, disponibleRec: !!rec && disponible(rec, hoyStr()),
      anteriores: anteriores(historial, contenido.rutinaId), rutinas
    });
  }

  function grupoAjustes() {
    return grupoAjustesHTML({
      grupo, sinSenal: !navigator.onLine, miembros: miembros(),
      campoNuevo: borradorGrupoNuevo ?? "", campoNombre: borradorGrupoNombre ?? grupo?.nombre ?? "", link: linkManual
    });
  }

  function progresoHTML() {
    const { rutina } = contenido;
    const vg = conGrupo();
    const v = vistaProgreso === "grupo" && !vg ? "yo" : vistaProgreso;
    let cuerpo;
    if (v === "ajustes" && migrando) {
      cuerpo = mig.html();
    } else if (v === "ajustes") {
      cuerpo = ajustesHTML({
        nombreCampo: borradorNombre ?? nombreVisible ?? "", nombreGoogle, nombre: nombre(), equipoNo,
        usuario, esAdmin, version: VERSION, avatar: avatarHTML(), grupo: grupoAjustes(), migrado: migracionV1 === true,
        miRutina: miRutinaAjustes(),
        programa: ajustesProgramaHTML({
          programa: programa(), fechaInicio, propuesta: propuesta(), hoyFase: faseEn(hoyStr()), hoy: hoyStr(),
          auto: autoDescanso, pantalla, hayWakeLock: descanso.hayWakeLock()
        })
      });
    } else if (v === "grupo") {
      cuerpo = grupoVistaHTML();
    } else {
      const d = rutina.dias.find((x) => x.id === (diaDeHoy(rutina) || rutina.dias[0].id));
      cuerpo = yoHTML({ p: progreso(), rutina, hoy: hoyStr(), irA: d ? { id: d.id, txt: d.corto || d.nombre } : null });
    }
    return progresoCabeza(v, vg) + cuerpo;
  }

  /** Lo que va debajo de las pestañas. */
  function panelHTML() {
    const fija = (html) => `<div class="pfija">${html}</div>`;
    if (pestana === P_PROGRESO) return fija(progresoHTML());
    if (pestana === P_MUSCULOS) {
      return fija(musculosHTML({ rutina: contenido.rutina, grupos: contenido.grupos || [], musculos: contenido.musculos, habitualDe }));
    }
    if (pestana === P_CLAVES) return fija(clavesHTML(contenido.claves, programa()));
    return diaHTML();
  }

  function pestanasHTML() {
    const tab = (id, html, extra = "") =>
      `<button class="tab${extra}" type="button" role="tab" data-pestana="${esc(id)}" aria-selected="${id === pestana}" aria-controls="panel">${html}</button>`;
    return contenido.rutina.dias.map((d, i) => tab(d.id, `<small>D${i + 1}</small>${esc(d.corto || d.nombre)}`)).join("") +
      FIJAS.map((f) => tab(f.id, esc(f.txt), " fija")).join("");
  }

  function pintarRutina() {
    pintar(`<div class="rutina">
        <nav class="tabs" aria-label="Secciones"><div class="tabrow" role="tablist">${pestanasHTML()}</div></nav>
        <div id="panel" role="tabpanel">${panelHTML()}</div>
      </div>`);
    centrarPestana();
  }

  /**
   * Repinta solo el panel de la pestaña (las pestañas y el scroll se quedan
   * como están). Si un control tenía el foco (casilla del registro, estrella,
   * chip, círculo, campo o casilla de Ajustes…), se vuelve a encontrar por su
   * id o sus data-* y recupera el foco (y el cursor, si es un campo de texto).
   * `enfocar` = bloque cuyo control recibe el foco: la opción marcada si la
   * tarjeta está abierta; si no, el botón de la tarjeta.
   */
  function repintarPanel(enfocar) {
    const caja = vista.querySelector("#panel");
    if (!caja) return pintarRutina();
    const a = document.activeElement;
    let selector = null, cursor = null;
    if (a && caja.contains(a) && (a.tagName === "BUTTON" || a.tagName === "INPUT" || a.tagName === "SELECT")) {
      if (a.id) selector = "#" + CSS.escape(a.id);
      else if (Object.keys(a.dataset).length) {
        selector = a.tagName.toLowerCase() + Object.entries(a.dataset).map(([k, v]) =>
          `[data-${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}="${CSS.escape(v)}"]`).join("");
      }
      if (a.tagName === "INPUT" && a.type === "text") cursor = [a.selectionStart, a.selectionEnd];
    }
    caja.innerHTML = panelHTML();
    arreglarAvatar();
    pintarFicha();
    pintarDetalle();
    if (selector && !enfocar) {
      const el = caja.querySelector(selector);
      el?.focus({ preventScroll: true });
      if (el && cursor) try { el.setSelectionRange(cursor[0], cursor[1]); } catch { /* sin cursor */ }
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
      uid: usuario.uid, grupoId: grupoEfectivo(), fecha: fecha(), rutinaId: contenido.rutinaId,
      diaId: bloques.get(b.id)?.diaId ?? null, bloqueId: b.id,
      ejercicioId: e?.id ?? null, soloHoy: !!(e && hab && e.id !== hab.id), fase: faseSesion().fase?.id ?? null, series: []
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
    // Siempre con el grupo actual (H5.1), también al editar un registro viejo.
    // H8: y con la fase del programa de esa fecha (id o null).
    const final = { ...limpio, grupoId: grupoEfectivo(), fase: faseEn(datos.fecha).fase?.id ?? null, series };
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
      const n = seriesValidas(datos.series, tipo).length, total = objetivoDe(b);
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

  /** Marca o desmarca un favorito (copia local inmediata; Firestore sin esperar). */
  function fijarFavorito(ejId, si) {
    if (favoritos.has(ejId) === si) return;
    favoritos = new Set(favoritos);
    si ? favoritos.add(ejId) : favoritos.delete(ejId);
    marcarFavorito(usuario.uid, ejId, si);
  }

  /**
   * Foto del estado de un bloque, para "Deshacer". `favEj` = ejercicio que el
   * cambio puede agregar a favoritos (para quitarlo si se deshace).
   */
  function estadoDe(b, favEj = null) {
    const r = registroDe(b);
    return {
      hab: elecciones[b.id] ?? null, solo: soloHoyId(b.id), reg: r ? { ej: r.ejercicioId, solo: !!r.soloHoy } : null,
      favNuevo: favEj && !favoritos.has(favEj) ? favEj : null
    };
  }

  function restaurar(b, st) {
    consejosAbiertos.delete(b.id);
    fijarHabitual(b.id, st.hab);
    fijarSoloHoy(b.id, st.solo);
    if (st.reg) moverRegistro(b, st.reg.ej, st.reg.solo);
    if (st.favNuevo) fijarFavorito(st.favNuevo, false);
    repintarPanel(b.id);
  }

  function cambio(b, texto, hacer, favEj = null) {
    const antes = estadoDe(b, favEj);
    consejosAbiertos.delete(b.id); // ejercicio nuevo: el consejo vuelve a 2 líneas
    hacer();
    repintarPanel(b.id);
    aviso(texto, { accion: "Deshacer", alTocar: () => restaurar(b, antes) });
  }

  /**
   * Círculo o "Siempre": nueva elección habitual (y se quita el "solo hoy" del
   * bloque). La elegida pasa a favoritos, para que no se pierda si después se
   * cambia a otra.
   */
  function elegirHabitual(bloqueId, ejId) {
    const b = bloques.get(bloqueId)?.b, e = ejercicio(ejId);
    if (!b || !e) return;
    if (habitualDe(b)?.id === ejId && usadoDe(b)?.id === ejId) return; // ya está en uso
    cambio(b, `Cambiaste a ${e.nombre}`, () => {
      fijarHabitual(bloqueId, ejId);
      fijarSoloHoy(bloqueId, null);
      moverRegistro(b, ejId, false);
      fijarFavorito(ejId, true);
    }, ejId);
  }

  /** "Solo hoy": cambia el ejercicio de esta sesión sin tocar la habitual ni los favoritos. */
  function usarSoloHoy(bloqueId, ejId) {
    const b = bloques.get(bloqueId)?.b, e = ejercicio(ejId);
    if (!b || !e) return;
    const hab = habitualDe(b);
    if (hab?.id === ejId) return usadoDe(b)?.id === ejId ? undefined : volver(bloqueId);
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

  /** Estrella: solo cambia el favorito. El foco vuelve a la misma estrella. */
  function alternarFavorito(bloqueId, ejId, enFicha) {
    const e = contenido.ejercicios.get(ejId);
    if (!e) return;
    const si = !favoritos.has(ejId);
    const enfocarEstrella = () => {
      if (enFicha) return;
      const art = vista.querySelector(`[data-bloque="${CSS.escape(bloqueId)}"]`);
      (art?.querySelector(`[data-fav][data-ej="${CSS.escape(ejId)}"]`) || art?.querySelector(".vermas") ||
        art?.querySelector("button.slot-abrir"))?.focus({ preventScroll: true });
    };
    fijarFavorito(ejId, si);
    repintarPanel();
    enfocarEstrella();
    if (!enFicha) {
      aviso(si ? `Agregaste ${e.nombre} a favoritos` : `Quitaste ${e.nombre} de favoritos`, {
        accion: "Deshacer",
        alTocar: () => { fijarFavorito(ejId, !si); repintarPanel(); enfocarEstrella(); }
      });
    }
  }

  // ---------- Vista previa (ficha) ----------
  function fichaHTML(b, x) {
    const hab = habitualDe(b), usado = usadoDe(b);
    const k = discoDe(x.equipo);
    const esHab = hab?.id === x.id, hoyActivo = usado?.id === x.id && !esHab;
    const mapa = mapaDe(x);
    const mini = x.media?.miniatura;
    const sec = (x.musculosSecundarios || []).map((id) => nombreMusculo(id).toLocaleLowerCase("es")).join(", ");
    const tipo = tipoDe(x);
    const prev = vezPasada(registros.values(), x.id, fecha(), tipo);
    return `<div class="ficha-c">
        <div class="eyebrow">${esc(b.nombre)}</div>
        <h3 id="ficha-t" tabindex="-1">${esc(x.nombre)}</h3>
        <div class="alt-meta"><span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(x.equipo))}</span>${etiquetasHTML(x)}</div>
        ${mini || mapa ? `<div class="ficha-vis">
          ${mini ? `<div class="mini"><img src="${esc(mini)}" alt="" loading="lazy"></div>` : ""}
          ${mapa || ""}
        </div>` : ""}
        <p class="musc"><span class="lbl">Principal:</span> ${esc(nombreMusculo(x.musculoPrincipal))}</p>
        ${sec ? `<p class="musc"><span class="lbl">Secundarios:</span> ${esc(sec)}</p>` : ""}
        ${x.consejo ? `<p class="ficha-tip">${esc(x.consejo)}</p>` : ""}
        <div class="links">
          <a href="${yt(x.nombre)}" target="_blank" rel="noopener">${ICON_PLAY}Video</a>
          <a href="${img(x.nombre)}" target="_blank" rel="noopener">${ICON_IMG}Imágenes</a>
        </div>
        ${prev ? `<p class="prev">La vez pasada (${esc(fechaCorta(prev.fecha))}): <b>${esc(textoSeries(prev.series, tipo))}</b></p>` : ""}
        <div class="ficha-b">
          ${esHab
            ? `<span class="chip ok">Es tu elección habitual</span>`
            : `<button class="btn primary" type="button" data-siempre="${esc(b.id)}" data-ej="${esc(x.id)}">Siempre</button>
               <button class="btn${hoyActivo ? " on" : ""}" type="button" data-solohoy="${esc(b.id)}" data-ej="${esc(x.id)}" aria-pressed="${hoyActivo}">${esc(etiquetaHoy())}</button>`}
          ${estrellaHTML(b, x, true)}
          <button class="btn quiet" type="button" data-cerrar>Cerrar</button>
        </div>
      </div>`;
  }

  /** Repinta la ficha abierta (si cambió algo) sin perder el foco. */
  function pintarFicha() {
    if (!ficha || !dialogo) return;
    const b = bloques.get(ficha.bloqueId)?.b, x = contenido?.ejercicios.get(ficha.ejId);
    if (!b || !x) return cerrarFicha();
    const a = document.activeElement;
    const clave = dialogo.contains(a)
      ? (a.dataset.fav ? "[data-fav]" : a.dataset.siempre ? "[data-siempre]" : a.dataset.solohoy ? "[data-solohoy]" : a.hasAttribute("data-cerrar") ? "[data-cerrar]" : null)
      : null;
    dialogo.innerHTML = fichaHTML(b, x);
    if (clave) (dialogo.querySelector(clave) || dialogo.querySelector("#ficha-t"))?.focus({ preventScroll: true });
  }

  function abrirFicha(bloqueId, ejId) {
    if (!bloques.has(bloqueId) || !contenido.ejercicios.get(ejId)) return;
    if (!dialogo) {
      dialogo = document.createElement("dialog");
      dialogo.className = "ficha";
      dialogo.setAttribute("aria-labelledby", "ficha-t");
      document.body.appendChild(dialogo);
      dialogo.addEventListener("click", (ev) => {
        if (ev.target === dialogo) return cerrarFicha(); // toque fuera de la hoja
        alClic(ev);
      }, senal);
      dialogo.addEventListener("close", alCerrarFicha, senal);
    }
    ficha = { bloqueId, ejId };
    pintarFicha();
    if (!dialogo.open) dialogo.showModal();
    dialogo.querySelector("#ficha-t")?.focus({ preventScroll: true });
  }

  /** Cierra la ficha. sinFoco = otro control toma el foco (p. ej. tras "Siempre"). */
  function cerrarFicha(sinFoco = false) {
    fichaSinFoco = sinFoco;
    if (dialogo?.open) dialogo.close();
    else alCerrarFicha();
  }

  /** Al cerrar (botón, Esc o toque fuera): el foco vuelve al nombre que la abrió. */
  function alCerrarFicha() {
    const f = ficha;
    ficha = null;
    if (dialogo) dialogo.innerHTML = "";
    if (fichaSinFoco || !f) { fichaSinFoco = false; return; }
    const art = vista.querySelector(`[data-bloque="${CSS.escape(f.bloqueId)}"]`);
    (art?.querySelector(`[data-ficha][data-ej="${CSS.escape(f.ejId)}"]`) || art?.querySelector(".vermas") ||
      art?.querySelector("button.slot-abrir"))?.focus({ preventScroll: true });
  }

  // ---------- Detalle de un ejercicio en Progreso (F-16) ----------
  /** Nombre de la fase de descarga de una sesión (de config/programa). */
  function nombreFase(s) {
    const ids = descargaIds();
    const id = s.registros.find((r) => ids.has(r.fase))?.fase;
    const f = (programa()?.fases || []).find((x) => x.id === id);
    return f?.nombre || id || "";
  }

  /** Repinta el detalle abierto (p. ej. si llegó un registro nuevo). */
  function pintarDetalle() {
    if (!detalle || !dialogoDet || !contenido?.rutina) return;
    const t = progreso().tarjetas.find((x) => x.id === detalle);
    if (!t) return cerrarDetalle();
    const enCerrar = document.activeElement?.hasAttribute?.("data-cerrar") && dialogoDet.contains(document.activeElement);
    dialogoDet.innerHTML = detalleHTML({ t, rutina: contenido.rutina, rutinas, hoy: hoyStr(), nombreFase });
    if (enCerrar) dialogoDet.querySelector("[data-cerrar]")?.focus({ preventScroll: true });
  }

  function abrirDetalle(ejId) {
    if (!dialogoDet) {
      dialogoDet = document.createElement("dialog");
      dialogoDet.className = "ficha detalle";
      dialogoDet.setAttribute("aria-labelledby", "det-t");
      document.body.appendChild(dialogoDet);
      dialogoDet.addEventListener("click", (ev) => {
        if (ev.target === dialogoDet) return cerrarDetalle(); // toque fuera de la hoja
        alClic(ev);
      }, senal);
      dialogoDet.addEventListener("close", alCerrarDetalle, senal);
    }
    detalle = ejId;
    pintarDetalle();
    if (!detalle) return;
    if (!dialogoDet.open) dialogoDet.showModal();
    dialogoDet.scrollTop = 0;
    dialogoDet.querySelector("#det-t")?.focus({ preventScroll: true });
  }

  function cerrarDetalle() {
    if (dialogoDet?.open) dialogoDet.close();
    else alCerrarDetalle();
  }

  /** Al cerrar (botón, Esc, atrás o toque fuera): el foco vuelve a la tarjeta. */
  function alCerrarDetalle() {
    const id = detalle;
    detalle = null;
    if (dialogoDet) dialogoDet.innerHTML = "";
    if (id) vista.querySelector(`[data-detalle="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  // ---------- Ajustes ----------
  function guardarNombre() {
    const campo = vista.querySelector("#nombre-visible");
    const v = String(campo ? campo.value : borradorNombre ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    borradorNombre = null;
    if ((nombreVisible || "") !== v) {
      nombreVisible = v || null;
      guardarNombreVisible(usuario.uid, v);
    }
    repintarPanel();
    aviso(v ? `Tu nombre: ${v}` : `Se usa el nombre de tu cuenta de Google${nombreGoogle ? ` (${nombreGoogle})` : ""}`);
  }

  /** Casilla de equipo: marcada = disponible. Se guarda al instante. */
  function fijarEquipo(eq, disponible) {
    if (equipoNo.has(eq) === !disponible) return;
    equipoNo = new Set(equipoNo);
    disponible ? equipoNo.delete(eq) : equipoNo.add(eq);
    marcarEquipo(usuario.uid, eq, !disponible);
  }

  // ---------- Grupo (H5.1) ----------
  /**
   * grupoId que llevan los registros: el del grupo solo si la app confirmó que
   * la persona está en sus miembros; si no, null. (Las reglas rechazan un
   * grupoId de un grupo del que no se es miembro, y la serie se perdería.)
   */
  const grupoEfectivo = () => (grupo ? grupo.id : null);

  /** Repinta si se está viendo Progreso (ahí están Grupo y Ajustes). */
  function repintarGrupo() {
    if (!(pintado && activo && contenido?.rutina && pestana === P_PROGRESO)) return;
    repintarPanel();
    // Tras crear un grupo, el foco pasa a "Compartir link" en cuanto aparece.
    if (enfocarCompartir && grupo) {
      enfocarCompartir = false;
      vista.querySelector('[data-accion="compartir-grupo"]')?.focus({ preventScroll: true });
    }
  }

  function pararDatos() {
    pararDatosGrupo?.();
    pararDatosGrupo = null;
  }

  /** Corta todas las escuchas del grupo y olvida sus datos. */
  function pararGrupoTodo() {
    pararGrupo?.();
    pararGrupo = null;
    pararDatos();
    perfilesGrupo = new Map();
    registrosGrupo = [];
    datosGrupoListos = false;
    linkManual = null;
    borradorGrupoNombre = null;
  }

  /**
   * Perfiles y registros del grupo. Solo arrancan cuando el grupo dice que
   * soy miembro y no hay escrituras pendientes (si no, el servidor todavía no
   * me ve como miembro y las reglas niegan la lectura). Si fallan, se
   * reintentan con el próximo cambio del grupo o al volver la señal.
   */
  function arrancarDatosGrupo() {
    if (!grupo || grupoPendiente || pararDatosGrupo) return;
    const id = grupo.id;
    let vivo = true;
    const alFallar = () => {
      if (!vivo) return;
      vivo = false;
      pararDatos();
    };
    const p1 = escucharPerfilesGrupo(id, (m) => { perfilesGrupo = m; asegurarRutinas(); repintarGrupo(); }, alFallar);
    const p2 = escucharRegistrosGrupo(id, (lista) => { registrosGrupo = lista; datosGrupoListos = true; repintarGrupo(); }, alFallar);
    pararDatosGrupo = () => { vivo = false; p1(); p2(); };
  }

  /**
   * Escucha grupos/{id} (o nada si id es null). `listo` se llama con la
   * primera respuesta (para la carga inicial).
   */
  function escucharMiGrupo(id, listo) {
    if (id === escuchandoGrupoId && pararGrupo) return listo?.();
    pararGrupoTodo();
    escuchandoGrupoId = id || null;
    grupo = id ? undefined : null;
    if (!id) return listo?.();
    let primera = true;
    const fin = () => { if (primera) { primera = false; listo?.(); } };
    pararGrupo = escucharGrupo(id, (g, meta) => {
      // Solo cuenta si soy miembro. Desde la caché, "no existe" o "no estás"
      // puede ser un dato viejo: se espera al servidor.
      if (g && g.miembros.includes(usuario.uid)) grupo = g;
      else grupo = meta.desdeCache ? undefined : null;
      grupoPendiente = meta.pendientes;
      if (!grupo) pararDatos();
      else arrancarDatosGrupo();
      if (grupo !== undefined && perfilConfirmado) alinearRegistros();
      fin();
      repintarGrupo();
    }, () => { fin(); });
  }

  /**
   * Deja `grupoId` en los registros propios igual que el grupo efectivo (al
   * crear, unirse o salir con `destino` explícito, y cuando el perfil llega
   * confirmado del servidor: así se arreglan registros hechos sin señal en
   * otro teléfono). No actúa mientras el grupo se está leyendo. Por lotes de
   * hasta 400. Cada registro se intenta una sola vez por sesión.
   */
  function alinearRegistros(destino) {
    if (destino === undefined && grupo === undefined) return;
    const objetivo = destino === undefined ? grupoEfectivo() : destino;
    const ids = [];
    for (const r of registros.values()) {
      if ((r.grupoId ?? null) === objetivo) continue;
      const k = `${r.id}|${objetivo}`;
      if (intentados.has(k)) continue;
      intentados.add(k);
      ids.push(r.id);
    }
    if (!ids.length) return;
    ponerGrupoEnRegistros(ids, objetivo);
    ids.forEach((id) => { const r = registros.get(id); if (r) registros.set(id, { ...r, grupoId: objetivo }); });
  }

  const limpiarNombre = (v) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 40);

  /**
   * Crear: primero el grupo, confirmado por el servidor; después el perfil y
   * los registros (las reglas exigen ser miembro antes). Por eso necesita señal.
   */
  async function crearMiGrupo() {
    if (ocupadoGrupo) return;
    const campo = vista.querySelector("#grupo-nuevo");
    const v = limpiarNombre(campo ? campo.value : borradorGrupoNuevo);
    if (!v) {
      aviso("Escribe un nombre para el grupo.");
      campo?.focus();
      return;
    }
    if (!navigator.onLine) return aviso("Necesitas señal para crear un grupo.");
    ocupadoGrupo = true;
    aviso("Creando grupo…", { ms: 20000 });
    let id;
    try {
      id = await crearGrupo(usuario.uid, v);
    } catch (e) {
      aviso("No se pudo crear el grupo. Inténtalo otra vez." + (e?.code ? ` (${e.code})` : ""));
      return;
    } finally {
      ocupadoGrupo = false;
    }
    if (!activo) return;
    borradorGrupoNuevo = null;
    ponerGrupoEnPerfil(usuario.uid, id);
    grupoId = id;
    alinearRegistros(id);
    escucharMiGrupo(id);
    enfocarCompartir = true;
    repintarPanel();
    aviso(`Creaste el grupo ${v}. Comparte el link para invitar.`);
  }

  function guardarNombreGrupo() {
    if (!grupo) return;
    const campo = vista.querySelector("#grupo-nombre");
    const v = limpiarNombre(campo ? campo.value : borradorGrupoNombre);
    borradorGrupoNombre = null;
    if (!v) {
      repintarPanel();
      return aviso("El nombre del grupo no puede quedar vacío.");
    }
    if (v !== grupo.nombre) {
      renombrarGrupo(grupo.id, v);
      grupo = { ...grupo, nombre: v };
    }
    repintarPanel();
    aviso(`Nombre del grupo: ${v}`);
  }

  /** navigator.share si existe; si no, copiar; si tampoco, mostrar el link para copiarlo a mano. */
  async function compartirLink() {
    if (!grupo) return;
    const url = invitacion.linkDe(grupo.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Gymbrosio", text: `Únete a mi grupo "${grupo.nombre}" en Gymbrosio`, url });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return; // la persona cerró el menú de compartir
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      aviso("Link copiado. Pégalo en un mensaje para invitar.");
    } catch {
      linkManual = url;
      repintarPanel();
      const campo = vista.querySelector("#link-grupo");
      campo?.focus({ preventScroll: true });
      campo?.select();
    }
  }

  async function salirMiGrupo() {
    if (!grupo) return;
    const g = grupo;
    const ok = await confirmar({
      titulo: `¿Salir de ${g.nombre || "tu grupo"}?`,
      texto: "Dejarás de ver los entrenamientos del grupo y ellos los tuyos. Puedes volver con un link de invitación.",
      si: "Salir del grupo", no: "Cancelar", peligro: true
    });
    if (!ok || !activo || grupo?.id !== g.id) return;
    escucharMiGrupo(null); // primero se cortan las escuchas: después ya no hay permiso
    // Orden: registros y perfil a null; al final, quitarse de miembros.
    alinearRegistros(null);
    ponerGrupoEnPerfil(usuario.uid, null);
    grupoId = null;
    quitarmeDeGrupo(usuario.uid, g.id);
    repintarPanel();
    aviso(`Saliste de ${g.nombre || "tu grupo"}.`);
  }

  function irAGrupo() {
    vistaProgreso = "grupo";
    almacen.guardar(CLAVE_PROGRESO, "grupo");
    if (pestana !== P_PROGRESO) elegirPestana(P_PROGRESO);
    else repintarPanel();
  }

  /**
   * Entra a `g`: primero miembros (confirmado por el servidor), después el
   * perfil y los registros, y al final sale del grupo anterior si había uno.
   * Devuelve true si salió bien.
   */
  async function unirme(g) {
    if (ocupadoGrupo) return false;
    // Si el grupo anterior no se pudo confirmar (null), no soy miembro: no hay de dónde salir.
    const anterior = grupoId && grupoId !== g.id && grupo !== null ? grupoId : null;
    ocupadoGrupo = true;
    aviso(`Uniéndote a ${g.nombre || "el grupo"}…`, { ms: 20000 });
    try {
      await entrarAGrupo(usuario.uid, g.id);
    } catch (e) {
      aviso("No se pudo entrar al grupo. Inténtalo otra vez." + (e?.code ? ` (${e.code})` : ""));
      return false;
    } finally {
      ocupadoGrupo = false;
    }
    if (!activo) return true;
    escucharMiGrupo(null);
    ponerGrupoEnPerfil(usuario.uid, g.id);
    grupoId = g.id;
    alinearRegistros(g.id);
    if (anterior) quitarmeDeGrupo(usuario.uid, anterior);
    escucharMiGrupo(g.id);
    repintarPanel();
    aviso(`Te uniste a ${g.nombre || "el grupo"}.`, { accion: "Ver grupo", alTocar: irAGrupo, ms: 8000 });
    return true;
  }

  /**
   * Invitación pendiente (link ?grupo=…): pregunta si unirse. Sin señal y sin
   * el grupo en el teléfono, queda pendiente y se revisa al volver la señal.
   */
  async function revisarInvitacion() {
    const id = invitacion.pendiente();
    if (!id || revisandoInv || !activo || !pintado) return;
    revisandoInv = true;
    try {
      let g;
      try {
        g = await leerGrupo(id);
      } catch (e) {
        if (e?.code === "unavailable" || !navigator.onLine) {
          aviso("Sin señal: la invitación al grupo se revisará al volver la conexión.");
        } else {
          invitacion.borrar();
          aviso("No se pudo leer la invitación al grupo." + (e?.code ? ` (${e.code})` : ""));
        }
        return;
      }
      if (!activo) return;
      if (!g) {
        invitacion.borrar();
        await mensaje({
          titulo: "Ese grupo no existe",
          texto: "El link de invitación no corresponde a ningún grupo. Pide a quien te invitó que te mande uno nuevo."
        });
        return;
      }
      if (g.id === grupoId && g.miembros.includes(usuario.uid)) {
        invitacion.borrar();
        aviso(`Ya estás en ${g.nombre || "ese grupo"}.`);
        return;
      }
      // Unirse exige que el servidor confirme: sin señal, la invitación queda pendiente.
      if (!navigator.onLine) {
        aviso("Necesitas señal para unirte al grupo. Te lo preguntaremos al volver la conexión.");
        return;
      }
      const otro = grupoId && grupoId !== g.id && grupo !== null ? (grupo?.nombre || "tu grupo actual") : null;
      const ok = await confirmar({
        titulo: `¿Unirte a ${g.nombre || "este grupo"}?`,
        texto: (otro ? `Saldrás de ${otro}: una persona está en un solo grupo. ` : "") +
          "Los miembros del grupo verán tus entrenamientos y tú los de ellos.",
        si: "Unirme", no: "Ahora no"
      });
      invitacion.borrar();
      if (ok && activo) unirme(g);
    } finally {
      revisandoInv = false;
    }
  }

  // ---------- Programa y descanso (H8) ----------
  /** Guarda la fecha de inicio del programa (perfil). */
  function fijarInicio(f) {
    if (!fechaValida(f) || f > hoyStr()) return aviso("Elige una fecha de hoy o anterior.");
    fechaInicio = f;
    // H8.1: la fecha de inicio es la de la rutina actual en el historial.
    historial = ajustarDesdeActual(historial, contenido.rutinaId, f);
    guardarFechaInicio(usuario.uid, f, historial);
    repintarPanel();
    const { n, fase } = faseEn(hoyStr());
    aviso(`Inicio del programa: ${fechaCorta(f)}${fase ? ` · hoy es la semana ${n}` : ""}`);
  }

  async function reiniciarPrograma() {
    const hoy = hoyStr();
    const ok = await confirmar({
      titulo: "¿Reiniciar el programa?",
      texto: `Vuelves a la semana 1 desde esta semana (inicio: ${fechaCorta(hoy)}). Tus registros no se borran.`,
      si: "Reiniciar", no: "Cancelar", peligro: true
    });
    if (ok && activo) fijarInicio(hoy);
  }

  /** "Cambiar" en el aviso de la fecha de inicio: Progreso → Ajustes, en el campo de la fecha. */
  function irAInicio() {
    vistaProgreso = "ajustes";
    almacen.guardar(CLAVE_PROGRESO, "ajustes");
    migrando = false;
    if (pestana !== P_PROGRESO) elegirPestana(P_PROGRESO);
    else repintarPanel();
    const campo = vista.querySelector("#fecha-inicio");
    campo?.scrollIntoView({ block: "center" });
    campo?.focus({ preventScroll: true });
  }

  /** Barra "Semana N · fase": abre o cierra el texto de la fase (sin repintar). */
  function alternarBarra(t) {
    barraAbierta = !barraAbierta;
    t.setAttribute("aria-expanded", String(barraAbierta));
    const det = vista.querySelector("#prog-det");
    if (det) det.hidden = !barraAbierta;
  }

  /** "Ver el programa en Claves": pestaña Claves, en la sección Programa. */
  function verPrograma() {
    elegirPestana(P_CLAVES);
    const sec = vista.querySelector("#clave-programa");
    sec?.scrollIntoView({ block: "start" });
    sec?.focus({ preventScroll: true });
  }

  // ---------- Rutina nueva, empezar y volver (H8.1) ----------
  /** Hoja inferior de rutinas: vista previa (solo lectura) o "Empezar"/"Volver". */
  function pintarDialogoRut() {
    if (!rutinaDlg || !dialogoRut || !contenido?.rutina) return;
    const r = rutinaDeId(rutinaDlg.rutinaId);
    if (!r) return cerrarDialogoRut();
    const hoy = hoyStr();
    if (rutinaDlg.modo === "empezar") {
      dialogoRut.innerHTML = empezarHTML({ rutina: r, actual: contenido.rutina, fecha: lunesDe(hoy), hoy, volver: rutinaDlg.volver });
    } else {
      const esActual = r.id === contenido.rutinaId;
      dialogoRut.innerHTML = vistaPreviaHTML({
        rutina: r, ejercicios: contenido.ejercicios, esActual,
        puedeEmpezar: !esActual && r.id === contenido.recomendada && disponible(r, hoy)
      });
    }
  }

  function abrirDialogoRut(estado, origen) {
    if (!dialogoRut) {
      dialogoRut = document.createElement("dialog");
      dialogoRut.className = "ficha rutinas";
      dialogoRut.setAttribute("aria-labelledby", "rut-t");
      document.body.appendChild(dialogoRut);
      dialogoRut.addEventListener("click", (ev) => {
        if (ev.target === dialogoRut) return cerrarDialogoRut(); // toque fuera de la hoja
        alClic(ev);
      }, senal);
      dialogoRut.addEventListener("close", alCerrarDialogoRut, senal);
    }
    rutinaDlg = { ...estado, origen: rutinaDlg?.origen || origen || null };
    pintarDialogoRut();
    if (!rutinaDlg) return;
    if (!dialogoRut.open) dialogoRut.showModal();
    dialogoRut.scrollTop = 0;
    dialogoRut.querySelector("#rut-t")?.focus({ preventScroll: true });
  }

  function cerrarDialogoRut() {
    if (dialogoRut?.open) dialogoRut.close();
    else alCerrarDialogoRut();
  }

  /** Al cerrar (botón, Esc o toque fuera): el foco vuelve al botón que la abrió. */
  function alCerrarDialogoRut() {
    const o = rutinaDlg?.origen;
    rutinaDlg = null;
    if (dialogoRut) dialogoRut.innerHTML = "";
    if (o) vista.querySelector(`[data-accion="${CSS.escape(o.accion)}"][data-rutina="${CSS.escape(o.rutinaId)}"]`)?.focus({ preventScroll: true });
  }

  const origenDe = (t) => (t?.dataset?.accion && t.dataset.rutina && !dialogoRut?.contains(t) ? { accion: t.dataset.accion, rutinaId: t.dataset.rutina } : null);

  /** "Ver ejercicios": vista previa de la rutina. */
  function verRutina(id, t) {
    if (!rutinaDeId(id)) return avisoSinRutina();
    abrirDialogoRut({ modo: "previa", rutinaId: id }, origenDe(t));
  }

  /** "Empezar" (rutina nueva) o "Volver" (una anterior): hoja con la fecha de inicio. */
  function empezarRutina(id, t, volver = false) {
    if (id === contenido.rutinaId) return;
    if (!rutinaDeId(id)) { asegurarRutina(id); return avisoSinRutina(); }
    abrirDialogoRut({ modo: "empezar", rutinaId: id, volver }, origenDe(t));
  }

  function avisoSinRutina() {
    aviso(navigator.onLine ? "Cargando la rutina… Inténtalo en un momento." : "Sin señal: esa rutina no está en este teléfono. Conéctate para descargarla.");
  }

  /**
   * Confirma el cambio: rutinaId, fechaInicio y una entrada más en
   * historialRutinas. Los registros y las elecciones no se tocan: cada rutina
   * tiene las suyas (usuarios/{uid}/elecciones/{rutinaId}).
   */
  function confirmarRutina(id) {
    const r = rutinaDeId(id);
    if (!r) return avisoSinRutina();
    const hoy = hoyStr();
    const campo = dialogoRut?.querySelector("#fecha-rutina");
    const f = campo?.value || lunesDe(hoy);
    if (!fechaValida(f) || f > hoy) {
      aviso("Elige una fecha de hoy o anterior.");
      return campo?.focus({ preventScroll: true });
    }
    const volver = !!rutinaDlg?.volver;
    if (rutinaDlg) rutinaDlg.origen = null; // el botón que la abrió ya no existe
    cerrarDialogoRut();
    // Si el historial no llegó (primera carga sin señal), se parte de la rutina actual.
    const base = historial.length ? historial : historialInicial(contenido.rutinaId, fechaInicio);
    historial = agregarAlHistorial(base, id, f);
    fechaInicio = f;
    cambiarRutina(usuario.uid, { rutinaId: id, fechaInicio: f, historialRutinas: historial });
    aplicarRutina(r);
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    aviso(`${volver ? "Volviste a" : "Empezaste"} ${nombreRutina(r)} · semana 1 desde el ${fechaCorta(f)}`);
  }

  /**
   * Pasa la vista a otra rutina sin volver a leer la librería (funciona sin
   * señal). Las elecciones de la nueva se escuchan aparte; las de la anterior
   * quedan guardadas en su documento.
   */
  function aplicarRutina(r) {
    if (!r || r.id === contenido.rutinaId) return;
    guardarTodo();
    rutinas.set(contenido.rutinaId, contenido.rutina);
    if (!aplicarContenido({ ...contenido, rutinaId: r.id, rutina: r })) return;
    elecciones = {};
    soloHoy = null;
    escucharMisElecciones(r.id);
    if (pintado) pintarRutina();
    actualizarPantalla();
  }

  /** "Ahora no": la tarjeta de la rutina nueva se oculta 3 días en este teléfono. */
  function ahoraNoRutina(id) {
    almacen.guardar(CLAVE_AHORA_NO, ahoraNo(id, hoyStr()));
    repintarPanel();
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    aviso("Listo. La rutina nueva sigue en Progreso → Ajustes → Mi rutina.");
  }

  /** "+ serie" (descarga): una casilla más en el bloque. */
  function masSerie(bloqueId) {
    const b = bloques.get(bloqueId)?.b;
    if (!b) return;
    const id = idDe(b);
    extras.set(id, (extras.get(id) || 0) + 1);
    repintarPanel();
    const j = objetivoDe(b) - 1;
    vista.querySelector(`input[data-reg="${CSS.escape(b.id)}"][data-j="${j}"]`)?.focus({ preventScroll: true });
  }

  /** Empieza el descanso del bloque (el número menor del rango). */
  function iniciarDescanso(b) {
    const seg = segundosDescanso(b.descanso);
    if (!seg) return;
    descanso.iniciar({ segundos: seg, ejercicio: usadoDe(b)?.nombre || b.nombre, rango: b.descanso });
  }

  /**
   * Descanso automático: al salir de la casilla que completa la serie (reps,
   * o segundos en `tiempo`) con un valor nuevo. Solo en la sesión de hoy.
   */
  function descansoAuto(input, b) {
    if (!autoDescanso || fecha() !== hoyStr()) return;
    const r = registroDe(b);
    const tipo = tipoDe(contenido.ejercicios.get(r?.ejercicioId));
    const campos = camposDe(tipo);
    if (input.dataset.campo !== campos[campos.length - 1]) return;
    if (!serieCompleta(r?.series?.[+input.dataset.j], tipo)) return;
    iniciarDescanso(b);
  }

  /** Pantalla encendida: si el ajuste está activo y se está en un día de la rutina. */
  function actualizarPantalla() {
    descanso.pantallaEncendida(activo && pantalla && !!pestana && !esFija(pestana));
  }

  // ---------- Acciones de pantalla ----------
  function elegirPestana(id) {
    if (id === pestana) return;
    guardarTodo();
    pestana = id;
    almacen.guardar(CLAVE_PESTANA, { rutinaId: contenido.rutina.id, diaId: pestana, fecha: hoyStr() });
    vista.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.pestana === id)));
    centrarPestana();
    repintarPanel();
    actualizarPantalla();
    const nav = vista.querySelector("nav.tabs");
    if (nav && nav.getBoundingClientRect().top <= 1) window.scrollTo({ top: vista.querySelector(".rutina").offsetTop });
  }

  function elegirVistaProgreso(v) {
    if (v === vistaProgreso) return;
    if (mig.ocupado()) return aviso("Espera a que termine de traer tus datos.");
    migrando = false;
    vistaProgreso = v;
    almacen.guardar(CLAVE_PROGRESO, v);
    repintarPanel();
  }

  /** Abre "Traer mis datos de la v1.2" en Progreso → Ajustes (desde Ajustes o desde el aviso). */
  function abrirMigracion(fuente = null) {
    migrando = true;
    vistaProgreso = "ajustes";
    almacen.guardar(CLAVE_PROGRESO, "ajustes");
    mig.abrir(fuente);
    if (pestana !== P_PROGRESO) elegirPestana(P_PROGRESO);
    else repintarPanel();
    const t = vista.querySelector("#mig-t");
    t?.scrollIntoView({ block: "nearest" });
    t?.focus({ preventScroll: true });
  }

  function cerrarAvisoV1() {
    avisoV1Cerrado = true;
    almacen.guardar(CLAVE_AVISO_V1, true);
    repintarPanel();
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
  }

  function cambiarFecha(valor) {
    guardarTodo();
    const hoy = hoyStr();
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(valor) && valor <= hoy;
    fechaElegida = ok && valor !== hoy ? valor : null;
    repintarPanel();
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

  /** Pone el foco en un control de la tarjeta. Devuelve false si no lo encontró. */
  function enfocarEn(bloqueId, selector) {
    const el = vista.querySelector(`[data-bloque="${CSS.escape(bloqueId)}"] ${selector}`);
    el?.focus({ preventScroll: true });
    return !!el;
  }

  /** Clics en la vista y en la ficha. */
  function alClic(ev) {
    const raiz = ev.currentTarget;
    const t = ev.target.closest("[data-pestana],[data-pv],[data-detalle],[data-abrir],[data-usar],[data-solohoy],[data-volver],[data-vermas],[data-ficha],[data-siempre],[data-fav],[data-filtro],[data-cerrar],[data-consejo],[data-accion]");
    if (!t || !raiz.contains(t)) return;
    const d = t.dataset;
    const enFicha = raiz === dialogo;
    if (d.pestana) {
      elegirPestana(d.pestana);
      // Desde el mensaje "Todavía no hay registros": el foco va a la pestaña elegida.
      if (!t.classList.contains("tab")) vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    }
    else if (d.pv) elegirVistaProgreso(d.pv);
    else if (d.detalle) abrirDetalle(d.detalle);
    else if (d.abrir) alternar(d.abrir);
    else if (d.consejo) alternarConsejo(t);
    else if (d.fav) alternarFavorito(d.fav, d.ej, enFicha);
    else if (d.usar) elegirHabitual(d.usar, d.ej);
    else if (d.siempre) { cerrarFicha(true); elegirHabitual(d.siempre, d.ej); }
    else if (d.solohoy) { if (enFicha) cerrarFicha(true); usarSoloHoy(d.solohoy, d.ej); }
    else if (d.volver) volver(d.volver);
    else if (d.ficha) abrirFicha(d.ficha, d.ej);
    else if (t.hasAttribute("data-cerrar")) raiz === dialogoDet ? cerrarDetalle() : cerrarFicha();
    else if (d.accion === "ver-rutina") verRutina(d.rutina, t);
    else if (d.accion === "empezar-rutina") empezarRutina(d.rutina, t);
    else if (d.accion === "volver-rutina") empezarRutina(d.rutina, t, true);
    else if (d.accion === "confirmar-rutina") confirmarRutina(d.rutina);
    else if (d.accion === "cerrar-rutina") cerrarDialogoRut();
    else if (d.accion === "ahora-no-rutina") ahoraNoRutina(d.rutina);
    else if (d.vermas) {
      verMas.has(d.vermas) ? verMas.delete(d.vermas) : verMas.add(d.vermas);
      repintarPanel();
      if (!verMas.has(d.vermas)) enfocarEn(d.vermas, ".vermas");
      else if (!enfocarEn(d.vermas, ".vm .chip-f")) enfocarEn(d.vermas, ".vm .opt-nombre");
    } else if (d.filtro) {
      filtroEquipo.set(d.filtro, d.valor);
      repintarPanel();
      enfocarEn(d.filtro, `[data-filtro][data-valor="${CSS.escape(d.valor)}"]`);
    }
    else if (d.accion === "salir") { guardarTodo(); alCerrarSesion(); }
    else if (d.accion === "guardar-nombre") guardarNombre();
    else if (d.accion === "crear-grupo") crearMiGrupo();
    else if (d.accion === "guardar-grupo") guardarNombreGrupo();
    else if (d.accion === "compartir-grupo") compartirLink();
    else if (d.accion === "salir-grupo") salirMiGrupo();
    else if (d.accion === "reintentar") cargar();
    else if (d.accion === "abrir-migracion") abrirMigracion();
    else if (d.accion === "ir-migracion") abrirMigracion(hayV1 ? "telefono" : null);
    else if (d.accion === "cerrar-aviso-v1") cerrarAvisoV1();
    else if (d.accion === "barra-programa") alternarBarra(t);
    else if (d.accion === "ver-programa") verPrograma();
    else if (d.accion === "confirmar-inicio") fijarInicio(propuesta());
    else if (d.accion === "cambiar-inicio") irAInicio();
    else if (d.accion === "reiniciar-programa") reiniciarPrograma();
    else if (d.accion === "mas-serie") masSerie(d.bloqueId);
    else if (d.accion === "iniciar-descanso") { const b = bloques.get(d.bloqueId)?.b; if (b) iniciarDescanso(b); }
    else if (d.accion?.startsWith("mig-")) mig.clic(t);
  }
  vista.addEventListener("click", alClic, senal);

  // Casillas del registro: se guarda mientras se teclea.
  vista.addEventListener("input", (ev) => {
    if (ev.target.dataset?.campo) anotar(ev.target);
    else if (ev.target.id === "nombre-visible") borradorNombre = ev.target.value;
    else if (ev.target.id === "grupo-nuevo") borradorGrupoNuevo = ev.target.value;
    else if (ev.target.id === "grupo-nombre") borradorGrupoNombre = ev.target.value;
    else if (ev.target.id?.startsWith("mig-")) mig.entrada(ev.target);
  }, senal);

  vista.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "fecha-sesion") cambiarFecha(t.value);
    else if (t.id === "comparar") { compararId = t.value || null; repintarPanel(); }
    else if (t.dataset?.equipo) fijarEquipo(t.dataset.equipo, t.checked);
    else if (t.id === "mig-archivo" || t.name === "mig-nombre") mig.cambio(t);
    else if (t.id === "fecha-inicio") { if (t.value) fijarInicio(t.value); }
    else if (t.id === "aj-auto") { autoDescanso = t.checked; almacen.guardar(CLAVE_AUTO, autoDescanso); }
    else if (t.id === "aj-pantalla") { pantalla = t.checked; almacen.guardar(CLAVE_PANTALLA, pantalla); actualizarPantalla(); }
    else if (t.dataset?.campo) {
      const b = bloques.get(t.dataset.reg)?.b;
      if (b) { guardarYa(idDe(b)); descansoAuto(t, b); }
    }
  }, senal);

  // Calentamiento (<details>): se recuerda si está abierto para que un repintado no lo cierre.
  // "toggle" no burbujea: se escucha en la fase de captura.
  vista.addEventListener("toggle", (ev) => {
    const id = ev.target?.dataset?.calent;
    if (id == null) return;
    ev.target.open ? calentAbierto.add(id) : calentAbierto.delete(id);
  }, { capture: true, signal: control.signal });

  vista.addEventListener("keydown", (ev) => {
    // Enter en el nombre (Ajustes): guarda.
    if (ev.key === "Enter" && ev.target.id === "nombre-visible") {
      ev.preventDefault();
      return guardarNombre();
    }
    if (ev.key === "Enter" && (ev.target.id === "grupo-nuevo" || ev.target.id === "grupo-nombre")) {
      ev.preventDefault();
      return ev.target.id === "grupo-nuevo" ? crearMiGrupo() : guardarNombreGrupo();
    }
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
      if (contenido?.rutina) repintarPanel();
    }
  }, senal);
  addEventListener("pagehide", guardarTodo, senal);
  addEventListener("online", pintarSync, senal);
  addEventListener("online", () => { arrancarDatosGrupo(); revisarInvitacion(); asegurarRutinas(); if (migrando) mig.reintentar(); }, senal);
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
    rutinas.set(c.rutinaId, rutina);
    bloques = new Map();
    rutina.dias.forEach((d) => (d.bloques || []).forEach((b) => bloques.set(b.id, { b, diaId: d.id })));
    if (!pestana || !(esFija(pestana) || rutina.dias.some((d) => d.id === pestana))) pestana = pestanaInicial(rutina);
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
    asegurarRutinas();
    if (cambio) repintarPanel(); else pintarSync();
  }

  /**
   * Escucha las elecciones de una rutina (usuarios/{uid}/elecciones/{rutinaId}).
   * `listo` se llama con la primera respuesta. Al cambiar de rutina se corta
   * la escucha anterior: sus elecciones quedan guardadas.
   */
  function escucharMisElecciones(rutinaId, listo) {
    pararElecciones?.();
    let primera = true;
    pararElecciones = escucharElecciones(usuario.uid, rutinaId, (x) => {
      if (rutinaId !== contenido?.rutinaId) return;
      const igual = JSON.stringify([elecciones, soloHoy]) === JSON.stringify([x.mapa, x.soloHoy]);
      elecciones = x.mapa;
      soloHoy = x.soloHoy;
      if (primera) { primera = false; listo?.(); }
      if (!igual && activo && pintado && contenido?.rutina) repintarPanel();
    }, () => {
      if (primera) { primera = false; listo?.(); }
      aviso("No se pudieron leer tus elecciones. Se muestran las opciones por defecto.");
    });
  }

  /** La rutina cambió en otro teléfono: se sigue en cuanto esté en este (H8.1). */
  function seguirRutina(id) {
    const r = rutinaDeId(id);
    if (r) return aplicarRutina(r);
    leerRutina(id).then((x) => {
      if (!activo || !x) return;
      rutinas.set(id, x);
      if (contenido?.rutinaId !== id) aplicarRutina(x);
    }).catch(() => { /* sin señal y sin caché: se intenta con el próximo cambio del perfil */ });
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
      historial = perfil.historialRutinas || [];
      // La relectura en segundo plano usa la rutina actual (pudo cambiar, H8.1).
      const c = await cargarContenido(() => contenido?.rutinaId || rutinaId, (fresco) => {
        // El admin cargó datos nuevos: se repinta con lo último (y se releen las demás rutinas).
        if (!activo || !aplicarContenido(fresco)) return;
        for (const id of [...rutinas.keys()]) if (id !== fresco.rutinaId) asegurarRutina(id, { servidor: true });
        asegurarRutinas();
        pintarRutina();
      });
      if (!activo) return;
      if (!aplicarContenido(c)) return;

      // Espera la primera lectura de elecciones y registros para no mostrar
      // un ejercicio y cambiarlo enseguida.
      pararElecciones?.();
      pararRegistros?.();
      pararPerfil?.();
      await Promise.all([
        primeraLectura((listo) => escucharMiGrupo(grupoId, listo)),
        primeraLectura((listo) => {
          let primera = true;
          const mismo = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
          pararPerfil = escucharPerfil(usuario.uid, (pf) => {
            const igual = mismo(pf.favoritos, favoritos) && mismo(pf.equipoNoDisponible, equipoNo) &&
              pf.nombreVisible === nombreVisible && pf.grupoId === grupoId && pf.migracionV1 === migracionV1 &&
              pf.fechaInicio === fechaInicio && JSON.stringify(pf.historialRutinas) === JSON.stringify(historial);
            favoritos = pf.favoritos;
            equipoNo = pf.equipoNoDisponible;
            nombreVisible = pf.nombreVisible;
            migracionV1 = pf.migracionV1;
            fechaInicio = pf.fechaInicio;
            if (pf.historialRutinas.length || !historial.length) historial = pf.historialRutinas;
            // La rutina pudo cambiar en otro teléfono (H8.1).
            if (pf.rutinaId && contenido?.rutina && pf.rutinaId !== contenido.rutinaId) seguirRutina(pf.rutinaId);
            asegurarRutinas();
            // El grupo pudo cambiar en otro teléfono (H5.1).
            if (pf.grupoId !== grupoId) { grupoId = pf.grupoId; escucharMiGrupo(grupoId); }
            perfilConfirmado = pf.confirmado;
            if (perfilConfirmado) alinearRegistros();
            if (primera) { primera = false; listo(); }
            else if (!igual && activo && contenido?.rutina) repintarPanel();
          }, () => {
            if (primera) { primera = false; listo(); }
          });
        }),
        primeraLectura((listo) => escucharMisElecciones(contenido.rutinaId, listo)),
        primeraLectura((listo) => {
          let primera = true;
          pararRegistros = escucharRegistros(usuario.uid, (lista, meta) => {
            if (primera) {
              primera = false;
              registros = new Map(lista.map((r) => [r.id, r]));
              firmas = new Map(lista.map((r) => [r.id, firma(r)]));
              syncPendiente = meta.pendientes;
              if (perfilConfirmado) alinearRegistros();
              listo();
            } else {
              alRecibirRegistros(lista, meta);
              if (perfilConfirmado) alinearRegistros();
            }
          }, () => {
            if (primera) { primera = false; listo(); }
            aviso("No se pudieron leer tus registros.");
          });
        })
      ]);
      if (!activo) return;
      pintarRutina();
      pintado = true;
      asegurarRutinas();
      actualizarPantalla();
      revisarInvitacion();
    } catch (e) {
      if (activo) pintarError(e);
    }
  }

  descanso.iniciarDescansos(); // retoma un descanso en curso si la página se recargó
  cargar();

  return function desmontar() {
    guardarTodo();
    activo = false;
    actualizarPantalla();
    descanso.parar();
    control.abort();
    pararElecciones?.();
    pararRegistros?.();
    pararPerfil?.();
    pararGrupoTodo();
    cerrarConfirmar();
    if (dialogo?.open) dialogo.close();
    dialogo?.remove();
    if (dialogoDet?.open) dialogoDet.close();
    dialogoDet?.remove();
    if (dialogoRut?.open) dialogoRut.close();
    dialogoRut?.remove();
    clearTimeout(repintarRutinas);
    ocultar();
  };
}
