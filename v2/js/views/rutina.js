// Vista principal: pestañas por día (cabecera, barra de sesión y una tarjeta
// por bloque con su registro de series) y, después, las pestañas fijas
// Progreso, Por músculo y Claves (H5). Todo el contenido sale de Firestore:
// aquí no hay texto de la rutina escrito a mano.
import {
  guardarPerfil, cargarContenido, escucharElecciones, guardarEleccion, guardarSoloHoy, guardarSuperseries,
  escucharRegistros, guardarRegistro, borrarRegistro, escucharPerfil, marcarFavorito,
  guardarNombreVisible, marcarEquipo, escucharGrupo, leerGrupo, crearGrupo, entrarAGrupo, quitarmeDeGrupo,
  ponerGrupoEnPerfil, renombrarGrupo, ponerGrupoEnRegistros, escucharPerfilesGrupo, escucharRegistrosGrupo,
  guardarFechaInicio, leerRutina, cambiarRutina,
  escucharPrivado, guardarPrivado, escucharEquipo, guardarEquipo, leerEquipoDe, escucharNotas, guardarNota,
  escucharMedidas, guardarMedida, borrarMedida, guardarCuerpoCompartido, borrarCuerpoCompartido, escucharCuerpoGrupo, restaurarRegistros,
  guardarFuerzaCompartida, borrarFuerzaCompartida, escucharFuerzaGrupo, cambiarEjercicioRegistro, confirmarRegistro, guardarDiscos
} from "../db.js";
import { porLado, textoLado, textoLadoCorto, discosValidos, usaDiscos, leerDisco, DISCOS_DEFECTO } from "../discos.js";
import { mapaCorporal } from "../mapa.js";
import { aviso, ocultar } from "../aviso.js";
import {
  esc, formatoSeries, discoDe, etiquetaEquipo, enlacesTecnica, ICON_PLAY, ICON_IMG, hoyStr, almacen, equipoDisponible,
  ARTICULACIONES, nombreArticulacion, cargasMolestas, porUnidad, unidadKg
} from "../util.js";
import { fuerzaValida, fasesSinFallo, calibrar, sugerenciaParecida, equivalenteVisible, datosDe as datosFuerza, NOMBRE_CONFIANZA } from "../fuerza.js";
import { VERSION } from "../version.js";
import { progresoDe, semanaDe, previstosDe } from "../progreso.js";
import {
  fuerzaPorGrupo, progresoPorEjercicio, volumenPorGrupo, puntosPorGrupo, puntosParaCompartir, puntosValidos, pesoCorporal, nivelDe, ventanaDe,
  volumenConfig, regionesDe, porRegion, kgRegion, progresoRegion, volumenRegion, puntosRegion
} from "../fuerza-grupos.js";
import { registrosDudosos, sinDudosos, serieDudosa, maximoAnotado, avisoSeguro, opcionesCambio } from "../calidad.js";
import { cambiarHTML, listaCambioHTML } from "./cambiar-ui.js";
import { musculosListos, NOMBRE_ESTADO } from "../recuperacion.js";
import { constanciaDe, rachaGrupo } from "../constancia.js";
import { fuerzaHTML, modeloArana, vistaEfectiva } from "./arana-ui.js";
import { progresoCabeza, yoHTML, detalleHTML } from "./progreso-ui.js";
import { miembrosDe, resumenMiembro, ejerciciosDelGrupo, compararEjercicio } from "../grupo.js";
import { grupoHTML, grupoAjustesHTML } from "./grupo-ui.js";
import { ajustesPantallaHTML, perfilHTML, miEquipoSeccionHTML, compartirCuerpoHTML, compartirFuerzaHTML, cuentaHTML as cuentaAjustesHTML, datosHTML } from "./ajustes-ui.js";
import { historialDe, idsDeFecha } from "../historial.js";
import { historialHTML, fechaConDia } from "./historial-ui.js";
import { resumenSesion, textoCorto, textoDetallado } from "../resumen.js";
import { resumenHTML } from "./resumen-ui.js";
import { resumenCuerpo, cambioCorporal, resumenCompartido, textoCambio, leerMedida, f1, ultimoPeso, pesoInicial } from "../cuerpo.js";
import { cuerpoHTML } from "./cuerpo-ui.js";
import {
  usaPesoBase, cargaTotal, conCargaTotal, pesoBaseActual, etiquetaBase, pesoBaseValido, hayQuePreguntarAnteriores,
  tipoCarga, equipoEfectivo, preguntaCarga, nombreBase, cargaElegible, parejaDe, textoContraria, pesoBaseAlGuardar
} from "../carga.js";
import { buscarPorNombre, ordenarVerMas, dondeSeVe, marcarBusqueda, marcarSecciones, avisoRepetido } from "../opciones.js";
import { hojaEquipoHTML } from "./equipo-ui.js";
import { compartirTexto, compartirLink, estadoInstalacion, instalar, alCambiarInstalacion, descargarArchivo } from "../plataforma.js";
import { csvEntrenamientos, csvMedidas, contarSeries, hayMedidas, nombreArchivo, TIPO_CSV } from "../exportar.js";
import { CLAVE_INSTALAR, registrarVisita, marcarSesionTerminada, ocultar as ocultarInstalar, mostrarTarjeta } from "../instalar.js";
import { appSeccionHTML, tarjetaInstalarHTML } from "./instalar-ui.js";
import * as invitacion from "../invitacion.js";
import { confirmar, mensaje, cerrarConfirmar } from "../confirmar.js";
import { musculosHTML } from "./musculos-ui.js";
import { anim2dHTML, boton3DHTML, abrir3D, cerrar3D } from "./animacion-ui.js";
import { esSVG } from "../media.js";
import { clavesHTML } from "./claves-ui.js";
import {
  tipoDe, camposDe, leerNumero, limpiarSeries, seriesValidas, serieCompleta, idRegistro, vezPasada, fechaCorta, textoSeries, fkg,
  seriesQueCuentan, hayValores, tipoSerie, filasRegistro, resumenTarjeta, dropPermitido, avisoDrop, MAX_CAIDAS, propuestaCaida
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
  barraProgramaHTML, avisoDescargaHTML, avisoInicioHTML, calentamientoHTML, serieLigeraHTML, ajustesProgramaHTML, ajustesDescansoHTML
} from "./programa-ui.js";
import * as descanso from "../descanso.js";
import { superseriesDe, paresDelDia, compatibles, ordenAlternado, trasCompletar, nombreCorto, letraSuperserie, campoSuperserie } from "../superserie.js";
import { periodoDe, moverPeriodo, resumenPeriodo, textoCompartir, recordsDe } from "../resumen-periodo.js";
import { insigniasDe, insigniasNuevas, resumenInsignias } from "../insignias.js";
import { tuSemanaHTML, resumenPeriodoHTML, insigniasHTML } from "./resumen-periodo-ui.js";

const CLAVE_PESTANA = "gymbrosio-pestana";
const CLAVE_PROGRESO = "gymbrosio-progreso"; // "yo", "fuerza" (H11), "historial" o "grupo" (H9: Ajustes es una pantalla propia)
const CLAVE_FUERZA = "gymbrosio-fuerza";     // H11: estado del gráfico de araña; H11.1: {v: 2, vista, nivel, kgModo, progModo, base, comparar, ocultos[], ocultosSimple[]}
const CLAVE_AVISO_V1 = "gymbrosio-aviso-v1";  // true = se cerró el aviso de la v1.2 (H6)
const CLAVE_AUTO = "gymbrosio-descanso-auto"; // H8: iniciar el descanso al completar una serie (sí por defecto)
const CLAVE_CARGA_AVISADA = "gymbrosio-carga-avisada"; // H12.3: {uid: [ejercicioId…]} avisos de carga contraria ya vistos
const CLAVE_PANTALLA = "gymbrosio-pantalla";  // H8: mantener la pantalla encendida (no por defecto)
const CLAVE_AHORA_NO = "gymbrosio-rutina-ahora-no"; // H8.1: {rutinaId, hasta}: "Ahora no" oculta la rutina nueva 3 días
const CLAVE_MANCUERNAS = "gymbrosio-aviso-mancuernas"; // H9: true = ya se aclaró "Anota el peso de una mancuerna"
const CLAVE_PASAR = "gymbrosio-pasar-solo"; // H13: pasar solo al siguiente ejercicio (sí por defecto)
const CLAVE_TU_SEMANA = "gymbrosio-tu-semana"; // H16: {ini}: semana cuya tarjeta "Tu semana" se ocultó
const MAX_CALENT = 5;      // H13: calentamientos por bloque
const MAX_SERIES = 20;     // H13: series por registro (lo exige firestore.rules)
const ESPERA_CIERRE = 300; // H13: ms antes de cerrar una tarjeta completa (sin Enter)
const HIST_PASO = 20; // H9: sesiones del historial que se muestran de a poco
const MS_DESHACER = 8000; // H9: "Deshacer" de los borrados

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
const firma = (r) => JSON.stringify([r.ejercicioId, r.soloHoy, r.series, r.confirmado === true, r.superserie ?? null]);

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
  let superseries = null;    // H14 (F-56): { fecha, pares: [bloqueId de A1…] } (solo esa sesión)
  let registros = new Map(); // id → registro (todos los de la persona)
  let firmas = new Map();    // id → firma
  let syncPendiente = false; // Firestore tiene escrituras sin subir
  // H9: lo último que este teléfono escribió en cada registro (null = borrado)
  // mientras haya escrituras pendientes. Firestore puede entregar una foto de
  // una escritura anterior después de una más nueva (al anotar rápido): sin
  // esto, la copia local volvería atrás y la casilla siguiente perdería datos.
  const locales = new Map();
  const borradores = new Map(); // id → { datos, timer }: lo tecleado aún sin guardar
  let fechaElegida = null;   // null = hoy (cambia sola a medianoche)
  let pestana = null;        // id del día o una pestaña fija (P_*)
  let vistaProgreso = ["fuerza", "historial", "grupo"].includes(almacen.leer(CLAVE_PROGRESO)) ? almacen.leer(CLAVE_PROGRESO) : "yo";
  // H11: estado del gráfico de araña (se guarda en el teléfono, salvo el eje tocado
  // y el desplegable de los chips). H11.1: un estado de la alfa.15 (sin v: 2)
  // conserva la vista, la base, "Comparar" y los ocultos, y empieza en Simple y
  // "Peso máximo".
  const arGuardado = almacen.leer(CLAVE_FUERZA, null) || {};
  const arNuevo = arGuardado.v === 2;
  const conjunto = (x) => new Set(Array.isArray(x) ? x.filter((y) => typeof y === "string") : []);
  const estadoArana = {
    vista: typeof arGuardado.vista === "string" ? arGuardado.vista : "kg",
    nivel: arNuevo && arGuardado.nivel === "detallada" ? "detallada" : "simple",
    kgModo: arNuevo && ["maximo", "estimado", "ambos"].includes(arGuardado.kgModo) ? arGuardado.kgModo : "maximo",
    progModo: arNuevo && arGuardado.progModo === "estimado" ? "estimado" : "maximo",
    base: arGuardado.base === "8sem" ? "8sem" : "inicio",
    comparar: arGuardado.comparar === true,
    ocultos: conjunto(arGuardado.ocultos),
    ocultosSimple: conjunto(arNuevo ? arGuardado.ocultosSimple : null),
    eje: null,
    chipsAbiertos: false
  };
  const dudAbiertos = new Set(); // H11.1: registros dudosos con "Revisar" desplegado
  const abiertas = new Set(); // bloques con la tarjeta abierta
  const consejosAbiertos = new Set(); // bloques con el consejo completo a la vista
  const verMas = new Set();   // bloques con "Ver más" desplegado
  const filtroEquipo = new Map(); // bloqueId → categoría del filtro de "Ver más"
  const busquedas = new Map();    // bloqueId → texto de "Buscar por nombre" (H12.1)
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

  // Registro más rápido (H13).
  let pasarSolo = almacen.leer(CLAVE_PASAR, true) !== false; // F-39: pasar solo al siguiente ejercicio
  const cerradas = new Set();      // ids de registro (fecha + bloque) con la tarjeta cerrada por estar completa
  const abiertasAMano = new Set(); // ids reabiertos a mano: no se cierran solos hasta cambiar una serie
  const vacios = new Map();        // id → registro con tipos marcados pero sin ningún valor (no se guarda en Firestore)
  let menuSerie = null;            // {bloqueId, j}: menú del tipo de serie abierto (F-40)
  let discos = null;               // usuarios/{uid}.discosDisponibles (null = los de por defecto) (F-41)
  let ultimoDescanso = { clave: null, ms: 0 }; // para no reiniciar el descanso por el mismo cambio
  let cierrePendiente = null;
  let borradorDisco = "";          // lo tecleado en "Agregar disco" sin guardar      // {id, timer}: tarjeta que se cerrará en un momento
  let toqueEn = { bloqueId: null, ms: 0 }; // último toque dentro de una tarjeta
  let pasoPendiente = null;        // H14: {timer}: paso A1 ↔ A2 tras salir de la casilla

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

  // Seguimiento y perfil (H9).
  let enAjustes = false;      // la pantalla de Ajustes está abierta (F-38)
  let privado = { anioNacimiento: null, sexo: null, estaturaCm: null, molestias: new Set(), compartirCuerpo: false, compartirFuerza: false, existe: false };
  let borradorPerfil = {};    // {anio, sexo, estatura, peso} tecleado en Mi perfil sin guardar
  let equipoBase = new Map(); // ejercicioId → {pesoBaseKg, aplicarAAnteriores} (F-29)
  let notas = new Map();      // ejercicioId → texto (F-06)
  let notaEditando = null;    // bloqueId con la nota en edición
  let notaBorrador = null;    // lo tecleado en la nota (para que un repintado no lo borre)
  let medidas = [];           // medidas propias (F-05)
  let cuerpoGrupo = new Map(); // uid → cambio corporal que comparte cada miembro (cuerpoCompartido)
  let fuerzaGrupo = new Map(); // H11: uid → puntos de fuerza que comparte cada miembro (fuerzaCompartida)
  let borradorMedida = { fecha: null, peso: "", cintura: "" };
  let borradorPesoHoy = "";   // H10: casilla de "Anota tu peso de hoy…" (Cuerpo sin pesos)
  const porQueAbiertos = new Set(); // H10: bloques con la explicación "¿Por qué?" abierta
  let equivAbierto = false;   // H10: "¿Qué es esto?" abierto en el detalle de Progreso
  const molestiasAbiertas = new Set(); // bloques con "Me molesta…" desplegado (F-23)
  let histLimite = HIST_PASO; // sesiones visibles en Historial
  let pararPrivado = null, pararEquipo = null, pararNotas = null, pararMedidas = null;
  let dialogoRes = null, resumenTexto = null; // hoja "Terminar sesión" (F-13) y texto a copiar a mano
  let rpPeriodo = null;       // H16: período del Resumen en Yo (null = la semana pasada); no se guarda
  let rpTexto = null;         // H16: texto del Resumen para copiar a mano si no se pudo compartir
  let insCache = { firma: null, valor: null, records: null }; // H16: insignias y récords propios
  let dialogoEq = null, eqDlg = null;         // hoja del peso de la barra o la máquina
  let dialogoCam = null, camDlg = null;       // H11.1: hoja "Cambiar ejercicio" ({id, q})
  const preguntadosBase = new Set();          // ejercicios por los que ya se preguntó en esta sesión de la app
  let avisoMancuernas = almacen.leer(CLAVE_MANCUERNAS) === true;
  const botonAjustes = document.getElementById("ajustes-btn");
  // H12: instalar la app. Cada apertura (un día distinto) cuenta como visita.
  almacen.guardar(CLAVE_INSTALAR, registrarVisita(almacen.leer(CLAVE_INSTALAR), hoyStr()));
  let pasosInstalar = false;  // iPhone: pasos de "Cómo instalar" desplegados en la tarjeta

  // Migración de la v1.2 (H6). Las claves rutina-* solo se leen.
  const hayV1 = hayRegistrosV1(leerV1().log); // este teléfono tiene registros de la v1.2
  let migracionV1 = null;     // usuarios/{uid}.migracionV1 existe (null = aún no se sabe)
  let avisoV1Cerrado = almacen.leer(CLAVE_AVISO_V1) === true;
  let migrando = false;       // Ajustes muestra la pantalla "Traer mis datos de la v1.2"
  const mig = crearMigracion({
    usuario,
    contenido: () => contenido,
    grupoEfectivo: () => grupoEfectivo(),
    repintar: () => { if (pintado && activo && enAjustes && migrando) repintarPanel(); },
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
  const registroDe = (b) => borradores.get(idDe(b))?.datos || registros.get(idDe(b)) || vacios.get(idDe(b)) || null;

  /**
   * H11.1: "¿Seguro? Tu máximo aquí es 35 kg c/u." si algún peso tecleado es más
   * de 1,5 veces el máximo anotado en ese ejercicio (en otros registros, sin los
   * que parecen un error). Sin registros previos, nada. Nunca bloquea.
   */
  function seguroDe(b, e, series) {
    if (!e || tipoDe(e) !== "peso") return "";
    const kg = Math.max(0, ...seriesQueCuentan(series).map((s) => (s?.kg > 0 ? s.kg : 0)));
    if (!(kg > 0)) return "";
    const max = maximoAnotado(registros.values(), e.id, idDe(b), dudosos());
    return avisoSeguro(kg, max) ? `¿Seguro? Tu máximo aquí es ${fkg(max)} ${unidadKg(e)}.` : "";
  }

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

  // ---------- Peso de la barra o la máquina (H9, F-29) ----------
  const equipoDe = (ejId) => equipoBase.get(ejId);
  /**
   * ¿El ejercicio suma un peso base para esta persona? H12.1: en las máquinas
   * depende de cómo se carga SU máquina (tipoCarga: placas o discos).
   */
  const conBase = (e) => !!e && usaPesoBase(e, equipoDe(e.id));
  /** Equipo que se muestra en la tarjeta y la ficha: el tipo efectivo de la persona (H12.1). */
  const equipoVisto = (e) => equipoEfectivo(e, equipoDe(e?.id));
  /** Registro con la carga total (discos + peso base) si corresponde; si no, el mismo. */
  const conTotal = (r) => { const e = contenido.ejercicios.get(r?.ejercicioId); return e ? cargaTotal(r, equipoDe(r.ejercicioId), e) : r; };
  /** Todos los registros propios con la carga total (para 1RM, "mejoró", tendencia y gráficas). */
  const registrosTotales = () => conCargaTotal(registros.values(), contenido.ejercicios, equipoDe);
  /** Peso base de hoy del ejercicio y su nombre ("la barra" / "la máquina"). */
  const baseDe = (e) => ({ base: pesoBaseActual(equipoDe(e.id), e), nombreBase: nombreBase(e) });

  // ---------- Fuerza: kg equivalentes y sugerencia desde un ejercicio parecido (H10) ----------
  /** config/fuerza (o null: sin él, todo sigue como antes del H10). */
  const fuerza = () => (fuerzaValida(contenido?.fuerza) ? contenido.fuerza : null);
  /** Fases que no sirven para calcular (adaptación, descarga), de config/programa. */
  const sinFallo = () => fasesSinFallo(programa());
  let calib = { firma: null, valor: new Map() };
  let dud = { firma: null, valor: new Set() };
  /** Algo que cambia si cambió algún dato de los que usan la calibración y los dudosos. */
  function firmaDatos() {
    let n = 0, ms = 0;
    for (const r of registros.values()) { n++; if ((r._ms || 0) > ms) ms = r._ms || 0; }
    return [contenido, equipoBase, registrosGrupo, registros, n, ms, hoyStr()];
  }
  const igualFirma = (a, b) => a && a.length === b.length && a.every((x, i) => x === b[i]);
  /**
   * H11.1: ids de los registros que parecen un error (propios y del grupo). No
   * se usan en Kg, Progreso, Ranking, Puntos, la calibración ni la sugerencia.
   */
  function dudosos() {
    const fz = fuerza();
    if (!fz) return new Set();
    const firma = firmaDatos();
    if (igualFirma(dud.firma, firma)) return dud.valor;
    const valor = registrosDudosos({
      registros: [...registros.values(), ...(grupoEfectivo() ? registrosGrupo.filter((r) => r?.uid !== usuario.uid) : [])],
      ejercicios: contenido.ejercicios, equipoDe: (uid, ejId) => (uid === usuario.uid ? equipoDe(ejId) : undefined), fuerza: fz
    });
    dud = { firma, valor };
    return valor;
  }
  /** Registros propios para calcular la fuerza (sin los dudosos). */
  const propiosCalc = () => sinDudosos(registros.values(), dudosos());
  /**
   * Relativas calibradas con los registros propios y los del grupo que ya se
   * escuchan (sin consultas nuevas), sin los dudosos. Se recalcula solo si cambió algún dato.
   */
  function calibrada() {
    const fz = fuerza();
    if (!fz) return new Map();
    const firma = firmaDatos();
    if (igualFirma(calib.firma, firma)) return calib.valor;
    const dd = dudosos();
    const valor = calibrar({
      propios: sinDudosos(registros.values(), dd), grupo: grupoEfectivo() ? sinDudosos(registrosGrupo, dd) : [], uid: usuario.uid,
      ejercicios: contenido.ejercicios, equipoDe, fuerza: fz, hoy: hoyStr(), sinFallo: sinFallo()
    });
    calib = { firma, valor };
    return valor;
  }

  /** Sugerencia desde un ejercicio parecido para un ejercicio SIN vez pasada (F-33), o null. */
  function parecidoDe(b, e, fase) {
    const fz = fuerza();
    if (!fz || !e || tipoDe(e) !== "peso" || !datosFuerza(fz, e.id)) return null;
    const eq = equipoDe(e.id);
    return sugerenciaParecida({
      e, repsMin: b.repsMin, registros: propiosCalc(), fecha: fecha(), ejercicios: contenido.ejercicios, equipoDe,
      fuerza: fz, calibrada: calibrada(), sinFallo: sinFallo(), descarga: esDescarga(fase),
      base: conBase(e)
        ? { usa: true, kg: typeof eq?.pesoBaseKg === "number" ? eq.pesoBaseKg : null, nombre: nombreBase(e) }
        : null
    });
  }

  /**
   * Series de aproximación sobre la carga TOTAL de la vez pasada; si el
   * ejercicio lleva peso base, se muestran los discos a cargar (o "solo la barra").
   */
  function aproxConBase(pasos, e, previo) {
    if (!conBase(e)) return aproximacion(pasos, previo ? kgTrabajo(previo.series) : 0, e.incrementoKg);
    const { base, nombreBase } = baseDe(e);
    const lista = aproximacion(pasos, previo ? kgTrabajo(conTotal(previo).series) : 0, e.incrementoKg);
    if (!base) return lista;
    return lista.map((p) => {
      if (p.kg == null) return p;
      const d = Math.round((p.kg - base) * 100) / 100;
      return d > 0 ? { ...p, kg: d, enDiscos: true } : { ...p, kg: null, soloBase: `solo ${nombreBase}` };
    });
  }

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
    // Equipo de mi gimnasio (F-22) y filtro de molestias (H9, F-23): fuera de
    // Recomendados se ocultan los ejercicios con equipo no disponible o con
    // carga en una articulación que molesta, salvo la habitual y el de la sesión.
    const visible = (x) => x.id === hab?.id || x.id === e?.id ||
      (equipoDisponible(x, equipoNo) && !cargasMolestas(x, privado.molestias).length);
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
   * Imagen de la tarjeta cerrada. Sin miniatura, el mapa muscular. Con
   * miniatura (media.miniatura), va la miniatura y el mapa pasa a la parte
   * abierta (ver detallesHTML). H17: si es un SVG, la animación 2D en línea
   * (con el mapa de respaldo si no carga); tocarla abre el 3D si lo hay.
   */
  function visualHTML(e, bloqueId = "") {
    const src = e?.media?.miniatura;
    if (esSVG(src)) return anim2dHTML(e, { clase: "slot-vis anim", respaldo: mapaDe(e) || "", bloque: bloqueId });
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

  /** Botones Video e Imágenes (H12.1: con `busqueda` si el ejercicio la trae) y "Ver en 3D" (H17). */
  function enlacesHTML(e, bloqueId = "") {
    const l = enlacesTecnica(e);
    return `<div class="links">
          <a href="${esc(l.video)}" target="_blank" rel="noopener">${ICON_PLAY}Video</a>
          <a href="${esc(l.imagenes)}" target="_blank" rel="noopener">${ICON_IMG}Imágenes</a>
          ${boton3DHTML(e, bloqueId)}
        </div>`;
  }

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
  function opcionHTML(b, o, hab, usado, yaEn = null) {
    const ko = discoDe(o.equipo), marcada = o.id === hab.id;
    const hoyActivo = o.id === usado.id && usado.id !== hab.id;
    const noDisp = !equipoDisponible(o, equipoNo); // se ve atenuada, pero no se oculta
    const molesta = cargasMolestas(o, privado.molestias); // H9: también atenuada, con "Carga hombro"
    return `<li class="opt-fila${noDisp || molesta.length ? " no-disp" : ""}">
        <button class="opt" type="button" role="radio" aria-checked="${marcada}" tabindex="${marcada ? 0 : -1}"
          data-usar="${esc(b.id)}" data-ej="${esc(o.id)}">
          <span class="radio k-${ko}">${ICON_CHECK}</span>
          <span class="body">
            <span class="name">${esc(o.nombre)}</span>
            <span class="type k-${ko}">${esc(etiquetaEquipo(equipoVisto(o)))}</span>
            ${noDisp ? `<span class="tag nd">No disponible en tu gimnasio</span>` : ""}
            ${molesta.length ? `<span class="tag nd">Carga ${esc(molesta.map((c) => nombreArticulacion(c).toLocaleLowerCase("es")).join(", "))}</span>` : ""}
            ${yaEn ? tagYaEn(yaEn) : ""}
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
  function filaHTML(b, x, hab, usado, fechaTag = null, extra = "", tambien = null) {
    const k = discoDe(x.equipo), marcada = x.id === hab.id;
    const hoyActivo = x.id === usado.id && usado.id !== hab.id;
    return `<li class="fila-x">
        <button class="opt-radio" type="button" role="radio" aria-checked="${marcada}" tabindex="${marcada ? 0 : -1}"
          aria-label="${esc(x.nombre)}" data-usar="${esc(b.id)}" data-ej="${esc(x.id)}"><span class="radio k-${k}">${ICON_CHECK}</span></button>
        <button class="opt-nombre" type="button" data-ficha="${esc(b.id)}" data-ej="${esc(x.id)}" aria-haspopup="dialog">
          <span class="name">${esc(x.nombre)}</span>
          ${tambien ? `<span class="tambien">también: ${esc(tambien)}</span>` : ""}
          <span class="alt-meta"><span class="type k-${k}">${esc(etiquetaEquipo(equipoVisto(x)))}</span>${hoyActivo ? `<span class="tag hoy">${esc(etiquetaHoy())}</span>` : ""}${extra}${etiquetasHTML(x, fechaTag)}</span>
        </button>
        ${estrellaHTML(b, x)}
      </li>`;
  }

  /**
   * H12.1: ejercicios que ya son la elección (el de la sesión) de OTRO bloque
   * del mismo día → nombre de ese bloque.
   */
  function usadosDelDia(b) {
    const diaId = bloques.get(b.id)?.diaId;
    const m = new Map();
    for (const { b: otro, diaId: d } of bloques.values()) {
      if (d !== diaId || otro.id === b.id) continue;
      const x = habitualDe(otro) ? usadoDe(otro) : null;
      if (x && !m.has(x.id)) m.set(x.id, otro.nombre);
    }
    return m;
  }

  /** Grupo muscular de un ejercicio (el de su músculo principal en config/musculos). */
  const grupoDeEj = (x) => contenido.musculos.get(x.musculoPrincipal)?.grupo || x.musculoPrincipal;

  /** H12.1/H12.2: etiqueta "Ya está en {bloque}" (en todas las listas de la tarjeta). */
  const tagYaEn = (yaEn) => `<span class="tag ya">Ya está en ${esc(yaEn)}</span>`;

  /**
   * Fila de "Ver más" o de la búsqueda, con "Ya está en…" (y, en la búsqueda,
   * dónde se ve ya arriba, "Otro músculo" y "No disponible").
   */
  function filaMasHTML(b, { e: x, yaEn, arriba = null, alias = null }, hab, usado, busqueda = false) {
    const tags = [];
    if (arriba) tags.push(`<span class="tag">${esc(arriba)}</span>`);
    if (yaEn) tags.push(tagYaEn(yaEn));
    if (busqueda && b.grupo && grupoDeEj(x) !== b.grupo) tags.push(`<span class="tag">Otro músculo</span>`);
    if (busqueda && !equipoDisponible(x, equipoNo)) tags.push(`<span class="tag">No disponible en tu gimnasio</span>`);
    return filaHTML(b, x, hab, usado, null, tags.join(""), alias);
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
    // H12.1: los que ya están en otro bloque del día van al final, con la etiqueta.
    const filas = ordenarVerMas(visibles, usadosDelDia(b));
    return `<div class="vm">
        <h4 class="sec">Más alternativas (${visibles.length})</h4>
        ${chips}
        <ul class="opts">${filas.map((f) => filaMasHTML(b, f, hab, usado)).join("")}</ul>
        <button class="btn quiet vermas" type="button" data-vermas="${esc(b.id)}" aria-expanded="true">Ver menos</button>
      </div>`;
  }

  /**
   * "Buscar por nombre" en toda la librería activa (nombre y alias, sin acentos,
   * máx. 30). H12.2: también los que ya se ven arriba, con una etiqueta de dónde
   * están. Con texto, ocupa el lugar de "Ver más".
   */
  function resultadosHTML(b, sec) {
    const q = busquedas.get(b.id) || "";
    if (!q.trim()) return verMasHTML(b, sec.resto, sec.hab, sec.e);
    const lista = buscarPorNombre(contenido.ejercicios, q, 30);
    if (!lista.length) return `<p class="small" role="status">No hay ejercicios con ese nombre.</p>`;
    // H12.3: si apareció solo por un alias, "también: {alias}" debajo del nombre.
    const filas = marcarBusqueda(lista, dondeSeVe(sec), usadosDelDia(b)).map((f) => ({ ...f, alias: lista.alias?.get(f.e.id) || null }));
    return `<div class="vm">
        <h4 class="sec" role="status">Resultados (${lista.length})</h4>
        <ul class="opts">${filas.map((f) => filaMasHTML(b, f, sec.hab, sec.e, true)).join("")}</ul>
      </div>`;
  }

  /** Campo "Buscar por nombre" y, debajo, "Ver más" o los resultados. */
  function masHTML(b, sec) {
    return `<div class="busca-op">
        <input class="field" type="search" id="busca-${esc(b.id)}" data-busca="${esc(b.id)}" value="${esc(busquedas.get(b.id) || "")}"
          placeholder="Buscar por nombre" aria-label="Buscar un ejercicio por nombre" autocomplete="off" enterkeyhint="search">
      </div>
      <div data-mas="${esc(b.id)}">${resultadosHTML(b, sec)}</div>`;
  }

  /** "Me molesta…" (H9, F-23): chips de articulaciones, guardados en el perfil privado. */
  function molestiasHTML(b) {
    const abierta = molestiasAbiertas.has(b.id);
    const n = privado.molestias.size;
    const btn = `<button class="btn molestia-btn${n ? " on" : ""}" type="button" data-accion="molestias" data-bloque-id="${esc(b.id)}"
        aria-expanded="${abierta}" aria-controls="mol-${esc(b.id)}">Me molesta…${n ? ` (${n})` : ""}</button>`;
    if (!abierta) return `<div class="mol">${btn}</div>`;
    return `<div class="mol">${btn}
        <div class="mol-c" id="mol-${esc(b.id)}">
          <div class="chips" role="group" aria-label="Articulaciones que te molestan">${ARTICULACIONES.map((a) =>
            `<button class="chip-f" type="button" data-accion="molestia" data-art="${a.id}" data-bloque-id="${esc(b.id)}" aria-pressed="${privado.molestias.has(a.id)}">${esc(a.txt)}</button>`).join("")}</div>
          <p class="small">Se ocultan las alternativas que cargan esa articulación y en Recomendados se ven atenuadas. Si el dolor sigue, consulta a un profesional.</p>
        </div>
      </div>`;
  }

  /** Nota del ejercicio (H9, F-06): una línea pequeña; al tocarla se edita. */
  function notaHTML(b, e) {
    const t = notas.get(e.id) || "";
    if (notaEditando === b.id) {
      const v = notaBorrador ?? t;
      return `<div class="nota-ed">
          <input class="field nota-campo" id="nota-${esc(b.id)}" type="text" maxlength="200" autocomplete="off" enterkeyhint="done"
            data-nota="${esc(b.id)}" data-ej="${esc(e.id)}" value="${esc(v)}" placeholder="Ej.: asiento en 4, agarre ancho" aria-label="Nota de ${esc(e.nombre)}">
          <span class="small mono nota-n" data-nota-n="${esc(b.id)}">${v.length}/200</span>
        </div>`;
    }
    return `<button class="nota${t ? "" : " vacia"}" type="button" data-accion="editar-nota" data-bloque-id="${esc(b.id)}"
        aria-label="${t ? `Nota: ${esc(t)}. Editar` : `Agregar una nota a ${esc(e.nombre)}`}">${t ? esc(t) : "+ Nota"}</button>`;
  }

  // ---------- Registro más rápido (H13) ----------
  /** Discos de la persona (F-41): los guardados o los de por defecto. */
  const discosLista = () => discosValidos(discos);
  /** Formatos de "por lado" si el ejercicio se carga con discos; si no, null. */
  function discosDe(e) {
    if (!e || !usaDiscos(e, equipoDe(e.id))) return null;
    return {
      corto: (kg) => textoLadoCorto(porLado(kg, discosLista())),
      largo: (kg) => textoLado(porLado(kg, discosLista()))
    };
  }
  /** ¿Se ofrece "Drop set" en la última casilla del bloque? (nunca en adaptación ni descarga) */
  function dropOkDe(e, fase = faseSesion().fase) {
    if (!e) return false;
    return dropPermitido({ equipo: equipoVisto(e), tipo: tipoDe(e), ultima: true, sinFallo: !!fase && sinFallo().has(fase.id) });
  }
  /**
   * ¿La tarjeta está lista para pasar a la siguiente? Todas sus series que
   * cuentan (n/n) y, si tiene un drop set, al menos una caída con reps.
   */
  function tarjetaLista(b) {
    const r = registroDe(b);
    const e = r ? contenido.ejercicios.get(r.ejercicioId) : null;
    if (!e) return false;
    const tipo = tipoDe(e);
    if (seriesValidas(r.series, tipo).length < objetivoDe(b)) return false;
    const d = (r.series || []).find((x) => tipoSerie(x) === "drop");
    return !d || (Array.isArray(d.caidas) && d.caidas.some((c) => c?.reps > 0));
  }
  // ---------- Superserie (H14, F-56) ----------
  // Dos bloques seguidos del día, sin descanso entre ellos y con un solo descanso
  // al final. Solo para la sesión (elecciones.superseries, como soloHoy); la
  // compatibilidad sale de superserie.js con el ejercicio elegido HOY.
  const bloqueDe = (id) => bloques.get(id)?.b || null;
  /** Bloque inmediatamente siguiente en el día (null si es el último). */
  function siguienteBloque(b) {
    const lista = contenido.rutina.dias.find((d) => d.id === bloques.get(b.id)?.diaId)?.bloques || [];
    const i = lista.findIndex((x) => x.id === b.id);
    return i >= 0 ? lista[i + 1] || null : null;
  }
  /** Datos de un bloque para compatibles(): ejercicio de hoy, reps mínimas y casillas de la sesión. */
  const datoSS = (b) => (b ? { ejercicio: usadoDe(b), repsMin: b.repsMin, casillas: objetivoDe(b) } : null);
  /** ¿Tiene un drop set marcado en la sesión? (entonces no se ofrece la superserie) */
  const conDrop = (b) => (registroDe(b)?.series || []).some((x) => tipoSerie(x) === "drop");
  /** Bloques A1 guardados para la fecha de la sesión. */
  const paresGuardados = () => superseriesDe(superseries, fecha());

  /**
   * Superseries de la sesión. porBloque: bloqueId → {a1, a2, lado (0 = A1, 1 = A2), letra};
   * invalidas: las guardadas que ya no se pueden ({a1, motivo}).
   */
  function estadoSuperseries() {
    const porBloque = new Map(), invalidas = [];
    const guardados = paresGuardados();
    if (!guardados.length || !contenido?.rutina) return { porBloque, invalidas };
    const descarga = esDescarga(faseSesion().fase);
    const validos = new Set();
    for (const d of contenido.rutina.dias) {
      const pares = paresDelDia(guardados, (d.bloques || []).map((x) => x.id));
      let i = 0;
      for (const [a1, a2] of pares) {
        validos.add(a1);
        const c = compatibles({ a: datoSS(bloqueDe(a1)), b: datoSS(bloqueDe(a2)), descarga });
        if (!c.ok) { invalidas.push({ a1, motivo: c.motivo }); continue; }
        const letra = letraSuperserie(i++);
        porBloque.set(a1, { a1, a2, lado: 0, letra });
        porBloque.set(a2, { a1, a2, lado: 1, letra });
      }
    }
    for (const a1 of guardados) if (!validos.has(a1)) invalidas.push({ a1, motivo: "ya no es el bloque siguiente" });
    return { porBloque, invalidas };
  }
  /** Superserie activa del bloque (o null). */
  const ssDe = (b) => (b ? estadoSuperseries().porBloque.get(b.id) || null : null);

  /** Botón "Superserie con {B}" en A1: solo si la pareja con el bloque siguiente es compatible. */
  function ofertaSS(b) {
    const B = siguienteBloque(b);
    if (!B) return null;
    const { porBloque } = estadoSuperseries();
    if (porBloque.has(b.id) || porBloque.has(B.id) || conDrop(b) || conDrop(B)) return null;
    const a = datoSS(b), x = datoSS(B);
    if (!compatibles({ a, b: x, descarga: esDescarga(faseSesion().fase) }).ok) return null;
    return { texto: `Superserie con ${nombreCorto(x.ejercicio.nombre)}`, aria: `Superserie con ${x.ejercicio.nombre}, sin descanso entre los dos. Solo esta sesión` };
  }

  /** Guarda los bloques A1 de la sesión (sin escribir si no cambió nada). */
  function fijarPares(lista) {
    const antes = paresGuardados();
    if (antes.length === lista.length && antes.every((x, i) => x === lista[i])) return;
    superseries = { fecha: fecha(), pares: [...lista] };
    guardarSuperseries(usuario.uid, contenido.rutinaId, superseries);
  }

  /**
   * Vuelve a escribir los registros de la sesión de A1 y del bloque siguiente para
   * que lleven (o dejen de llevar) el campo `superserie` (lo decide escribir()).
   */
  function reescribirSS(a1s) {
    for (const a1 of a1s) {
      const b = bloqueDe(a1);
      for (const x of [b, b && siguienteBloque(b)]) {
        if (!x) continue;
        const id = idDe(x);
        guardarYa(id);
        const r = registros.get(id);
        if (r && (r.superserie ?? null) !== (ssDe(x)?.a1 ?? null)) escribir(id, copiar(r));
      }
    }
    pintarSync();
  }

  /** "Superserie con {B}": activa la pareja para esta sesión. */
  function activarSuperserie(a1) {
    const b = bloqueDe(a1);
    if (!b || !ofertaSS(b)) return;
    const B = siguienteBloque(b);
    fijarPares([...paresGuardados(), a1]);
    for (const x of [b, B]) { cerradas.delete(idDe(x)); abiertasAMano.delete(idDe(x)); }
    if (menuSerie && (menuSerie.bloqueId === b.id || menuSerie.bloqueId === B.id)) menuSerie = null;
    reescribirSS([a1]);
    repintarPanel();
    enTarjeta(a1, '[data-accion="quitar-superserie"]')?.focus({ preventScroll: true });
    aviso(`Superserie: ${usadoDe(b)?.nombre} + ${usadoDe(B)?.nombre}. Sin descanso entre los dos.`);
  }

  /** "Quitar": deshace la unión (no borra series), con "Deshacer". */
  function quitarSuperserie(a1) {
    if (!paresGuardados().includes(a1)) return;
    fijarPares(paresGuardados().filter((x) => x !== a1));
    reescribirSS([a1]);
    repintarPanel();
    enTarjeta(a1, '[data-accion="superserie"]')?.focus({ preventScroll: true });
    aviso("Se quitó la superserie.", {
      accion: "Deshacer", ms: MS_DESHACER,
      alTocar: () => {
        const b = bloqueDe(a1);
        if (!b || !ofertaSS(b)) return aviso("Ya no se puede hacer esa superserie.");
        fijarPares([...paresGuardados(), a1]);
        reescribirSS([a1]);
        repintarPanel();
        aviso("Listo, se recuperó la superserie.");
      }
    });
  }

  /**
   * Después de cambiar un ejercicio: quita las superseries que ya no se pueden
   * (y el campo de sus registros). Devuelve el motivo de la primera (o null).
   */
  function revisarSuperseries() {
    const { invalidas } = estadoSuperseries();
    if (!invalidas.length) return null;
    const fuera = new Set(invalidas.map((x) => x.a1));
    fijarPares(paresGuardados().filter((x) => !fuera.has(x)));
    reescribirSS([...fuera]);
    return invalidas[0].motivo;
  }

  /** Filas de la tarjeta (series que cuentan y calentamientos) en la sesión. */
  const filasDe = (b) => filasRegistro(registroDe(b)?.series || [], objetivoDe(b));
  /**
   * Paso de la superserie al completar la serie j del bloque b: {descanso, siguiente, ss}
   * (siguiente = {bloque, j}); null si el bloque no está en una superserie o j es un calentamiento.
   */
  function pasoSS(b, j) {
    const ss = ssDe(b);
    if (!ss) return null;
    const A = [bloqueDe(ss.a1), bloqueDe(ss.a2)];
    const filas = A.map(filasDe);
    const k = filas[ss.lado].find((f) => f.j === j)?.k;
    if (k == null) return null;
    const tipos = A.map((x) => tipoDe(usadoDe(x)));
    const hecha = (p) => serieCompleta(registroDe(A[p.lado])?.series?.[p.j], tipos[p.lado]);
    const r = trasCompletar(ordenAlternado(filas[0], filas[1]), ss.lado, k, hecha);
    return { ss, descanso: r.descanso, siguiente: r.siguiente ? { bloque: A[r.siguiente.lado], j: r.siguiente.j } : null };
  }
  /** ¿Las dos tarjetas de la superserie (o la tarjeta sola) están n/n? */
  function listaPar(b) {
    const ss = ssDe(b);
    return ss ? tarjetaLista(bloqueDe(ss.a1)) && tarjetaLista(bloqueDe(ss.a2)) : tarjetaLista(b);
  }
  /** Ids de registro de la tarjeta y, si está en una superserie, de su pareja. */
  function idsPar(b) {
    const ss = ssDe(b);
    return ss ? [idDe(bloqueDe(ss.a1)), idDe(bloqueDe(ss.a2))] : [idDe(b)];
  }
  /**
   * Pasa al otro ejercicio de la superserie (F-39 con la superserie): la vista va
   * suave a esa serie y, si el teclado estaba abierto (`foco`), el foco va a su
   * primera casilla vacía. Devuelve true si hubo a dónde ir.
   */
  function pasarEnSS(b, j, { foco = false } = {}) {
    if (!pasarSolo) return false;
    const p = pasoSS(b, j);
    if (!p?.siguiente) return false;
    const dest = p.siguiente.bloque;
    const fila = [...vista.querySelectorAll(`input[data-reg="${CSS.escape(dest.id)}"][data-j="${p.siguiente.j}"]:not([data-caida])`)];
    const input = fila.find((x) => !x.value.trim()) || fila[0] || primeraVacia(dest);
    if (foco) input?.focus({ preventScroll: true });
    const suave = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    (input?.closest(".set") || enTarjeta(dest.id, ""))?.scrollIntoView?.({ behavior: suave, block: "center" });
    return true;
  }
  /**
   * Al salir de la casilla que completa una serie de la superserie (sin Enter):
   * un momento después se va al otro ejercicio, salvo que el foco ya esté en otra
   * casilla o se haya tocado algo de las tarjetas hace muy poco.
   */
  function pasoDiferido(b, j) {
    if (!pasarSolo || !ssDe(b)) return;
    clearTimeout(pasoPendiente?.timer);
    pasoPendiente = {
      timer: setTimeout(() => {
        pasoPendiente = null;
        if (!activo || enAjustes || document.querySelector("dialog[open]")) return;
        const a = document.activeElement;
        if (a && a.tagName === "INPUT" && a.dataset?.campo && vista.contains(a)) return;
        const ss = ssDe(b);
        if (!ss) return;
        if ([ss.a1, ss.a2].includes(toqueEn.bloqueId) && Date.now() - toqueEn.ms < 700) return;
        pasarEnSS(b, j);
      }, ESPERA_CIERRE)
    };
  }

  /** Tarjeta cerrada (F-39): una línea con lo hecho; tocarla la vuelve a abrir. */
  function tarjetaCerradaHTML(b, i, e, r) {
    const res = resumenTarjeta(r.series, tipoDe(e));
    const ss = ssDe(b), et = ss ? `${ss.letra}${ss.lado + 1}` : "";
    return `<article class="slot cerrada${ss ? " ss" : ""}" data-bloque="${esc(b.id)}">
        <button class="slot-hecho" type="button" data-accion="reabrir" data-bloque-id="${esc(b.id)}" aria-expanded="false"
          aria-label="${esc(`${et ? `Superserie ${et}. ` : ""}${i + 1} · ${b.nombre}: ${e.nombre}. ${res}. Abrir para corregir`)}">
          <span class="num">${et ? `<span class="ss-tag">${et}</span> ` : ""}${i + 1} · ${esc(b.nombre)}</span>
          <span class="hecho-nombre">${esc(e.nombre)}</span>
          <span class="hecho">${esc(res)}</span>
        </button>
      </article>`;
  }

  function tarjetaHTML(b, i) {
    const { hab, e, rec, ultimo, favs, resto } = seccionesDe(b);
    if (e && cerradas.has(idDe(b))) {
      const r = registroDe(b);
      if (r && seriesValidas(r.series, tipoDe(e)).length) return tarjetaCerradaHTML(b, i, e, r);
      cerradas.delete(idDe(b));
    }
    const tipo = e ? tipoDe(e) : null;
    const previo = e ? previoDe(e, tipo) : null;
    const { fase } = faseSesion();
    const idc = `tc-${esc(b.id)}`;
    const total = rec.length + (ultimo ? 1 : 0) + favs.length + resto.length;
    const cambiable = !!e && total > 1;
    const abierta = cambiable && abiertas.has(b.id);
    const k = e ? discoDe(e.equipo) : "a";
    // H14: superserie activa (A1/A2 con el mismo color).
    const ss = e ? ssDe(b) : null;
    const etSS = ss ? `${ss.letra}${ss.lado + 1}` : "";

    const titulo = `
        <span class="num">${etSS ? `<span class="ss-tag">${etSS}</span> ` : ""}${i + 1} · ${esc(b.nombre)}</span>
        <span class="ex-nombre">${e ? esc(e.nombre) : "Sin ejercicio disponible"}</span>
        ${e ? `<span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(equipoVisto(e)))}</span>` : ""}`;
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
    const otroSS = ss ? usadoDe(bloqueDe(ss.lado ? ss.a1 : ss.a2)) : null;
    const lineaSS = ss ? `<p class="ss-linea"><span>Superserie con <b>${esc(otroSS?.nombre || "")}</b></span>${ss.lado === 0
      ? ` <button class="enlace" type="button" data-accion="quitar-superserie" data-bloque-id="${esc(b.id)}" aria-label="Quitar la superserie con ${esc(otroSS?.nombre || "")}">Quitar</button>` : ""}</p>` : "";

    const consejoAbierto = consejosAbiertos.has(b.id);
    const info = e ? `
        ${e.consejo ? `<button class="tip${consejoAbierto ? " abierto" : ""}" type="button" data-consejo="${esc(b.id)}" aria-expanded="${consejoAbierto}">${esc(e.consejo)}</button>` : ""}
        <p class="musc">${esc(musculosTexto(e))}</p>
        ${notaHTML(b, e)}
        ${enlacesHTML(e, b.id)}`
      : `<p class="small">Las opciones de este bloque no están en la librería. Hay que volver a cargar los datos en Administración.</p>`;

    const arriba = `
      <div class="slot-h${esSVG(e?.media?.miniatura) ? " con-anim" : ""}">
        ${visualHTML(e, b.id)}
        <div class="slot-txt">
          ${cabeza}
          ${marcaHoy}
          ${lineaSS}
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

    // H12.2: "Ya está en…" también en Recomendados, Último hecho y Favoritos (sin cambiar el orden).
    const m = cambiable ? marcarSecciones({ rec, ultimo, favs }, usadosDelDia(b)) : null;
    const opciones = cambiable ? `
      <div class="slot-c" id="${idc}" ${abierta ? "" : "hidden"}>
        ${detallesHTML(e)}
        ${molestiasHTML(b)}
        <div class="secciones" role="radiogroup" aria-label="Ejercicio de ${esc(b.nombre)}">
          ${rec.length ? `<h4 class="sec">Recomendados</h4>
          <ul class="opts">${m.rec.map((f) => opcionHTML(b, f.e, hab, e, f.yaEn)).join("")}</ul>` : ""}
          ${ultimo ? `<h4 class="sec">Último hecho</h4>
          <ul class="opts">${filaHTML(b, ultimo.e, hab, e, fechaCorta(ultimo.fecha), m.ultimo.yaEn ? tagYaEn(m.ultimo.yaEn) : "")}</ul>` : ""}
          ${favs.length ? `<h4 class="sec">Favoritos</h4>
          <ul class="opts">${m.favs.map((f) => filaHTML(b, f.e, hab, e, null, f.yaEn ? tagYaEn(f.yaEn) : "")).join("")}</ul>` : ""}
          ${masHTML(b, { hab, e, rec, ultimo, favs, resto })}
        </div>
      </div>` : "";

    let registro = "";
    if (e) {
      const r = registroDe(b);
      const bAntes = previo ? bloques.get(previo.bloqueId)?.b : null;
      const desc = esDescarga(fase);
      const objetivo = objetivoDe(b, fase);
      const series = r?.series || [];
      const calent = series.filter((x) => tipoSerie(x) === "calentamiento").length;
      registro = registroHTML({
        b, e, tipo,
        series,
        previo,
        rangoAntes: bAntes ? { lo: bAntes.repsMin, hi: bAntes.repsMax } : null,
        objetivo, rpe: rpeDe(fase), descarga: desc,
        masSerie: desc && objetivo < (b.series || 1),
        // H9: peso de la barra o la máquina (la sugerencia usa la carga total) y "kg c/u".
        // H12.1: en una máquina de placas, un botón pequeño para cambiar cómo se carga.
        carga: conBase(e) ? { ...baseDe(e), etiqueta: etiquetaBase(e, equipoDe(e.id)), seriesPrevio: previo ? conTotal(previo).series : null }
          : cargaElegible(e) && tipoCarga(e, equipoDe(e.id)) === "placas" ? { placas: true, etiqueta: "Placas · cambiar" } : null,
        unidad: porUnidad(e) && tipo === "peso" ? (e.equipo === "kettlebell" ? "kettlebell" : "mancuerna") : "",
        nota: porUnidad(e) && tipo === "peso" && !avisoMancuernas ? `Anota el peso de una ${e.equipo === "kettlebell" ? "kettlebell" : "mancuerna"}.` : "",
        // H10: sin vez pasada, sugerencia desde un ejercicio parecido (si hay datos de fuerza).
        parecido: previo ? null : parecidoDe(b, e, fase),
        porQueAbierto: porQueAbiertos.has(b.id),
        seguro: seguroDe(b, e, r?.series || []),
        // H12.3: botón para pasar a la otra versión de la máquina (se ve solo con la tarjeta
        // desplegada: lo oculta el CSS, porque abrir la tarjeta no la repinta) y aviso si
        // antes se marcó la carga contraria de una máquina con carga fija.
        pareja: cambiable ? parejaDe(e, contenido.ejercicios) : null,
        avisoCarga: avisoCargaDe(e, cambiable),
        // H13: discos por lado, menú del tipo de serie, drop set y "+ calentamiento".
        discos: discosDe(e),
        menu: menuSerie?.bloqueId === b.id ? menuSerie.j : null,
        dropOk: !ss && dropOkDe(e, fase), // H14: dentro de una superserie no se ofrece drop set
        avisoDrop: avisoDrop(equipoVisto(e)),
        masCalentamiento: tipo !== "tiempo" && calent < MAX_CALENT && series.length < MAX_SERIES,
        superserie: ss ? null : ofertaSS(b) // H14: "Superserie con {B}"
      });
    }

    return `<article class="slot${abierta ? " abierta" : ""}${ss ? " ss" : ""}" data-bloque="${esc(b.id)}">${arriba}${opciones}${registro}</article>`;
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
    return aproxConBase(pasos, e, previo);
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
      aprox = { nombre: e0.nombre, pasos: aproxConBase(pasos, e0, prev), sinHistorial: !(kg > 0) };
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
      ${tarjetaInstalar()}
      ${avisoRutinaHTML()}
      ${barraProgramaHTML({ n, fase, abierta: barraAbierta })}
      <section class="dayhead">
        <div class="eyebrow">${esc(rutina.nombre || "")}${esHoy ? ` · <span class="hoy">Hoy</span>` : ""}</div>
        <h2>${esc(dia.nombre)}</h2>
        ${dia.desc ? `<p>${esc(dia.desc)}</p>` : ""}
        ${dia.tiempo ? `<p class="small">≈ ${esc(dia.tiempo)}</p>` : ""}
        ${musculosHoyHTML(dia)}
      </section>
      ${avisoInicio()}
      ${avisoV1HTML()}
      ${avisoMolestiasHTML()}
      ${sesionHTML({ fecha: fecha(), hoy: hoyStr(), sync: syncActual() })}
      ${avisoDescargaHTML(fase)}
      ${calentamientoDia(dia)}
      <div class="slots">${lista.length ? lista.map(tarjetaHTML).join("") : `<p class="small">Este día no tiene ejercicios.</p>`}</div>
      ${dia.cardio ? `<div class="cardio"><b>Cardio:</b> ${esc(dia.cardio)}</div>` : ""}
      ${hayRegistrosEn(fecha()) ? `<div class="btns col terminar"><button class="btn primary grande" type="button" data-accion="terminar-sesion">Terminar sesión</button></div>` : ""}`;
  }

  // ---------- Instalar la app (H12) ----------
  /** Tarjeta "Instala Gymbrosio" arriba de la vista de día (regla en instalar.js). */
  function tarjetaInstalar() {
    const estado = estadoInstalacion();
    return mostrarTarjeta({ estado, guardado: almacen.leer(CLAVE_INSTALAR), hoy: hoyStr() })
      ? tarjetaInstalarHTML(estado, pasosInstalar) : "";
  }

  /** Botón "Instalar" (tarjeta o Ajustes → App): abre el aviso del navegador. */
  async function tocarInstalar() {
    const r = await instalar();
    if (!activo) return;
    if (r === "aceptada") aviso("Listo. Gymbrosio quedó en tu pantalla de inicio.");
    else if (r === "rechazada") almacen.guardar(CLAVE_INSTALAR, ocultarInstalar(almacen.leer(CLAVE_INSTALAR), hoyStr()));
    if (pintado && contenido?.rutina) repintarPanel();
  }

  /** "Ahora no": la tarjeta se oculta 30 días en este teléfono (con "Deshacer"). */
  function ahoraNoInstalar() {
    const antes = almacen.leer(CLAVE_INSTALAR);
    almacen.guardar(CLAVE_INSTALAR, ocultarInstalar(antes, hoyStr()));
    pasosInstalar = false;
    repintarPanel();
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    aviso("Listo. Puedes instalarla cuando quieras desde Ajustes → App.", {
      accion: "Deshacer",
      alTocar: () => { almacen.guardar(CLAVE_INSTALAR, antes); if (activo && pintado) repintarPanel(); }
    });
  }

  /** ¿Hay registros con series en esa fecha? (para "Terminar sesión") */
  function hayRegistrosEn(f) {
    for (const r of registros.values()) {
      if (r.fecha === f && seriesValidas(r.series, tipoDe(contenido.ejercicios.get(r.ejercicioId))).length) return true;
    }
    return false;
  }

  /** Aviso discreto (H9, F-23): el filtro de molestias está activo. */
  function avisoMolestiasHTML() {
    if (!privado.molestias.size) return "";
    const lista = ARTICULACIONES.filter((a) => privado.molestias.has(a.id)).map((a) => a.txt.toLocaleLowerCase("es")).join(", ");
    return `<div class="aviso-v1 aviso-mol" role="note">
        <span>Filtro de molestias activo <span class="small">(${esc(lista)})</span></span>
        <button class="btn quiet" type="button" data-accion="quitar-molestias">Quitar</button>
      </div>`;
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
    for (const p of perfilesGrupo.values()) {
      asegurarRutina(p.rutinaId);
      (p.historialRutinas || []).forEach((h) => asegurarRutina(h.rutinaId)); // H16: bloques completos del grupo
    }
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
  // H9: con la carga total (discos + barra o máquina) para el 1RM, "mejoró", la tendencia y la gráfica.
  const progreso = () => progresoDe({
    registros: registrosTotales(), ejercicios: contenido.ejercicios, rutina: contenido.rutina, hoy: hoyStr(),
    descarga: descargaIds()
  });

  // ---------- Resumen e insignias (H16, F-43 y F-44) ----------
  // Todo con los registros que ya están en el teléfono: no se guarda nada nuevo.
  /** Rutinas por id (la actual y las ya leídas), para las insignias de bloque completo. */
  const rutinasPorId = { get: (id) => rutinaDeId(id) };
  const historialEfectivo = () => (historial.length ? historial : historialInicial(contenido.rutinaId, fechaInicio));
  /** Insignias y récords propios (carga total; sin los dudosos en los récords). Solo se recalculan si cambió algún dato. */
  function misInsignias() {
    const firma = [...firmaDatos(), historial, fechaInicio, contenido.rutina, rutinas.size];
    if (igualFirma(insCache.firma, firma)) return insCache;
    const op = { registros: [...registros.values()], ejercicios: contenido.ejercicios, total: conTotal, dudosos: dudosos() };
    insCache = {
      firma,
      valor: insigniasDe({ ...op, rutina: contenido.rutina, rutinas: rutinasPorId, historialRutinas: historialEfectivo(), hoy: hoyStr() }),
      records: recordsDe(op)
    };
    return insCache;
  }
  const semanaPasada = () => moverPeriodo(periodoDe("semana", hoyStr()), -1);
  const periodoVisible = () => rpPeriodo || semanaPasada();
  /** Resumen de un período. `conPeso`: el cambio de peso corporal (solo la vista propia, nunca al compartir). */
  function resumenDe(periodo, conPeso = true) {
    const ins = misInsignias();
    return resumenPeriodo({
      periodo, registros: [...registros.values()], ejercicios: contenido.ejercicios, rutina: contenido.rutina, hoy: hoyStr(),
      descarga: descargaIds(), total: conTotal, dudosos: dudosos(), medidas: conPeso ? medidas : null, insignias: ins.valor, records: ins.records
    });
  }
  /** Tarjeta "Tu semana": de lunes a miércoles, la semana que terminó (si tuvo sesiones y no se ocultó). */
  function tuSemanaVisible() {
    const hoy = hoyStr();
    const [a, m, d] = hoy.split("-").map(Number);
    if ((new Date(a, m - 1, d).getDay() + 6) % 7 > 2) return "";
    const p = semanaPasada();
    if (almacen.leer(CLAVE_TU_SEMANA)?.ini === p.ini) return "";
    const res = resumenDe(p, false);
    return res.sesiones ? tuSemanaHTML({ res, hoy }) : "";
  }
  /** Lo que H16 suma a Yo: "Tu semana", el Resumen y las Insignias. */
  function yoExtra() {
    const hoy = hoyStr();
    const p = periodoVisible();
    let primero = null;
    for (const r of registros.values()) if (r?.fecha && (!primero || r.fecha < primero)) primero = r.fecha;
    return {
      tuSemana: tuSemanaVisible(),
      resumen: resumenPeriodoHTML({ res: resumenDe(p), hoy, puedeAntes: !!primero && moverPeriodo(p, -1).fin >= primero, puedeDespues: p.fin < hoy, manual: rpTexto }),
      insignias: insigniasHTML({ res: misInsignias().valor, hoy })
    };
  }
  /** Semana · Mes · Año: la semana vuelve a la pasada; el mes y el año abren el actual. */
  function cambiarPeriodo(tipo) {
    rpPeriodo = tipo === "mes" || tipo === "anio" ? periodoDe(tipo, hoyStr()) : null;
    rpTexto = null;
    repintarPanel();
  }
  function moverResumen(n) {
    const p = moverPeriodo(periodoVisible(), n);
    if (p.ini > hoyStr()) return;
    rpPeriodo = p;
    rpTexto = null;
    repintarPanel();
    const b = vista.querySelector(`[data-accion="rp-mover"][data-n="${n}"]`);
    if (b?.disabled) vista.querySelector(`[data-accion="rp-mover"][data-n="${-n}"]`)?.focus({ preventScroll: true });
  }
  async function compartirPeriodo() {
    const texto = textoCompartir(resumenDe(periodoVisible(), false), hoyStr()); // sin el peso corporal
    const r = await compartirTexto(texto);
    if (r === "copiado") aviso("Resumen copiado. Pégalo en el chat del grupo.");
    else if (r === "manual") {
      rpTexto = texto;
      repintarPanel();
      vista.querySelector("#rp-manual")?.select();
    }
  }
  function verResumenSemana() {
    rpPeriodo = null;
    rpTexto = null;
    repintarPanel();
    const sec = vista.querySelector("#resumen");
    sec?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    sec?.focus({ preventScroll: true });
  }
  function ocultarTuSemana() {
    almacen.guardar(CLAVE_TU_SEMANA, { ini: semanaPasada().ini });
    repintarPanel();
    vista.querySelector("#resumen")?.focus({ preventScroll: true });
  }
  /** Insignias que se ganaron con los registros de esa fecha (con y sin ellos). */
  function insigniasDeFecha(f) {
    const con = misInsignias().valor;
    if (!con) return [];
    const sin = insigniasDe({
      registros: [...registros.values()].filter((r) => r?.fecha !== f), ejercicios: contenido.ejercicios, rutina: contenido.rutina,
      rutinas: rutinasPorId, historialRutinas: historialEfectivo(), hoy: hoyStr(), total: conTotal, dudosos: dudosos()
    });
    return insigniasNuevas(con, sin);
  }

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
      // H9: los registros propios van con la carga total (igual que en Yo).
      const regs = m.esYo ? registrosTotales() : porUid.get(m.uid) || [];
      if (m.esYo || datosGrupoListos) resumenes.set(m.uid, resumenMiembro({ registros: regs, ejercicios, rutina: rutinaDe(m.uid), hoy, descarga: descargaIds() }));
    }
    // H9: progreso corporal de quien lo comparte: SOLO el cambio, nunca el peso ni la cintura.
    const cuerpo = new Map();
    for (const m of ms) {
      // El propio se calcula aquí (sale al momento, también sin señal); el de los
      // demás sale de su cuerpoCompartido, solo si es de este grupo.
      const doc = cuerpoGrupo.get(m.uid);
      const txt = m.esYo ? (medidasCompartidas() ? cambioCorporal(medidas, hoy) : null)
        : doc?.grupoId === grupo.id ? textoCambio(doc) : null;
      if (txt) cuerpo.set(m.uid, txt);
    }
    const opciones = ejerciciosDelGrupo(porUid, ejercicios);
    const cid = opciones.some((o) => o.id === compararId) ? compararId : null;
    const comparacion = cid ? compararEjercicio({ ejercicioId: cid, miembros: ms, registrosPorUid: porUid, ejercicios, hoy, descarga: descargaIds() }) : null;
    // H11 (F-14): constancia de cada miembro con los días previstos de SU rutina (sin pesos ni rankings).
    const cst = new Map();
    for (const m of ms) {
      const rut = rutinaDe(m.uid);
      cst.set(m.uid, rut ? constanciaDe({ registros: porUid.get(m.uid) || [], ejercicios, previstos: previstosDe(rut), hoy }) : null);
    }
    // H16 (F-44): insignias de cada miembro con sus registros, SU rutina y su historial (sin pesos ni datos personales).
    // Los registros de los demás usan el peso base guardado en cada registro (su equipo no se lee).
    const ins = new Map();
    const totalAjeno = (r) => { const e = ejercicios.get(r?.ejercicioId); return e ? cargaTotal(r, undefined, e) : r; };
    for (const m of ms) {
      const rut = rutinaDe(m.uid);
      if (!rut) continue;
      const res = m.esYo ? misInsignias().valor : datosGrupoListos ? insigniasDe({
        registros: porUid.get(m.uid) || [], ejercicios, rutina: rut, rutinas: rutinasPorId,
        historialRutinas: perfilesGrupo.get(m.uid)?.historialRutinas || [], hoy, total: totalAjeno, dudosos: dudosos()
      }) : null;
      const r = resumenInsignias(res);
      if (r) ins.set(m.uid, r);
    }
    return grupoHTML({
      grupo, miembros: ms, resumenes, cargando: !datosGrupoListos, rutinaDe, hoy, semana: semanaDe(hoy),
      opciones, compararId: cid, comparacion, cuerpo, constancia: { porUid: cst, racha: rachaGrupo([...cst.values()], hoy) }, insignias: ins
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
      campoNuevo: borradorGrupoNuevo ?? "", campoNombre: borradorGrupoNombre ?? grupo?.nombre ?? "", link: linkManual,
      extra: compartirCuerpoHTML({ on: privado.compartirCuerpo, conGrupo: !!grupo }) +
        compartirFuerzaHTML({ on: privado.compartirFuerza, conGrupo: !!grupo, hayPuntos: puntosValidos(fuerza()), hayPeso: !!pesoCorporal(medidas, hoyStr()) })
    });
  }

  /** Ejercicios de Ajustes → Mi equipo: barra, Smith o máquina (H12.1: también las de placas). */
  const conEquipo = (e) => !!e && (preguntaCarga(e) || conBase(e));
  /** Los que tienen documento de equipo y los de la rutina actual que lo admiten. */
  function itemsEquipo() {
    const ids = new Set(equipoBase.keys());
    for (const { b } of bloques.values()) { const e = habitualDe(b); if (conEquipo(e)) ids.add(e.id); }
    return [...ids].map((id) => contenido.ejercicios.get(id)).filter(conEquipo)
      .sort((a, c) => a.nombre.localeCompare(c.nombre, "es")).map((e) => ({ e, equipo: equipoDe(e.id) }));
  }

  /** Pantalla de Ajustes (H9, F-38). */
  function ajustesHTML() {
    if (migrando) return ajustesPantallaHTML({ partes: {}, migracion: mig.html() });
    const hoy = hoyStr();
    return ajustesPantallaHTML({
      partes: {
        "aj-rutina": miRutinaAjustes() + ajustesProgramaHTML({ programa: programa(), fechaInicio, propuesta: propuesta(), hoyFase: faseEn(hoy), hoy }),
        "aj-perfil": perfilHTML({
          privado, campos: borradorPerfil, hoy, pesoSemana: resumenCuerpo(medidas, hoy).esta?.prom ?? null,
          ultimo: ultimoPeso(medidas), inicial: pesoInicial(medidas)
        }),
        "aj-equipo": miEquipoSeccionHTML({
          items: itemsEquipo(), equipoNo,
          discos: { lista: discosLista(), defecto: DISCOS_DEFECTO, borrador: borradorDisco }
        }),
        "aj-descanso": ajustesDescansoHTML({ auto: autoDescanso, pantalla, hayWakeLock: descanso.hayWakeLock(), pasar: pasarSolo }),
        "aj-grupo": grupoAjustes(),
        "aj-app": appSeccionHTML(estadoInstalacion()),
        "aj-cuenta": cuentaAjustesHTML({
          nombreCampo: borradorNombre ?? nombreVisible ?? "", nombreGoogle, nombre: nombre(), usuario, esAdmin, version: VERSION, avatar: avatarHTML()
        }),
        "aj-datos": datosHTML(migracionV1 === true, { series: contarSeries(datosExportar()), medidas: hayMedidas(medidas) })
      }
    });
  }

  // ---------- Descargar mis datos (H15, F-46) ----------
  /**
   * Lo que ya está cargado en el teléfono (sin consultas nuevas: funciona sin
   * señal). Solo los registros PROPIOS (nunca los del grupo) y la librería y
   * rutinas para los nombres.
   */
  const datosExportar = () => ({
    registros: registros.values(), ejercicios: contenido.ejercicios, rutinaActual: contenido.rutina,
    rutinaDe: rutinaDeId, equipoDe, programa: programa(), fechaInicio: fechaInicio || propuesta(), historialRutinas: historial
  });

  /** Arma el CSV y lo descarga (plataforma.js). `cual`: "entrenamientos" | "medidas". */
  async function exportarDatos(cual) {
    guardarTodo(); // lo tecleado y todavía sin guardar también entra
    const nombre = nombreArchivo(cual, hoyStr());
    const { texto } = cual === "medidas" ? csvMedidas(medidas) : csvEntrenamientos(datosExportar());
    let r;
    try { r = await descargarArchivo({ nombre, texto, tipo: TIPO_CSV }); } catch (e) { console.error(e); r = "no-disponible"; }
    if (r === "descargado" || r === "compartido") aviso(`Listo: ${nombre}`);
    else if (r === "no-disponible") aviso("Este navegador no deja descargar archivos. Abre Gymbrosio en Chrome o Safari.", { ms: 8000 });
  }

  /** Sección Cuerpo de Progreso → Yo (H9, F-05). */
  function cuerpoSeccion() {
    const hoy = hoyStr();
    const recientes = [...medidas].sort((a, c) => (a.fecha < c.fecha ? 1 : -1)).slice(0, 8);
    return cuerpoHTML({
      r: resumenCuerpo(medidas, hoy), recientes, hoy, compartido: medidasCompartidas(),
      campos: { fecha: borradorMedida.fecha || hoy, peso: borradorMedida.peso, cintura: borradorMedida.cintura },
      inicial: pesoInicial(medidas), pesoHoy: borradorPesoHoy
    });
  }

  /** "Incluye la barra (20 kg)" para las tarjetas de Yo (H9): ahí los kg son la carga total. */
  function notaBaseCorta(ejId) {
    const e = contenido.ejercicios.get(ejId);
    const base = conBase(e) ? pesoBaseActual(equipoDe(ejId), e) : 0;
    return base ? `Incluye ${nombreBase(e)} (${f1(base)} kg)` : "";
  }

  /** Nombre de una fase por su id (de config/programa). */
  const nombreFaseId = (id) => {
    const f = (programa()?.fases || []).find((x) => x.id === id);
    return f?.nombre || "";
  };

  // ---------- Fuerza por grupo muscular (H11, F-17; H11.1) ----------
  /** Forma de contar el volumen (config/musculos.volumen o los valores por defecto). */
  const volCfg = () => volumenConfig(contenido?.volumenMus);
  /** Regiones del cuerpo con sus grupos ([] si config/musculos no las trae: solo vista detallada). */
  const regionesCfg = () => regionesDe(contenido?.regiones, contenido?.grupos || []);
  /**
   * Datos de entrada de fuerza-grupos.js para unos registros (los de otro
   * miembro: sin equipo, usan su pesoBaseKg). H11.1: sin los registros que parecen un error.
   */
  const opFuerza = (regs, equipoFn = () => undefined) => ({
    registros: sinDudosos(regs, dudosos()), ejercicios: contenido.ejercicios, musculos: contenido.musculos, equipoDe: equipoFn,
    fuerza: fuerza(), calibrada: calibrada(), sinFallo: sinFallo(), hoy: hoyStr()
  });
  /** Puntos de fuerza propios (o null sin datos de puntos o sin peso corporal). */
  function misPuntos(peso = pesoCorporal(medidas, hoyStr())) {
    if (!puntosValidos(fuerza()) || !peso) return null;
    return puntosPorGrupo({ ...opFuerza([...registros.values()], equipoDe), peso: peso.kg, sexo: privado.sexo });
  }
  function guardarEstadoArana() {
    const { vista: v, nivel, kgModo, progModo, base, comparar } = estadoArana;
    almacen.guardar(CLAVE_FUERZA, { v: 2, vista: v, nivel, kgModo, progModo, base, comparar, ocultos: [...estadoArana.ocultos], ocultosSimple: [...estadoArana.ocultosSimple] });
  }

  /** Nombre, unidad y ancla de un ejercicio para los textos del gráfico. */
  function infoEj(id) {
    const fz = fuerza();
    const e = contenido.ejercicios.get(id);
    const df = fz ? datosFuerza(fz, id) : null;
    const anc = df ? contenido.ejercicios.get(df.ancla) : null;
    return {
      nombre: e?.nombre || id, unidad: unidadKg(e),
      ancla: df && df.ancla !== id ? anc?.nombre || df.ancla : null,
      anclaUnidad: df ? unidadKg(anc || e) : "kg",
      anclaMult: df ? datosFuerza(fz, df.ancla)?.multiplicador || 1 : 1,
      nombreBase: nombreBase(e)
    };
  }

  /** H11.1: registros propios que parecen un error, para el aviso de arriba de Fuerza. */
  function dudososPropios() {
    const dd = dudosos();
    if (!dd.size) return [];
    const out = [];
    for (const id of dd) {
      const r = registros.get(id);
      if (!r) continue;
      const e = contenido.ejercicios.get(r.ejercicioId);
      const s = serieDudosa(r, e, equipoDe(r.ejercicioId));
      out.push({ id, nombre: e?.nombre || r.ejercicioId, serie: s ? `${fkg(s.kg)} ${unidadKg(e)} × ${s.reps}` : textoSeries(r.series, tipoDe(e)), fecha: r.fecha, abierto: dudAbiertos.has(id) });
    }
    return out.sort((a, c) => (a.fecha < c.fecha ? 1 : a.fecha > c.fecha ? -1 : 0));
  }

  /** Progreso → Fuerza: gráfico de araña. */
  function fuerzaVistaHTML() {
    const fz = fuerza(), hoy = hoyStr();
    const conG = !!grupo;
    const hayP = puntosValidos(fz);
    const v = vistaEfectiva(estadoArana.vista, { conGrupo: conG, hayFuerza: !!fz });
    const regs = regionesCfg();
    const simple = regs.length > 0 && estadoArana.nivel === "simple";
    const vol = volCfg();
    const comparar = conG && estadoArana.comparar;
    const ms = conG ? miembros() : [{ uid: usuario.uid, nombre: nombre(), foto: "", esYo: true }];
    const porUid = conG ? registrosPorUid(ms) : new Map([[usuario.uid, [...registros.values()]]]);
    const peso = pesoCorporal(medidas, hoy);
    const otrosHacenFalta = comparar || v === "ranking";
    let noComparten = 0;
    const lista = [];
    for (const m of ms) {
      if (!m.esYo && !otrosHacenFalta) continue;
      const regsM = porUid.get(m.uid) || [];
      const eqFn = m.esYo ? equipoDe : () => undefined;
      const op = opFuerza(regsM, eqFn);
      const d = { uid: m.uid, nombre: m.nombre, esYo: m.esYo, fuerza: new Map(), progreso: new Map(), volumen: new Map(), puntos: null };
      if (fz && (v === "kg" || v === "ranking")) d.fuerza = fuerzaPorGrupo(op);
      if (v === "progreso") d.progreso = progresoPorEjercicio({ ...op, base: estadoArana.base, modo: estadoArana.progModo });
      // El volumen cuenta todas las series (un peso mal anotado no cambia cuántas series hiciste).
      if (v === "volumen") d.volumen = volumenPorGrupo({ ...op, registros: regsM, factor: vol.indirectas });
      if (v === "puntos") {
        if (m.esYo) d.puntos = misPuntos(peso)?.porGrupo || null;
        else {
          const doc = fuerzaGrupo.get(m.uid);
          if (doc?.grupoId !== grupo?.id || !Object.keys(doc.puntos || {}).length) { noComparten++; continue; }
          d.puntos = new Map(Object.entries(doc.puntos).map(([g, x]) => [g, { puntos: x, nivel: hayP ? nivelDe(x, fz.puntos.niveles) : null, aprox: false }]));
        }
      }
      if (simple) {
        // Vista simple: un eje por región; los mapas por grupo quedan en `sub` para la tabla.
        d.sub = { fuerza: d.fuerza, progreso: d.progreso, volumen: d.volumen, puntos: d.puntos };
        d.fuerza = porRegion(d.fuerza, regs, kgRegion);
        d.progreso = porRegion(d.progreso, regs, progresoRegion);
        d.volumen = porRegion(d.volumen, regs, volumenRegion);
        d.puntos = d.puntos ? porRegion(d.puntos, regs, (l) => puntosRegion(l, fz?.puntos?.niveles)) : null;
      }
      lista.push(d);
    }
    const grupos = contenido.grupos || [];
    const porIdG = new Map(grupos.map((g) => [g.id, g]));
    const md = v === "puntos" && (!hayP || !peso) ? null : modeloArana({
      vista: v, kgModo: estadoArana.kgModo, comparar, ejes: simple ? regs : grupos,
      ocultos: simple ? estadoArana.ocultosSimple : estadoArana.ocultos, miembros: lista, ej: infoEj,
      hijos: simple ? new Map(regs.map((r) => [r.id, r.grupos.map((id) => porIdG.get(id)).filter(Boolean)])) : null,
      volumen: vol, grupos
    });
    return fuerzaHTML({
      estado: { ...estadoArana, vista: v, nivel: simple ? "simple" : "detallada" }, conGrupo: conG, md,
      semanas: Math.round(ventanaDe(fz) / 7), hayFuerza: !!fz, hayPuntos: hayP, hayRegiones: regs.length > 0, regiones: regs,
      volumen: vol, esAdmin, dudosos: dudososPropios(),
      puntos: { sinPeso: !peso, sinSexo: privado.sexo !== "hombre" && privado.sexo !== "mujer", pesoViejo: !!peso?.viejo, peso, noComparten }
    });
  }

  /** Cambios del gráfico de araña (vista, nivel, sub-selectores, chips, regiones, eje tocado, desplegable). */
  function cambiarArana(campo, valor, extra = null) {
    const ocultos = estadoArana.nivel === "simple" && regionesCfg().length ? estadoArana.ocultosSimple : estadoArana.ocultos;
    if (campo === "chip") ocultos.has(valor) ? ocultos.delete(valor) : ocultos.add(valor);
    else if (campo === "region") {
      // Toda la región: si estaba completa, se quita; si no, se pone entera.
      for (const g of extra.grupos) extra.todos ? ocultos.add(g) : ocultos.delete(g);
    } else if (campo === "eje") estadoArana.eje = estadoArana.eje === valor ? null : valor;
    else if (campo === "chips") estadoArana.chipsAbiertos = !estadoArana.chipsAbiertos;
    else {
      estadoArana[campo] = valor;
      if (campo === "vista" || campo === "nivel") estadoArana.eje = null;
    }
    if (campo !== "eje" && campo !== "chips") guardarEstadoArana();
    repintarPanel();
  }

  // ---------- Calidad de los datos (H11.1) ----------
  /** Copia local inmediata de un registro cambiado aquí (Firestore la confirma después). */
  function registroLocal(id, r) {
    registros.set(id, { ...r, id, _ms: Date.now() });
    firmas.set(id, firma(r));
    locales.set(id, registros.get(id));
    syncPendiente = true;
  }

  /** "Ver registro" / "Corregir": abre ese día con esa fecha (si es de la rutina actual). */
  function verRegistro(f, diaId, rutinaId) {
    if (!f) return;
    if ((rutinaId && rutinaId !== contenido.rutinaId) || !contenido.rutina.dias.some((d) => d.id === diaId)) {
      return aviso("Ese registro es de otra rutina: lo encuentras en Progreso → Historial.");
    }
    if (detalle) cerrarDetalle();
    abrirSesionHist(f, diaId);
  }

  /** "Es correcto": el registro vuelve a contar (confirmado: true), con "Deshacer". */
  function marcarCorrecto(id) {
    const r = registros.get(id);
    if (!r) return;
    const g = grupoEfectivo();
    confirmarRegistro(id, g, true);
    registroLocal(id, { ...r, confirmado: true, grupoId: g });
    dudAbiertos.delete(id);
    repintarPanel();
    aviso("Listo: ese registro se cuenta.", {
      accion: "Deshacer", ms: MS_DESHACER,
      alTocar: () => {
        const x = registros.get(id);
        if (!x) return;
        const gg = grupoEfectivo();
        confirmarRegistro(id, gg, false);
        const { confirmado, ...resto } = x;
        registroLocal(id, { ...resto, grupoId: gg });
        repintarPanel();
      }
    });
  }

  /** Bloque de la rutina de un registro (o null si su rutina no está en el teléfono). */
  function bloqueDeRegistro(r) {
    const rut = !r.rutinaId || r.rutinaId === contenido.rutinaId ? contenido.rutina : rutinaDeId(r.rutinaId);
    for (const d of rut?.dias || []) for (const b of d.bloques || []) if (b.id === r.bloqueId) return b;
    return null;
  }

  /** Hoja "Cambiar ejercicio" de un registro (H11.1). */
  function abrirCambio(id) {
    const r = registros.get(id);
    if (!r) return;
    guardarTodo();
    if (!dialogoCam) {
      dialogoCam = document.createElement("dialog");
      dialogoCam.className = "ficha cambiar";
      dialogoCam.setAttribute("aria-labelledby", "cam-t");
      document.body.appendChild(dialogoCam);
      dialogoCam.addEventListener("click", (ev) => {
        if (ev.target === dialogoCam) return dialogoCam.close();
        const t = ev.target.closest("[data-cerrar],[data-accion]");
        if (!t) return;
        if (t.hasAttribute("data-cerrar")) dialogoCam.close();
        else if (t.dataset.accion === "cam-elegir") elegirCambio(t.dataset.ej);
      }, senal);
      dialogoCam.addEventListener("input", (ev) => {
        if (ev.target.id !== "cam-q" || !camDlg) return;
        camDlg.q = ev.target.value;
        const l = dialogoCam.querySelector("#cam-lista");
        if (l) l.innerHTML = listaCambioHTML(opcionesDeCambio(), camDlg.q);
      }, senal);
      dialogoCam.addEventListener("close", () => { const v = camDlg?.volver; camDlg = null; if (v?.isConnected) v.focus({ preventScroll: true }); }, senal);
    }
    camDlg = { id, q: "", volver: document.activeElement };
    const e = contenido.ejercicios.get(r.ejercicioId);
    dialogoCam.innerHTML = cambiarHTML({ nombre: e?.nombre || r.ejercicioId, fecha: r.fecha, series: textoSeries(r.series, tipoDe(e)), lista: listaCambioHTML(opcionesDeCambio()) });
    if (!dialogoCam.open) dialogoCam.showModal();
    dialogoCam.querySelector("#cam-t")?.focus({ preventScroll: true });
  }

  const opcionesDeCambio = () => {
    const r = registros.get(camDlg?.id);
    return r ? opcionesCambio({ registro: r, bloque: bloqueDeRegistro(r), ejercicios: contenido.ejercicios, q: camDlg.q }) : { bloque: [], parecidos: [], busqueda: [] };
  };

  /**
   * Cambia el ejercicio del registro (mismo documento, misma fecha y series),
   * con confirmación dentro de la app y "Deshacer".
   */
  async function elegirCambio(ejId) {
    const id = camDlg?.id;
    const r = id && registros.get(id);
    const nuevo = contenido.ejercicios.get(ejId);
    if (!r || !nuevo || r.ejercicioId === ejId) return;
    const viejo = contenido.ejercicios.get(r.ejercicioId)?.nombre || r.ejercicioId;
    dialogoCam.close();
    const ok = await confirmar({
      titulo: `¿Cambiar a ${nuevo.nombre}?`,
      texto: `El registro del ${fechaCorta(r.fecha)} pasa de ${viejo} a ${nuevo.nombre}. La fecha y las series no cambian.`,
      si: "Cambiar", no: "Cancelar"
    });
    if (!ok || !activo) return;
    const antes = { ...r, series: (r.series || []).map((x) => ({ ...x })) };
    const g = grupoEfectivo();
    cambiarEjercicioRegistro(id, { ejercicioId: ejId, grupoId: g });
    const { pesoBaseKg, confirmado, ...resto } = r;
    registroLocal(id, { ...resto, ejercicioId: ejId, grupoId: g, origen: "v2" });
    dudAbiertos.delete(id);
    const motivo = r.fecha === fecha() ? revisarSuperseries() : null; // H14
    repintarPanel();
    if (detalle) pintarDetalle();
    aviso(`Cambiaste a ${nuevo.nombre}.${motivo ? ` Se quitó la superserie: ${motivo}` : ""}`, {
      accion: "Deshacer", ms: MS_DESHACER,
      alTocar: () => {
        const gg = grupoEfectivo();
        restaurarRegistros([antes], gg);
        registroLocal(id, { ...antes, grupoId: gg });
        repintarPanel();
        if (detalle) pintarDetalle();
        aviso("Listo, se recuperó.");
      }
    });
  }

  // ---------- Músculos listos (H11, F-45) ----------
  /** Recuperación estimada de cada grupo de config/musculos (solo una guía). */
  const listos = () => musculosListos({
    registros: registros.values(), ejercicios: contenido.ejercicios, musculos: contenido.musculos,
    grupos: contenido.grupos || [], hoy: hoyStr(), ahoraMs: Date.now(), factor: volCfg().indirectas
  });

  /** "Músculos de hoy: Pecho listo · Tríceps casi listo" (grupos principales de los bloques del día). Nunca bloquea nada. */
  function musculosHoyHTML(dia) {
    if (fecha() !== hoyStr() || !(contenido.grupos || []).length) return "";
    const ids = [...new Set((dia.bloques || []).map((b) => b.grupo).filter(Boolean))];
    if (!ids.length) return "";
    const est = new Map(listos().map((g) => [g.id, g]));
    const partes = ids.map((id) => est.get(id)).filter(Boolean).map((g) => `${g.nombre} ${NOMBRE_ESTADO[g.estado].toLocaleLowerCase("es")}`);
    return partes.length ? `<p class="small mus-hoy">Músculos de hoy: ${esc(partes.join(" · "))}</p>` : "";
  }

  function progresoHTML() {
    const { rutina } = contenido;
    const vg = conGrupo();
    const v = vistaProgreso === "grupo" && !vg ? "yo" : vistaProgreso;
    let cuerpo;
    if (v === "historial") {
      cuerpo = historialHTML({
        sesiones: historialDe({ registros: registros.values(), ejercicios: contenido.ejercicios, actual: rutina, rutinaDe: rutinaDeId }),
        hoy: hoyStr(), limite: histLimite, nombreFase: nombreFaseId, esDescarga: (id) => descargaIds().has(id), dudoso: (id) => dudosos().has(id)
      });
    } else if (v === "grupo") {
      cuerpo = grupoVistaHTML();
    } else if (v === "fuerza") {
      cuerpo = fuerzaVistaHTML();
    } else {
      const d = rutina.dias.find((x) => x.id === (diaDeHoy(rutina) || rutina.dias[0].id));
      const constancia = constanciaDe({ registros: registros.values(), ejercicios: contenido.ejercicios, previstos: previstosDe(rutina), hoy: hoyStr() });
      cuerpo = yoHTML({ p: progreso(), rutina, hoy: hoyStr(), irA: d ? { id: d.id, txt: d.corto || d.nombre } : null, notaBase: notaBaseCorta, constancia, extra: yoExtra() }) + cuerpoSeccion();
    }
    return progresoCabeza(v, vg) + cuerpo;
  }

  /** Lo que va debajo de las pestañas. */
  function panelHTML() {
    const fija = (html) => `<div class="pfija">${html}</div>`;
    if (enAjustes) return ajustesHTML();
    if (pestana === P_PROGRESO) return fija(progresoHTML());
    if (pestana === P_MUSCULOS) {
      return fija(musculosHTML({ rutina: contenido.rutina, grupos: contenido.grupos || [], musculos: contenido.musculos, habitualDe, listos: listos(), volumen: volCfg() }));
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
        <nav class="tabs" aria-label="Secciones"${enAjustes ? " hidden" : ""}><div class="tabrow" role="tablist">${pestanasHTML()}</div></nav>
        <div id="panel" ${enAjustes ? `role="region" aria-labelledby="aj-t"` : `role="tabpanel"`}>${panelHTML()}</div>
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
    if (a && caja.contains(a) && (a.tagName === "BUTTON" || a.tagName === "INPUT" || a.tagName === "SELECT" || a.tagName === "TEXTAREA")) {
      if (a.id) selector = "#" + CSS.escape(a.id);
      else if (Object.keys(a.dataset).length) {
        selector = a.tagName.toLowerCase() + Object.entries(a.dataset).map(([k, v]) =>
          `[data-${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}="${CSS.escape(v)}"]`).join("");
      }
      if (a.tagName === "INPUT" && (a.type === "text" || a.type === "search")) cursor = [a.selectionStart, a.selectionEnd];
    }
    caja.innerHTML = panelHTML();
    const nav = vista.querySelector("nav.tabs");
    if (nav) nav.hidden = enAjustes;
    caja.setAttribute("role", enAjustes ? "region" : "tabpanel");
    if (enAjustes) caja.setAttribute("aria-labelledby", "aj-t"); else caja.removeAttribute("aria-labelledby");
    arreglarAvatar();
    pintarFicha();
    pintarDetalle();
    pintarResumen();
    pintarHojaEquipo();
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
  const copiar = (r) => ({ ...r, series: (r.series || []).map((x) => (Array.isArray(x?.caidas) ? { ...x, caidas: x.caidas.map((c) => ({ ...c })) } : { ...x })) });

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
    // H13: sin ningún valor no se guarda (un tipo marcado sin números queda solo en el teléfono).
    if (!hayValores(series)) {
      if (registros.has(id)) { borrarRegistro(id); registros.delete(id); firmas.delete(id); locales.set(id, null); }
      if (series.some((x) => x.tipo)) vacios.set(id, { ...datos, series }); else vacios.delete(id);
      return;
    }
    vacios.delete(id);
    // Siempre con el grupo actual (H5.1), también al editar un registro viejo.
    // H8: y con la fase del programa de esa fecha (id o null).
    const final = { ...limpio, grupoId: grupoEfectivo(), fase: faseEn(datos.fecha).fase?.id ?? null, series };
    // H9 (F-29): peso de la barra o la máquina del momento. En la sesión de hoy
    // (o en un registro nuevo, o si cambió el ejercicio) va el peso base actual,
    // si ya está anotado. Un registro de otro día conserva el que tenía; si no
    // tiene, sigue sin él (vale la regla de "aplicar a los anteriores").
    // H12.3: en las máquinas de placas con carga fija, ver pesoBaseAlGuardar (carga.js).
    const kgBase = pesoBaseAlGuardar({ e, equipo: equipoDe(final.ejercicioId), antes: registros.get(id), final, hoy: hoyStr() });
    if (kgBase === undefined) delete final.pesoBaseKg;
    else final.pesoBaseKg = kgBase;
    // H14: en la sesión, `superserie` = bloque A1 si el bloque está en una superserie
    // activa (si no, sin el campo); un registro de otro día conserva el suyo.
    const enSesion = datos.fecha === fecha();
    const ss = campoSuperserie({ fechaRegistro: datos.fecha, fechaSesion: fecha(), activa: enSesion ? ssDe(bloqueDe(datos.bloqueId))?.a1 ?? null : null, antes: datos.superserie });
    if (ss) final.superserie = ss; else delete final.superserie;
    guardarRegistro(id, final);
    // Copia local inmediata (la confirmación de Firestore llega enseguida).
    registros.set(id, { ...final, id, _ms: Date.now() });
    firmas.set(id, firma(final));
    locales.set(id, registros.get(id));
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
    const datos = previo?.datos || copiar(registros.get(id) || vacios.get(id) || registroNuevo(b));
    const j = +input.dataset.j;
    while (datos.series.length <= j) datos.series.push({});
    const valor = leerNumero(input.value, input.dataset.campo);
    if (input.dataset.caida != null) {
      // H13: caída de un drop set (va dentro de su serie).
      const i = +input.dataset.caida;
      const caidas = Array.isArray(datos.series[j].caidas) ? datos.series[j].caidas.map((c) => ({ ...c })) : [];
      while (caidas.length <= i) caidas.push({ kg: null, reps: null });
      caidas[i] = { ...caidas[i], [input.dataset.campo]: valor };
      datos.series[j] = { ...datos.series[j], caidas };
    } else datos.series[j] = { ...datos.series[j], [input.dataset.campo]: valor };
    abiertasAMano.delete(id); // H13: una tarjeta reabierta vuelve a cerrarse sola tras un cambio
    clearTimeout(previo?.timer);
    borradores.set(id, { datos, timer: setTimeout(() => guardarYa(id), ESPERA_GUARDADO) });

    // Actualiza solo la casilla y el contador (sin repintar la tarjeta).
    const tipo = tipoDe(contenido.ejercicios.get(datos.ejercicioId));
    input.closest(".set")?.classList.toggle("done", serieCompleta(datos.series[j], tipo));
    if (input.dataset.campo === "kg") pintarLado(b, input);
    const cnt = vista.querySelector(`[data-cnt="${CSS.escape(b.id)}"]`);
    if (cnt) {
      const n = seriesValidas(datos.series, tipo).length, total = objetivoDe(b);
      cnt.textContent = `${n}/${total}`;
      cnt.classList.toggle("full", n >= total);
    }
    // H11.1: aviso "¿Seguro?" mientras se teclea (sin repintar la tarjeta).
    const seg = vista.querySelector(`[data-seguro="${CSS.escape(b.id)}"]`);
    if (seg) {
      const txt = seguroDe(b, contenido.ejercicios.get(datos.ejercicioId), datos.series);
      if (seg.textContent !== txt) seg.textContent = txt;
      seg.hidden = !txt;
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
      favNuevo: favEj && !favoritos.has(favEj) ? favEj : null,
      ss: paresGuardados() // H14: superseries de la sesión (el cambio puede quitar una)
    };
  }

  function restaurar(b, st) {
    consejosAbiertos.delete(b.id);
    fijarHabitual(b.id, st.hab);
    fijarSoloHoy(b.id, st.solo);
    if (st.reg) moverRegistro(b, st.reg.ej, st.reg.solo);
    if (st.favNuevo) fijarFavorito(st.favNuevo, false);
    // H14: vuelve la superserie que el cambio quitó (si sigue siendo compatible).
    if (st.ss) {
      const quitadas = st.ss.filter((x) => !paresGuardados().includes(x));
      if (quitadas.length) { fijarPares(st.ss); reescribirSS(quitadas); revisarSuperseries(); }
    }
    repintarPanel(b.id);
  }

  function cambio(b, texto, hacer, favEj = null, ms) {
    const antes = estadoDe(b, favEj);
    consejosAbiertos.delete(b.id); // ejercicio nuevo: el consejo vuelve a 2 líneas
    hacer();
    // H14: si la superserie dejó de ser compatible, se quita sola (lo dice el mismo aviso).
    const motivo = revisarSuperseries();
    repintarPanel(b.id);
    aviso(motivo ? `${texto} · Se quitó la superserie: ${motivo}` : texto, { accion: "Deshacer", alTocar: () => restaurar(b, antes), ms: motivo ? MS_DESHACER : ms });
  }

  /**
   * H12.2: si el ejercicio ya es la elección de otro bloque del mismo día, el
   * aviso del cambio lo dice (con "Deshacer" y más tiempo). No impide elegirlo.
   */
  function cambioAvisando(b, ejId, texto, hacer, favEj = null) {
    const rep = avisoRepetido(ejId, usadosDelDia(b));
    cambio(b, rep || texto, hacer, favEj, rep ? MS_DESHACER : undefined);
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
    cambioAvisando(b, ejId, `Cambiaste a ${e.nombre}`, () => {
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
    cambioAvisando(b, ejId, `${etiquetaHoy()}: ${e.nombre}`, () => {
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
  /** H12.1: en una máquina, cómo se anota según cómo se carga la de esta persona. */
  function lineaCargaHTML(x) {
    const t = tipoCarga(x, equipoDe(x.id));
    if (!t) return "";
    // H12.3: si existe la otra versión de la máquina, solo un texto (sin botón).
    const p = parejaDe(x, contenido.ejercicios);
    return `<p class="small ficha-carga">${t === "placas"
      ? "Pesas apiladas con un pasador: anota el número de la pila."
      : "Se le cargan discos: anota el peso de los discos; la app suma el de la máquina."}${p ? ` También hay versión de ${p.version}.` : ""}</p>`;
  }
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
        <div class="alt-meta"><span class="type k-${k}"><i class="plate"></i>${esc(etiquetaEquipo(equipoVisto(x)))}</span>${etiquetasHTML(x)}</div>
        ${lineaCargaHTML(x)}
        ${mini || mapa ? `<div class="ficha-vis">
          ${esSVG(mini) ? anim2dHTML(x, { clase: "ficha-anim", bloque: b.id })
            : mini ? `<div class="mini"><img src="${esc(mini)}" alt="" loading="lazy"></div>` : ""}
          ${mapa || ""}
        </div>` : ""}
        <p class="musc"><span class="lbl">Principal:</span> ${esc(nombreMusculo(x.musculoPrincipal))}</p>
        ${sec ? `<p class="musc"><span class="lbl">Secundarios:</span> ${esc(sec)}</p>` : ""}
        ${x.consejo ? `<p class="ficha-tip">${esc(x.consejo)}</p>` : ""}
        ${enlacesHTML(x, b.id)}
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

  // ---------- Hoja 3D (H17, C-14) ----------
  /**
   * Abre el video 3D del ejercicio. Al cerrarla, el foco vuelve al mismo
   * control; si la tarjeta o la ficha se repintó mientras tanto, se busca de
   * nuevo (mismo tipo de control, ejercicio y bloque).
   */
  function ver3D(t, raiz) {
    const e = contenido?.ejercicios.get(t.dataset.ver3d);
    if (!e) return;
    const sel = `${t.classList.contains("enl3d") ? ".enl3d" : ".ver3d"}[data-ver3d="${CSS.escape(e.id)}"][data-b="${CSS.escape(t.dataset.b || "")}"]`;
    abrir3D({
      ejercicio: e, musculos: musculosTexto(e),
      volverA: () => (t.isConnected ? t : null) ||
        (raiz === dialogo && dialogo?.open ? dialogo.querySelector(sel) : vista.querySelector(sel))
    });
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
    const e = contenido.ejercicios.get(t.id);
    const base = conBase(e) ? pesoBaseActual(equipoDe(e.id), e) : 0;
    const notaBase = base ? `Las series y el 1RM incluyen ${nombreBase(e)} (${f1(base)} kg) además de los discos.` : "";
    dialogoDet.innerHTML = detalleHTML({ t, rutina: contenido.rutina, rutinas, hoy: hoyStr(), nombreFase, notaBase, equivalente: equivalenteDe(e), equivAbierto, dudosos: dudosos() });
    if (enCerrar) dialogoDet.querySelector("[data-cerrar]")?.focus({ preventScroll: true });
  }

  /** Kg equivalentes del ejercicio en el ancla de su familia (H10), para el detalle; null en el ancla. */
  function equivalenteDe(e) {
    const fz = fuerza();
    if (!fz || !e) return null;
    const q = equivalenteVisible({ e, registros: propiosCalc(), ejercicios: contenido.ejercicios, equipoDe, fuerza: fz, calibrada: calibrada(), sinFallo: sinFallo() });
    if (!q) return null;
    const f = q.conAdaptacion ? (programa()?.fases || []).find((x) => x.id === q.fase) : null;
    const nombreF = f ? (f.nombre || f.id).toLocaleLowerCase("es") : "adaptación";
    return {
      kg: q.kg, unidad: q.unidad, nombreAncla: q.ancla.nombre.charAt(0).toLocaleLowerCase("es") + q.ancla.nombre.slice(1),
      confianza: NOMBRE_CONFIANZA[q.confianza] || q.confianza, aclaracion: q.conAdaptacion ? `con datos de ${nombreF}` : ""
    };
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
    equivAbierto = false;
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

  // ---------- Discos de mi gimnasio (H13, F-41) ----------
  /** Guarda la lista completa (sin esperar: funciona sin señal) y repinta. */
  function fijarDiscos(lista, enfocar) {
    discos = discosValidos(lista);
    guardarDiscos(usuario.uid, discos);
    repintarPanel();
    if (enfocar) vista.querySelector(enfocar)?.focus({ preventScroll: true });
  }
  /** Quita o vuelve a poner una medida (nunca la última). */
  function alternarDisco(kg) {
    if (!Number.isFinite(kg)) return;
    const lista = discosLista();
    const nueva = lista.includes(kg) ? lista.filter((x) => x !== kg) : [...lista, kg];
    if (!nueva.length) return aviso("Deja al menos un disco.");
    fijarDiscos(nueva, `[data-accion="disco"][data-kg="${kg}"]`);
  }
  /** Agrega una medida escrita (0,25 a 50 kg). */
  function agregarDisco() {
    const kg = leerDisco(borradorDisco);
    if (kg == null) {
      vista.querySelector("#disco-nuevo")?.focus();
      return aviso("Escribe un disco de 0,25 a 50 kg (en pasos de 0,25).");
    }
    borradorDisco = "";
    const lista = discosLista();
    if (lista.includes(kg)) { repintarPanel(); return aviso(`Ya está el disco de ${fkg(kg)} kg.`); }
    fijarDiscos([...lista, kg], "#disco-nuevo");
    aviso(`Agregado: disco de ${fkg(kg)} kg.`);
  }

  // ---------- Grupo (H5.1) ----------
  /**
   * grupoId que llevan los registros: el del grupo solo si la app confirmó que
   * la persona está en sus miembros; si no, null. (Las reglas rechazan un
   * grupoId de un grupo del que no se es miembro, y la serie se perdería.)
   */
  const grupoEfectivo = () => (grupo ? grupo.id : null);

  /** Repinta si se está viendo Progreso (Grupo) o Ajustes. */
  function repintarGrupo() {
    if (!(pintado && activo && contenido?.rutina && (pestana === P_PROGRESO || enAjustes))) return;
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
    cuerpoGrupo = new Map();
    fuerzaGrupo = new Map();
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
    // H9: el cambio corporal que comparten los miembros (nunca las medidas). Si
    // falla, no corta lo demás: el grupo sigue sin la línea "Cuerpo".
    const p3 = escucharCuerpoGrupo(id, (m) => { cuerpoGrupo = m; repintarGrupo(); }, () => { cuerpoGrupo = new Map(); });
    // H11: puntos de fuerza de quien los comparte. Si falla, solo se pierde esa comparación.
    const p4 = escucharFuerzaGrupo(id, (m) => { fuerzaGrupo = m; repintarGrupo(); }, () => { fuerzaGrupo = new Map(); });
    pararDatosGrupo = () => { vivo = false; p1(); p2(); p3(); p4(); };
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
      if (grupo !== undefined && perfilConfirmado) { alinearRegistros(); sincronizarCompartido(); }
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
    ids.forEach((id) => {
      const r = registros.get(id);
      if (r) registros.set(id, { ...r, grupoId: objetivo });
      if (locales.get(id)) locales.set(id, registros.get(id));
    });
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
    sincronizarCompartido({ destino: id, forzar: true });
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

  /** Menú de compartir si existe; si no, copiar; si tampoco, mostrar el link para copiarlo a mano (plataforma.js). */
  async function compartirLinkGrupo() {
    if (!grupo) return;
    const url = invitacion.linkDe(grupo.id);
    const modo = await compartirLink({ titulo: "Gymbrosio", texto: `Únete a mi grupo "${grupo.nombre}" en Gymbrosio`, url });
    if (modo === "copiado") aviso("Link copiado. Pégalo en un mensaje para invitar.");
    else if (modo === "manual") {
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
    sincronizarCompartido({ destino: null, forzar: true }); // antes de salir de miembros: después ya no habría permiso de grupo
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
    sincronizarCompartido({ destino: g.id, forzar: true });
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

  /** "Cambiar" en el aviso de la fecha de inicio: Ajustes → Mi rutina, en el campo de la fecha. */
  function irAInicio() {
    migrando = false;
    abrirAjustes("#fecha-inicio");
  }

  /** Barra "Semana N · fase": abre o cierra el texto de la fase (sin repintar). */
  /** "¿Por qué?" de la sugerencia desde un ejercicio parecido (H10): abre o cierra la explicación. */
  function alternarPorQue(t) {
    const id = t.dataset.bloqueId;
    const abierto = !porQueAbiertos.has(id);
    if (abierto) porQueAbiertos.add(id); else porQueAbiertos.delete(id);
    t.setAttribute("aria-expanded", String(abierto));
    const txt = document.getElementById(t.getAttribute("aria-controls"));
    if (txt) txt.hidden = !abierto;
  }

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
    superseries = null;
    escucharMisElecciones(r.id);
    if (pintado) pintarRutina();
    actualizarPantalla();
  }

  /** "Ahora no": la tarjeta de la rutina nueva se oculta 3 días en este teléfono. */
  function ahoraNoRutina(id) {
    almacen.guardar(CLAVE_AHORA_NO, ahoraNo(id, hoyStr()));
    repintarPanel();
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    aviso("Listo. La rutina nueva sigue en Ajustes → Mi rutina.");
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

  /**
   * Empieza el descanso del bloque (el número menor del rango). H14: en una
   * superserie, el MAYOR de los dos bloques, salvo `propio` (las series que sobran).
   */
  function iniciarDescanso(b, propio = false) {
    const ss = propio ? null : ssDe(b);
    if (ss) {
      const A = [bloqueDe(ss.a1), bloqueDe(ss.a2)];
      const seg = A.map((x) => segundosDescanso(x.descanso) || 0);
      const m = seg[1] > seg[0] ? 1 : 0;
      if (!seg[m]) return;
      const nombres = A.map((x) => nombreCorto(usadoDe(x)?.nombre || x.nombre));
      return descanso.iniciar({ segundos: seg[m], ejercicio: `${ss.letra}1 ${nombres[0]} + ${ss.letra}2 ${nombres[1]}`, rango: A[m].descanso });
    }
    const seg = segundosDescanso(b.descanso);
    if (!seg) return;
    descanso.iniciar({ segundos: seg, ejercicio: usadoDe(b)?.nombre || b.nombre, rango: b.descanso });
  }

  /**
   * Descanso automático: al salir de la casilla que completa la serie (reps,
   * o segundos en `tiempo`) con un valor nuevo. Solo en la sesión de hoy.
   */
  function descansoAuto(input, b) {
    if (input.dataset.caida != null) return; // H13: las caídas del drop set van sin descanso
    const r = registroDe(b);
    const campos = camposDe(tipoDe(contenido.ejercicios.get(r?.ejercicioId)));
    if (input.dataset.campo !== campos[campos.length - 1]) return;
    descansoSerie(b, +input.dataset.j);
  }

  /**
   * Inicia el descanso si la serie j quedó completa (solo hoy y con el ajuste).
   * H13: no en un calentamiento, y no se reinicia por el mismo cambio (el Enter
   * que pasa de tarjeta y el "change" que llega después).
   */
  function descansoSerie(b, j) {
    if (!autoDescanso || fecha() !== hoyStr()) return;
    const r = registroDe(b);
    const tipo = tipoDe(contenido.ejercicios.get(r?.ejercicioId));
    const s = r?.series?.[j];
    if (!serieCompleta(s, tipo) || tipoSerie(s) === "calentamiento") return;
    // H14: en una superserie, A1 Sk no descansa (se pasa a A2 Sk); A2 Sk descansa el mayor.
    const p = pasoSS(b, j);
    if (p && !p.descanso) return;
    const clave = `${idDe(b)}|${j}|${JSON.stringify(s)}`;
    if (ultimoDescanso.clave === clave && Date.now() - ultimoDescanso.ms < 3000) return;
    ultimoDescanso = { clave, ms: Date.now() };
    iniciarDescanso(b, p?.descanso === "propio");
  }

  // ---------- Registro más rápido: acciones (H13) ----------
  /**
   * Cambia el registro del bloque de una vez (tipo, ✓, calentamiento, caída):
   * guarda lo pendiente, aplica `cambiar(datos)` (false = nada) y escribe.
   */
  function editarRegistro(b, cambiar) {
    const id = idDe(b);
    guardarYa(id);
    const datos = copiar(registros.get(id) || vacios.get(id) || registroNuevo(b));
    if (cambiar(datos) === false) return false;
    abiertasAMano.delete(id);
    escribir(id, datos);
    pintarSync();
    return true;
  }

  const enTarjeta = (bloqueId, selector) => vista.querySelector(`[data-bloque="${CSS.escape(bloqueId)}"] ${selector}`);
  /** ¿El teclado está abierto en una casilla del registro? */
  const tecladoAbierto = () => {
    const a = document.activeElement;
    return !!a && a.tagName === "INPUT" && !!a.dataset?.campo && vista.contains(a);
  };

  /** Línea "Por lado" (F-41) para la casilla de kg que se está escribiendo (sin repintar). */
  function pintarLado(b, input) {
    const el = vista.querySelector(`[data-lado="${CSS.escape(b.id)}"]`);
    if (!el) return;
    const kg = leerNumero(input.value, "kg");
    if (kg == null) { el.hidden = true; el.textContent = ""; return; }
    const r = registroDe(b), j = +input.dataset.j;
    const f = filasRegistro(r?.series || [], objetivoDe(b)).find((x) => x.j === j);
    const quien = input.dataset.caida != null ? `Caída ${+input.dataset.caida + 1}` : f?.k != null ? `S${f.k + 1}` : "Calentamiento";
    el.textContent = `${quien} · por lado: ${textoLado(porLado(kg, discosLista()))}`;
    el.hidden = false;
  }

  /** Abre o cierra el menú del tipo de una serie (F-40). */
  function abrirMenuSerie(bloqueId, j) {
    menuSerie = menuSerie?.bloqueId === bloqueId && menuSerie.j === j ? null : { bloqueId, j };
    repintarPanel();
    if (menuSerie) enTarjeta(bloqueId, '.menu-serie [aria-checked="true"]')?.focus({ preventScroll: true });
    else enTarjeta(bloqueId, `button.sn[data-j="${j}"]`)?.focus({ preventScroll: true });
  }

  /** Cierra el menú sin repintar (un toque fuera de él). */
  function cerrarMenuSerie(enfocar = false) {
    if (!menuSerie) return;
    const { bloqueId, j } = menuSerie;
    menuSerie = null;
    enTarjeta(bloqueId, ".menu-serie")?.remove();
    const et = enTarjeta(bloqueId, `button.sn[data-j="${j}"]`);
    et?.setAttribute("aria-expanded", "false");
    if (enfocar) et?.focus({ preventScroll: true });
  }

  /** Cambia el tipo de la serie j: normal, calentamiento, al fallo o drop set. */
  function fijarTipoSerie(bloqueId, j, tipo) {
    const b = bloques.get(bloqueId)?.b;
    if (!b) return;
    menuSerie = null;
    editarRegistro(b, (d) => {
      while (d.series.length <= j) d.series.push({});
      const s = { ...d.series[j] };
      if (tipo === "normal") delete s.tipo; else s.tipo = tipo;
      if (tipo !== "drop") delete s.caidas;
      d.series[j] = s;
    });
    repintarPanel();
    enTarjeta(bloqueId, `button.sn[data-j="${j}"]`)?.focus({ preventScroll: true });
    revisarCierre(b, { inmediato: true });
  }

  /** ✓ repetir la vez pasada (F-39): copia los valores en la serie j vacía. */
  function repetirSerie(bloqueId, j, valores) {
    const b = bloques.get(bloqueId)?.b;
    if (!b || !valores || typeof valores !== "object") return;
    const conTeclado = tecladoAbierto();
    const ok = editarRegistro(b, (d) => {
      while (d.series.length <= j) d.series.push({});
      d.series[j] = { ...d.series[j], ...valores };
    });
    if (!ok) return;
    descansoSerie(b, j);
    repintarPanel();
    if (revisarCierre(b, { inmediato: true, teclado: conTeclado })) return;
    if (pasarEnSS(b, j, { foco: conTeclado })) return; // H14: al otro ejercicio de la superserie
    if (conTeclado) primeraVacia(b)?.focus({ preventScroll: true });
  }

  /** "+ calentamiento": una serie que no cuenta, antes de las normales. */
  function masCalentamiento(bloqueId) {
    const b = bloques.get(bloqueId)?.b;
    if (!b) return;
    let pos = -1;
    editarRegistro(b, (d) => {
      const n = d.series.filter((x) => tipoSerie(x) === "calentamiento").length;
      if (n >= MAX_CALENT || d.series.length >= MAX_SERIES) return false;
      const i = d.series.findIndex((x) => tipoSerie(x) !== "calentamiento");
      pos = i < 0 ? d.series.length : i;
      d.series.splice(pos, 0, { kg: null, reps: null, tipo: "calentamiento" });
    });
    repintarPanel();
    if (pos >= 0) enTarjeta(bloqueId, `input[data-j="${pos}"]:not([data-caida])`)?.focus({ preventScroll: true });
  }

  /** "+ caída" del drop set, con el peso propuesto ya escrito; el foco va a sus reps. */
  function masCaida(bloqueId, j, kg) {
    const b = bloques.get(bloqueId)?.b;
    if (!b) return;
    let i = -1;
    editarRegistro(b, (d) => {
      const s = { ...d.series[j] };
      if (tipoSerie(s) !== "drop") return false;
      const cs = Array.isArray(s.caidas) ? s.caidas.map((c) => ({ ...c })) : [];
      if (cs.length >= MAX_CAIDAS) return false;
      cs.push({ kg: Number.isFinite(kg) ? kg : null, reps: null });
      i = cs.length - 1;
      s.caidas = cs;
      d.series[j] = s;
    });
    repintarPanel();
    if (i >= 0) enTarjeta(bloqueId, `input[data-j="${j}"][data-caida="${i}"][data-campo="reps"]`)?.focus({ preventScroll: true });
  }

  /** Vuelve a abrir una tarjeta cerrada para corregir: no se cierra sola hasta que se cambie una serie. */
  function reabrir(bloqueId) {
    const b = bloques.get(bloqueId)?.b;
    if (!b) return;
    const id = idDe(b);
    cerradas.delete(id);
    abiertasAMano.add(id);
    repintarPanel();
    (enTarjeta(bloqueId, "button.slot-abrir") || enTarjeta(bloqueId, "button.sn"))?.focus({ preventScroll: true });
  }

  /** Primera casilla vacía de la tarjeta (sin las caídas); si no hay, la primera. */
  function primeraVacia(b) {
    const inputs = [...vista.querySelectorAll(`input[data-reg="${CSS.escape(b.id)}"]:not([data-caida])`)];
    return inputs.find((x) => !x.value.trim()) || inputs[0] || null;
  }

  /** Siguiente tarjeta del día que no está lista (después de b; si no, desde el principio). */
  function siguienteNoLista(b) {
    const dia = contenido.rutina.dias.find((d) => d.id === bloques.get(b.id)?.diaId);
    const lista = dia?.bloques || [];
    const i = lista.findIndex((x) => x.id === b.id);
    const orden = [...lista.slice(i + 1), ...lista.slice(0, Math.max(0, i))];
    return orden.find((x) => usadoDe(x) && !cerradas.has(idDe(x)) && !tarjetaLista(x)) || null;
  }

  /**
   * Cierra la tarjeta completa y pasa a la siguiente no completada (F-39): se
   * desplaza suavemente hasta ella y, si el teclado estaba abierto (`foco`), pone
   * el foco en su primera casilla vacía en el mismo toque (el teclado sigue abierto).
   * El temporizador de descanso no se toca.
   */
  function avanzar(b, { foco = false } = {}) {
    // H14: en una superserie se cierran las dos y se abre el bloque que sigue a A2.
    const ss = ssDe(b);
    const ultimo = ss ? bloqueDe(ss.a2) : b;
    for (const id of idsPar(b)) { cerradas.add(id); abiertasAMano.delete(id); }
    if (menuSerie && (menuSerie.bloqueId === b.id || (ss && [ss.a1, ss.a2].includes(menuSerie.bloqueId)))) menuSerie = null;
    clearTimeout(pasoPendiente?.timer); pasoPendiente = null;
    const sig = siguienteNoLista(ultimo);
    repintarPanel();
    const suave = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (sig) {
      if (foco) primeraVacia(sig)?.focus({ preventScroll: true });
      enTarjeta(sig.id, "").scrollIntoView?.({ behavior: suave, block: "start" });
    } else {
      if (foco && vista.contains(document.activeElement)) document.activeElement.blur();
      vista.querySelector('[data-accion="terminar-sesion"]')?.scrollIntoView({ behavior: suave, block: "center" });
    }
  }

  /** Cierra la tarjeta sin mover el foco ni la vista (el foco ya está en otra tarjeta). */
  function cerrarSinMover(b) {
    const a = document.activeElement;
    const antes = a?.getBoundingClientRect().top ?? null;
    for (const id of idsPar(b)) { cerradas.add(id); abiertasAMano.delete(id); } // H14: con su pareja
    repintarPanel();
    const ahora = document.activeElement;
    if (antes != null && ahora && ahora !== document.body) window.scrollBy(0, ahora.getBoundingClientRect().top - antes);
  }

  /**
   * ¿Hay que cerrar la tarjeta? (ajuste encendido, completa, no reabierta a mano).
   * `inmediato` (✓ y cambio de tipo): ya. Si no (al salir de una casilla), un
   * momento después y solo si el foco y el último toque ya no están en la tarjeta.
   * Devuelve true si la tarjeta se cierra (o se cerrará).
   */
  // H14: en una superserie se mira el par (las dos n/n, ninguna reabierta a mano ni cerrada).
  const cerrable = (b) => idsPar(b).every((x) => !abiertasAMano.has(x) && !cerradas.has(x)) && listaPar(b);
  function revisarCierre(b, { inmediato = false, teclado = false } = {}) {
    if (!pasarSolo || !b) return false;
    const id = idDe(b);
    if (!cerrable(b)) return false;
    if (inmediato) { avanzar(b, { foco: teclado }); return true; }
    clearTimeout(cierrePendiente?.timer);
    cierrePendiente = {
      id,
      timer: setTimeout(() => {
        cierrePendiente = null;
        if (!activo || enAjustes || idDe(b) !== id || !cerrable(b)) return;
        if (document.querySelector("dialog[open]")) return; // p. ej. la pregunta del peso de la barra
        const ss = ssDe(b);
        const arts = (ss ? [ss.a1, ss.a2] : [b.id]).map((x) => enTarjeta(x, "")).filter(Boolean);
        if (!arts.length) return;
        const a = document.activeElement;
        if (a && arts.some((art) => art.contains(a))) return; // sigue en la tarjeta (o en su pareja)
        // Tocó algo de la tarjeta hace muy poco: se vuelve a revisar cuando pase ese momento.
        if ((ss ? [ss.a1, ss.a2] : [b.id]).includes(toqueEn.bloqueId) && Date.now() - toqueEn.ms < 700) { revisarCierre(b); return; }
        if (a && a.tagName === "INPUT" && a.dataset?.campo && vista.contains(a)) cerrarSinMover(b);
        else avanzar(b);
      }, ESPERA_CIERRE)
    };
    return true;
  }

  /** Pantalla encendida: si el ajuste está activo y se está en un día de la rutina. */
  function actualizarPantalla() {
    descanso.pantallaEncendida(activo && pantalla && !!pestana && !esFija(pestana));
  }

  // ---------- Hojas inferiores (H9) ----------
  /** Crea un <dialog> de hoja inferior con los clics de la vista. */
  function crearHoja(clase, titulo, alCerrarHoja) {
    const d = document.createElement("dialog");
    d.className = `ficha ${clase}`;
    d.setAttribute("aria-labelledby", titulo);
    document.body.appendChild(d);
    d.addEventListener("click", (ev) => {
      if (ev.target === d) return d.close(); // toque fuera de la hoja
      alClic(ev);
    }, senal);
    d.addEventListener("close", alCerrarHoja, senal);
    // Enter en el campo libre del peso de la barra: guarda.
    d.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target.id === "eq-kg") { ev.preventDefault(); d.querySelector('[data-accion="eq-guardar"]')?.click(); }
    }, senal);
    return d;
  }

  // ---------- Ajustes como pantalla propia (H9, F-38) ----------
  let ajustesEnHistorial = false; // se agregó una entrada al historial del navegador (botón Atrás)

  function pintarBotonAjustes() {
    if (!botonAjustes) return;
    botonAjustes.hidden = !(activo && pintado);
    botonAjustes.setAttribute("aria-expanded", String(enAjustes));
  }

  /** Abre Ajustes. `enfocar` = selector del control que recibe el foco (si no, el título). */
  function abrirAjustes(enfocar = null) {
    if (!contenido?.rutina) return;
    guardarTodo();
    if (!enAjustes) {
      enAjustes = true;
      try { history.pushState({ gymbrosio: "ajustes" }, ""); ajustesEnHistorial = true; } catch { ajustesEnHistorial = false; }
      actualizarPantalla();
    }
    repintarPanel();
    pintarBotonAjustes();
    window.scrollTo({ top: 0 });
    const el = (enfocar && vista.querySelector(enfocar)) || vista.querySelector("#aj-t");
    if (enfocar && el) el.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  }

  /** Vuelve a la pestaña donde estaba. `desdeHistorial` = ya se usó el botón Atrás. */
  function cerrarAjustes(desdeHistorial = false) {
    if (!enAjustes) return;
    if (mig.ocupado()) {
      if (desdeHistorial) try { history.pushState({ gymbrosio: "ajustes" }, ""); } catch { /* sin historial */ }
      return aviso("Espera a que termine de traer tus datos.");
    }
    enAjustes = false;
    migrando = false;
    if (ajustesEnHistorial && !desdeHistorial) { ajustesEnHistorial = false; history.back(); }
    ajustesEnHistorial = false;
    repintarPanel();
    pintarBotonAjustes();
    actualizarPantalla();
    botonAjustes?.focus({ preventScroll: true });
  }

  function irASeccion(id) {
    const el = vista.querySelector(`#${CSS.escape(id)}`);
    el?.scrollIntoView({ block: "start" });
    el?.focus({ preventScroll: true });
  }

  // ---------- Historial (H9, F-15) ----------
  /** Abre la vista de ese día con esa fecha, para corregir. */
  function abrirSesionHist(f, diaId) {
    if (!contenido.rutina.dias.some((d) => d.id === diaId)) return;
    guardarTodo();
    fechaElegida = f < hoyStr() ? f : null;
    elegirPestana(diaId);
    if (pestana === diaId) repintarPanel();
    vista.querySelector("#fecha-sesion")?.scrollIntoView({ block: "center" });
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    aviso(`Sesión del ${fechaCorta(f)}: los cambios se guardan en esa fecha.`);
  }

  /** Borra registros (con confirmación dentro de la app) y ofrece "Deshacer". */
  async function borrarRegistrosHist(ids, { titulo, texto, hecho }) {
    guardarTodo();
    const lista = ids.map((id) => registros.get(id)).filter(Boolean).map((r) => ({ ...r, series: (r.series || []).map((x) => ({ ...x })) }));
    if (!lista.length) return;
    const ok = await confirmar({ titulo, texto, si: "Borrar", no: "Cancelar", peligro: true });
    if (!ok || !activo) return;
    for (const r of lista) {
      borrarRegistro(r.id);
      registros.delete(r.id);
      firmas.delete(r.id);
      extras.delete(r.id);
      locales.set(r.id, null);
    }
    syncPendiente = true;
    repintarPanel();
    aviso(hecho, {
      accion: "Deshacer", ms: MS_DESHACER,
      alTocar: () => {
        const g = grupoEfectivo();
        restaurarRegistros(lista, g);
        for (const r of lista) { registros.set(r.id, { ...r, grupoId: g }); firmas.set(r.id, firma(r)); locales.set(r.id, registros.get(r.id)); }
        repintarPanel();
        aviso("Listo, se recuperó.");
      }
    });
  }

  function borrarUnoHist(id) {
    const r = registros.get(id);
    if (!r) return;
    const n = contenido.ejercicios.get(r.ejercicioId)?.nombre || r.ejercicioId;
    borrarRegistrosHist([id], {
      titulo: `¿Borrar ${n} del ${fechaCorta(r.fecha)}?`,
      texto: "Se borran sus series de esa fecha.",
      hecho: `Borraste ${n} del ${fechaCorta(r.fecha)}.`
    });
  }

  function borrarFechaHist(f) {
    const ids = idsDeFecha(registros.values(), f);
    borrarRegistrosHist(ids, {
      titulo: `¿Borrar la sesión del ${fechaCorta(f)}?`,
      texto: `Se borran todos los registros de esa fecha (${ids.length} ${ids.length === 1 ? "ejercicio" : "ejercicios"}).`,
      hecho: `Borraste la sesión del ${fechaCorta(f)}.`
    });
  }

  // ---------- Terminar sesión (H9, F-13) ----------
  /** Datos del resumen de la fecha de la sesión. */
  function datosResumen() {
    const f = fecha();
    const res = resumenSesion({ registros: registros.values(), ejercicios: contenido.ejercicios, fecha: f, descarga: descargaIds(), total: conTotal });
    const dias = res.dias.map((x) => {
      const r = !x.rutinaId || x.rutinaId === contenido.rutinaId ? contenido.rutina : rutinaDeId(x.rutinaId);
      return r?.dias?.find((d) => d.id === x.diaId) || null;
    }).filter(Boolean);
    const titulo = dias.length ? dias.map((d) => d.corto || d.nombre).join(" + ") : "Entrenamiento";
    const { n, fase } = faseEn(f);
    // H16: insignias que se ganaron con esta sesión ("🏅 Nueva insignia: 10 sesiones"); van también en el texto.
    const insignias = insigniasDeFecha(f);
    return { res, titulo, semana: fase ? n : null, programa: fase ? `Semana ${n} · ${fase.nombre || fase.id}` : "", fechaTxt: fechaConDia(f, hoyStr()), insignias };
  }

  function pintarResumen() {
    if (!dialogoRes?.open || !contenido?.rutina) return;
    const d = datosResumen();
    if (!d.res.nEjercicios) return dialogoRes.close();
    const enFoco = dialogoRes.contains(document.activeElement) ? document.activeElement.dataset?.modo : null;
    dialogoRes.innerHTML = resumenHTML({ ...d, corto: textoCorto(d.res, d), manual: resumenTexto });
    if (enFoco) dialogoRes.querySelector(`[data-modo="${CSS.escape(enFoco)}"]`)?.focus({ preventScroll: true });
  }

  function abrirResumen() {
    guardarTodo();
    if (!hayRegistrosEn(fecha())) return;
    if (!dialogoRes) dialogoRes = crearHoja("resumen", "res-t", () => {
      if (dialogoRes) dialogoRes.innerHTML = "";
      resumenTexto = null;
      // H12: después de terminar una sesión sin la app instalada se ofrece instalarla.
      if (activo && estadoInstalacion() !== "instalada") {
        const g = almacen.leer(CLAVE_INSTALAR);
        if (!g?.sesionTerminada) {
          almacen.guardar(CLAVE_INSTALAR, marcarSesionTerminada(g));
          if (pintado && !enAjustes) repintarPanel();
        }
      }
      vista.querySelector('[data-accion="terminar-sesion"]')?.focus({ preventScroll: true });
    });
    resumenTexto = null;
    if (!dialogoRes.open) dialogoRes.showModal();
    pintarResumen();
    dialogoRes.scrollTop = 0;
    dialogoRes.querySelector("#res-t")?.focus({ preventScroll: true });
  }

  async function compartirResumen(modo) {
    const d = datosResumen();
    const texto = modo === "detallado" ? textoDetallado(d.res, d) : textoCorto(d.res, d);
    const r = await compartirTexto(texto);
    if (r === "copiado") aviso("Resumen copiado. Pégalo en el chat del grupo.");
    else if (r === "manual") {
      resumenTexto = texto;
      pintarResumen();
      dialogoRes?.querySelector("#res-manual")?.select();
    }
  }

  // ---------- Cuerpo (H9, F-05) ----------
  /** ¿El progreso corporal se comparte con el grupo ahora? */
  const medidasCompartidas = () => privado.compartirCuerpo && !!grupoEfectivo();
  let privadoConfirmado = false; // el perfil privado llegó del servidor (no solo de la caché)
  let ultimoCuerpo;              // lo último publicado en cuerpoCompartido: firma, null = borrado, undefined = no se sabe

  /**
   * Publica en cuerpoCompartido/{uid} SOLO el cambio corporal (lo calcula este
   * teléfono), o lo borra si no se comparte, no hay grupo o faltan datos. Las
   * medidas exactas nunca salen de medidas/, que solo lee su dueño.
   * `destino` = grupo recién confirmado (crear, unirse) o null (salir).
   * `forzar` = la persona acaba de cambiar algo en este teléfono.
   */
  function sincronizarCuerpo({ destino, forzar = false } = {}) {
    if (!forzar && (!privadoConfirmado || (destino === undefined && grupo === undefined))) return;
    const g = destino === undefined ? grupoEfectivo() : destino;
    const r = privado.compartirCuerpo && g ? resumenCompartido(medidas, hoyStr()) : null;
    if (r) {
      const datos = { grupoId: g, ...r };
      const f = JSON.stringify(datos);
      if (f === ultimoCuerpo) return;
      ultimoCuerpo = f;
      guardarCuerpoCompartido(usuario.uid, datos);
    } else if (ultimoCuerpo !== null) {
      ultimoCuerpo = null;
      borrarCuerpoCompartido(usuario.uid);
    }
  }

  /** Lo que el grupo ve si se comparte: el cambio corporal (H9) y los puntos de fuerza (H11). */
  function sincronizarCompartido(op = {}) {
    sincronizarCuerpo(op);
    sincronizarFuerza(op);
  }

  // ---------- Puntos de fuerza compartidos (H11) ----------
  let ultimaFuerza;   // lo último publicado en fuerzaCompartida: firma, null = borrado, undefined = no se sabe
  let timerFuerza = null;

  /**
   * Publica en fuerzaCompartida/{uid} los puntos por grupo muscular y el nivel
   * (los calcula este teléfono) o los borra si no se comparten, no hay grupo,
   * no hay datos de puntos o falta el peso corporal. Mismas reglas de
   * `destino` y `forzar` que sincronizarCuerpo.
   */
  function sincronizarFuerza({ destino, forzar = false } = {}) {
    if (!contenido?.ejercicios) return;
    if (!forzar && (!privadoConfirmado || (destino === undefined && grupo === undefined))) return;
    const g = destino === undefined ? grupoEfectivo() : destino;
    const c = privado.compartirFuerza && g ? puntosParaCompartir(misPuntos()) : null;
    if (c) {
      const datos = { grupoId: g, ...c };
      const f = JSON.stringify(datos);
      if (f === ultimaFuerza) return;
      ultimaFuerza = f;
      guardarFuerzaCompartida(usuario.uid, datos);
    } else if (ultimaFuerza !== null) {
      ultimaFuerza = null;
      borrarFuerzaCompartida(usuario.uid);
    }
  }

  /** Recalcula los puntos compartidos un poco después de anotar (no en cada tecla). */
  function programarFuerza() {
    if (!privado.compartirFuerza) return;
    clearTimeout(timerFuerza);
    timerFuerza = setTimeout(() => { if (activo) sincronizarFuerza(); }, 3000);
  }

  /** "Compartir mis puntos de fuerza con el grupo" (apagado por defecto). */
  function fijarCompartirFuerza(on) {
    if (privado.compartirFuerza === on) return;
    privado = { ...privado, compartirFuerza: on };
    guardarPrivado(usuario.uid, { compartirFuerza: on });
    sincronizarFuerza({ forzar: true });
    if (!on) aviso("Tus puntos de fuerza ya no se comparten.");
    else if (!pesoCorporal(medidas, hoyStr())) aviso("Anota tu peso en Mi perfil para calcular tus puntos; después se compartirán.");
    else aviso("Tu grupo verá tus puntos de fuerza y tu nivel.");
  }

  function guardarMedidaUI() {
    const hoy = hoyStr();
    const f = vista.querySelector("#cu-fecha")?.value || borradorMedida.fecha || hoy;
    const tp = vista.querySelector("#cu-peso")?.value ?? borradorMedida.peso;
    const tc = vista.querySelector("#cu-cintura")?.value ?? borradorMedida.cintura;
    if (!fechaValida(f) || f > hoy) return aviso("Elige una fecha de hoy o anterior.");
    const peso = leerMedida(tp, "pesoKg"), cint = leerMedida(tc, "cinturaCm");
    if (Number.isNaN(peso)) { vista.querySelector("#cu-peso")?.focus(); return aviso("El peso debe estar entre 20 y 400 kg."); }
    if (Number.isNaN(cint)) { vista.querySelector("#cu-cintura")?.focus(); return aviso("La cintura debe estar entre 30 y 250 cm."); }
    if (peso == null && cint == null) { vista.querySelector("#cu-peso")?.focus(); return aviso("Escribe tu peso, tu cintura o los dos."); }
    const datos = registrarMedida({ fecha: f, pesoKg: peso, cinturaCm: cint });
    borradorMedida = { fecha: null, peso: "", cintura: "" };
    repintarPanel();
    vista.querySelector('[data-accion="guardar-medida"]')?.focus({ preventScroll: true });
    aviso(`Guardado (${fechaCorta(f)}): ${[datos.pesoKg != null ? `${f1(datos.pesoKg)} kg` : null, datos.cinturaCm != null ? `${f1(datos.cinturaCm)} cm` : null].filter(Boolean).join(" · ")}`);
  }

  /**
   * Crea o actualiza medidas/{uid}_{fecha} (H10: lo usan Cuerpo, Mi perfil y
   * la tarjeta "Anota tu peso de hoy"). Un dato vacío (null) no borra el que ya
   * había ese día (p. ej. la cintura). Recalcula lo que ve el grupo si se comparte.
   */
  function registrarMedida({ fecha: f, pesoKg = null, cinturaCm = null }) {
    const id = `${usuario.uid}_${f}`;
    const prev = medidas.find((m) => m.id === id);
    const datos = { fecha: f, pesoKg: pesoKg ?? prev?.pesoKg ?? null, cinturaCm: cinturaCm ?? prev?.cinturaCm ?? null };
    guardarMedida(usuario.uid, datos);
    medidas = [...medidas.filter((m) => m.id !== id), { id, uid: usuario.uid, ...datos }];
    sincronizarCompartido({ forzar: true });
    return datos;
  }

  /** "Anota tu peso de hoy para empezar…" (H10, F-57): Cuerpo sin ningún peso. */
  function guardarPesoHoyUI() {
    const campo = vista.querySelector("#cu-peso-hoy");
    const peso = leerMedida(campo?.value ?? borradorPesoHoy, "pesoKg");
    if (peso == null || Number.isNaN(peso)) { campo?.focus(); return aviso("Escribe tu peso: entre 20 y 400 kg."); }
    const hoy = hoyStr();
    registrarMedida({ fecha: hoy, pesoKg: peso });
    borradorPesoHoy = "";
    repintarPanel();
    vista.querySelector('[data-accion="guardar-medida"]')?.focus({ preventScroll: true });
    aviso(`Guardado (${fechaCorta(hoy)}): ${f1(peso)} kg. Es tu peso inicial.`);
  }

  async function borrarMedidaUI(id) {
    const m = medidas.find((x) => x.id === id);
    if (!m) return;
    const ok = await confirmar({ titulo: `¿Borrar la medida del ${fechaCorta(m.fecha)}?`, si: "Borrar", no: "Cancelar", peligro: true });
    if (!ok || !activo) return;
    borrarMedida(id);
    medidas = medidas.filter((x) => x.id !== id);
    sincronizarCompartido({ forzar: true });
    repintarPanel();
    aviso(`Borraste la medida del ${fechaCorta(m.fecha)}.`, {
      accion: "Deshacer", ms: MS_DESHACER,
      alTocar: () => {
        guardarMedida(usuario.uid, { fecha: m.fecha, pesoKg: m.pesoKg, cinturaCm: m.cinturaCm });
        medidas = [...medidas.filter((x) => x.id !== id), m];
        sincronizarCompartido({ forzar: true });
        repintarPanel();
      }
    });
  }

  /** "Compartir mi progreso corporal con el grupo" (apagado por defecto). */
  function fijarCompartirCuerpo(on) {
    if (privado.compartirCuerpo === on) return;
    privado = { ...privado, compartirCuerpo: on };
    guardarPrivado(usuario.uid, { compartirCuerpo: on });
    sincronizarCompartido({ forzar: true });
    aviso(on ? "Tu grupo verá solo el cambio de tu peso y tu cintura." : "Tu progreso corporal ya no se comparte.");
  }

  // ---------- Mi perfil (H9, F-30) ----------
  function guardarPerfilUI() {
    const tA = vista.querySelector("#pf-anio")?.value ?? "";
    const tE = vista.querySelector("#pf-estatura")?.value ?? "";
    const sx = vista.querySelector("#pf-sexo")?.value ?? "";
    // H10 (F-57): el peso solo se guarda si se editó (no se anota hoy el peso viejo).
    const tP = borradorPerfil.peso !== undefined ? (vista.querySelector("#pf-peso")?.value ?? borradorPerfil.peso) : "";
    const peso = String(tP).trim() ? leerMedida(tP, "pesoKg") : null;
    const y = Number(hoyStr().slice(0, 4));
    const anio = String(tA).trim() ? Number(String(tA).trim()) : null;
    if (anio != null && !(Number.isInteger(anio) && anio >= 1900 && anio <= y - 5)) {
      vista.querySelector("#pf-anio")?.focus();
      return aviso(`Escribe un año de nacimiento entre 1900 y ${y - 5}.`);
    }
    const est = String(tE).trim() ? Number(String(tE).trim().replace(",", ".")) : null;
    if (est != null && !(Number.isFinite(est) && est >= 100 && est <= 250)) {
      vista.querySelector("#pf-estatura")?.focus();
      return aviso("La estatura debe estar entre 100 y 250 cm.");
    }
    if (Number.isNaN(peso)) {
      vista.querySelector("#pf-peso")?.focus();
      return aviso("El peso debe estar entre 20 y 400 kg.");
    }
    const campos = { anioNacimiento: anio, sexo: ["hombre", "mujer", "nd"].includes(sx) ? sx : null, estaturaCm: est != null ? Math.round(est * 10) / 10 : null };
    privado = { ...privado, ...campos };
    guardarPrivado(usuario.uid, campos);
    // Mismo dato que Progreso → Yo → Cuerpo: medidas/{uid}_{hoy} (conserva la cintura de ese día).
    if (peso != null) registrarMedida({ fecha: hoyStr(), pesoKg: peso });
    borradorPerfil = {};
    repintarPanel();
    aviso(peso != null ? `Perfil guardado. Peso de hoy: ${f1(peso)} kg. Solo tú lo ves.` : "Perfil guardado. Solo tú lo ves.");
  }

  // ---------- Filtro de molestias (H9, F-23) ----------
  function fijarMolestias(set) {
    privado = { ...privado, molestias: set };
    guardarPrivado(usuario.uid, { molestias: ARTICULACIONES.map((a) => a.id).filter((id) => set.has(id)) });
  }

  function alternarMolestia(art, bloqueId) {
    const set = new Set(privado.molestias);
    set.has(art) ? set.delete(art) : set.add(art);
    fijarMolestias(set);
    repintarPanel();
    if (bloqueId) enfocarEn(bloqueId, `[data-accion="molestia"][data-art="${CSS.escape(art)}"]`);
  }

  function quitarMolestias() {
    const antes = new Set(privado.molestias);
    fijarMolestias(new Set());
    repintarPanel();
    vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    aviso("Quitaste el filtro de molestias.", { accion: "Deshacer", alTocar: () => { fijarMolestias(antes); repintarPanel(); } });
  }

  // ---------- Notas por ejercicio (H9, F-06) ----------
  function editarNota(bloqueId) {
    notaEditando = bloqueId;
    notaBorrador = null;
    repintarPanel();
    const campo = vista.querySelector(`#nota-${CSS.escape(bloqueId)}`);
    if (campo) { campo.focus({ preventScroll: true }); campo.setSelectionRange(campo.value.length, campo.value.length); }
  }

  /**
   * Guarda la nota (Enter o al salir del campo). `cancelar` = Esc: no se guarda.
   * Solo se cambia esa línea (sin repintar la tarjeta): si se salió del campo
   * tocando otro botón, ese toque no se pierde.
   */
  function terminarNota(input, cancelar = false, enfocar = true) {
    const bloqueId = input.dataset.nota, ejId = input.dataset.ej;
    if (notaEditando !== bloqueId) return;
    notaEditando = null;
    notaBorrador = null;
    if (!cancelar) {
      const t = String(input.value || "").trim().replace(/\s+/g, " ").slice(0, 200);
      if ((notas.get(ejId) || "") !== t) {
        notas = new Map(notas);
        t ? notas.set(ejId, t) : notas.delete(ejId);
        guardarNota(usuario.uid, ejId, t);
      }
    }
    const b = bloques.get(bloqueId)?.b, e = contenido.ejercicios.get(ejId);
    const caja = input.closest(".nota-ed");
    if (caja && b && e) caja.outerHTML = notaHTML(b, e);
    if (enfocar) enfocarEn(bloqueId, '[data-accion="editar-nota"]');
  }

  // ---------- Máquinas de placas y de discos (H12.3) ----------
  /** Ids de los ejercicios cuyo aviso de carga contraria ya se vio (en este teléfono). */
  const cargaAvisada = () => {
    const l = (almacen.leer(CLAVE_CARGA_AVISADA, null) || {})[usuario.uid];
    return new Set(Array.isArray(l) ? l : []);
  };
  function marcarCargaAvisada(ejId) {
    const todo = almacen.leer(CLAVE_CARGA_AVISADA, null) || {};
    const l = cargaAvisada();
    if (l.has(ejId)) return;
    l.add(ejId);
    almacen.guardar(CLAVE_CARGA_AVISADA, { ...todo, [usuario.uid]: [...l] });
  }

  /**
   * Aviso (una vez) si la persona había marcado la carga contraria de una
   * máquina con carga fija: {texto, pareja} o null. El botón de la pareja solo
   * si el bloque deja cambiar el ejercicio. La respuesta guardada no se borra.
   */
  function avisoCargaDe(e, cambiable) {
    const texto = textoContraria(e, equipoDe(e.id));
    if (!texto || cargaAvisada().has(e.id)) return null;
    return { texto, pareja: cambiable ? parejaDe(e, contenido.ejercicios) : null };
  }

  /** "Cambiar a máquina de discos/placas": lo mismo que elegir la pareja con el círculo. */
  function cambiarAPareja(bloqueId, ejId) {
    const b = bloques.get(bloqueId)?.b;
    const actual = b ? usadoDe(b) : null;
    if (!b || !actual || parejaDe(actual, contenido.ejercicios)?.id !== ejId) return;
    marcarCargaAvisada(actual.id);
    elegirHabitual(bloqueId, ejId);
    // El foco, al botón de vuelta (solo se ve con la tarjeta desplegada) o al título de la tarjeta.
    if (!abiertas.has(bloqueId) || !enfocarEn(bloqueId, '.log-x [data-accion="pareja"]')) enfocarEn(bloqueId, "button.slot-abrir");
  }

  /** "Entendido" del aviso de carga contraria. */
  function cargaEntendido(bloqueId, ejId) {
    marcarCargaAvisada(ejId);
    repintarPanel();
    if (!enfocarEn(bloqueId, "input[data-reg]")) enfocarEn(bloqueId, "button.slot-abrir");
  }

  // ---------- Peso de la barra o la máquina (H9, F-29) y cómo se carga (H12.1) ----------
  /**
   * Abre la hoja del equipo. En las máquinas (placas o discos) empieza por
   * "¿Cómo se carga esta máquina?"; en barra, barra Z y Smith, por el peso.
   * H12.3: en las máquinas con carga fija no se pregunta la carga (las de
   * discos van directo al peso; las de placas no abren la hoja).
   * `siguiente` = campo que recibe el foco al cerrar.
   */
  function abrirHojaEquipo(ejId, { siguiente = null } = {}) {
    const e = contenido.ejercicios.get(ejId);
    if (!e || !(cargaElegible(e) || conBase(e))) return;
    preguntadosBase.add(ejId);
    if (!dialogoEq) dialogoEq = crearHoja("equipo-h", "eq-t", alCerrarHojaEquipo);
    eqDlg = { ejId, paso: cargaElegible(e) ? "carga" : "peso", valor: null, campo: null, sugerencias: [], siguiente, origen: document.activeElement };
    if (!dialogoEq.open) dialogoEq.showModal();
    pintarHojaEquipo();
    dialogoEq.querySelector("#eq-t")?.focus({ preventScroll: true });
    // Sugerencias del grupo: lo que anotaron los demás miembros (caché primero).
    const otros = miembros().filter((m) => !m.esYo);
    Promise.all(otros.map(async (m) => ({ nombre: String(m.nombre || "").trim().split(/\s+/)[0] || "Alguien", eq: await leerEquipoDe(m.uid, ejId) }))).then((lista) => {
      if (!eqDlg || eqDlg.ejId !== ejId) return;
      // Sin `carga` guardada, el del otro miembro es el de la librería (igual que el propio).
      eqDlg.sugerencias = lista.filter((x) => x.eq).map((x) => ({
        nombre: x.nombre, kg: x.eq.kg, carga: preguntaCarga(e) ? tipoCarga(e, x.eq) : null
      })).filter((x) => x.carga || typeof x.kg === "number");
      if (eqDlg.sugerencias.length) pintarHojaEquipo();
    });
  }

  function pintarHojaEquipo() {
    if (!eqDlg || !dialogoEq?.open) return;
    const e = contenido?.ejercicios.get(eqDlg.ejId);
    if (!e) return dialogoEq.close();
    const a = document.activeElement;
    const enCampo = a?.id === "eq-kg" && dialogoEq.contains(a);
    if (enCampo) eqDlg.campo = a.value;
    dialogoEq.innerHTML = hojaEquipoHTML({ e, equipo: equipoDe(e.id), paso: eqDlg.paso, sugerencias: eqDlg.sugerencias, valor: eqDlg.valor, campo: eqDlg.campo });
    if (enCampo) dialogoEq.querySelector("#eq-kg")?.focus({ preventScroll: true });
  }

  function alCerrarHojaEquipo() {
    const d = eqDlg;
    eqDlg = null;
    if (dialogoEq) dialogoEq.innerHTML = "";
    if (!d) return;
    const destino = (d.siguiente && vista.querySelector(d.siguiente)) || (d.origen && document.contains(d.origen) ? d.origen : null);
    destino?.focus?.({ preventScroll: true });
  }

  /** Pasa a otro paso de la hoja y lleva el foco al título. */
  function pasoHojaEquipo(paso, valor = null) {
    eqDlg.paso = paso;
    eqDlg.valor = valor;
    pintarHojaEquipo();
    dialogoEq.querySelector("#eq-t")?.focus({ preventScroll: true });
  }

  /**
   * H12.1: la persona eligió cómo se carga su máquina. Placas → se guarda y
   * listo (sin peso). Discos → sigue "¿Cuánto pesa la máquina sin discos?"
   * (o, con `kg` de una sugerencia del grupo, se usa ese peso).
   */
  function elegirCarga(carga, kg) {
    if (!eqDlg) return;
    const id = eqDlg.ejId;
    if (carga === "placas") return fijarEquipoEj(id, { ...(equipoDe(id) || { pesoBaseKg: null, aplicarAAnteriores: null }), carga: "placas" });
    if (typeof kg === "number") return elegirPesoBase(kg);
    pasoHojaEquipo("peso");
  }

  /** Guarda el peso base elegido (número o null = "No sé"); si hace falta, pregunta por los registros anteriores. */
  function elegirPesoBase(kg) {
    if (!eqDlg) return;
    const id = eqDlg.ejId;
    const equipo = equipoDe(id);
    if (hayQuePreguntarAnteriores(registros.values(), id, equipo, kg)) return pasoHojaEquipo("anteriores", kg);
    fijarPesoBase(id, kg, equipo?.aplicarAAnteriores ?? null);
  }

  function fijarPesoBase(id, kg, aplicar) {
    const e = contenido.ejercicios.get(id);
    // En una máquina, elegir un peso es elegir "discos" (H12.1). H12.3: con carga
    // fija no se toca la carga guardada (null = se conserva la que había).
    const carga = cargaElegible(e) ? "discos" : null;
    fijarEquipoEj(id, { pesoBaseKg: kg, aplicarAAnteriores: aplicar, carga });
  }

  /** Guarda el documento de equipo, actualiza el registro de hoy y avisa. */
  function fijarEquipoEj(id, eq) {
    const e = contenido.ejercicios.get(id);
    const antes = equipoDe(id);
    const datos = { pesoBaseKg: eq.pesoBaseKg ?? null, aplicarAAnteriores: eq.aplicarAAnteriores ?? null, carga: eq.carga ?? antes?.carga ?? null };
    equipoBase = new Map(equipoBase).set(id, datos);
    guardarEquipo(usuario.uid, id, datos);
    // El registro de hoy de ese ejercicio pasa a llevar el peso base nuevo (o a no llevarlo, en placas).
    const kgHoy = conBase(e) ? datos.pesoBaseKg : undefined;
    for (const r of registros.values()) {
      if (r.ejercicioId === id && r.fecha === hoyStr() && r.pesoBaseKg !== kgHoy && !borradores.has(r.id)) escribir(r.id, r);
    }
    dialogoEq?.close();
    repintarPanel();
    if (tipoCarga(e, datos) === "placas") aviso(`${e?.nombre || "Ejercicio"}: máquina de placas`);
    else if (datos.pesoBaseKg == null) aviso("Listo. Puedes anotarlo cuando lo sepas, tocando “+ ? kg”.");
    else aviso(`${e?.nombre || "Ejercicio"}: ${etiquetaBase(e, datos)}`);
  }

  /** Al salir de una casilla de kg: la primera vez que se registra el ejercicio, pregunta (cómo se carga y) el peso base. */
  function preguntarBase(input, b) {
    if (input.dataset.campo !== "kg" || !String(input.value).trim()) return;
    const e = contenido.ejercicios.get(registroDe(b)?.ejercicioId);
    if (!e || !(cargaElegible(e) || conBase(e)) || equipoBase.has(e.id) || preguntadosBase.has(e.id)) return;
    const j = +input.dataset.j;
    abrirHojaEquipo(e.id, { siguiente: `input[data-reg="${CSS.escape(b.id)}"][data-j="${j}"][data-campo="reps"]` });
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
    vistaProgreso = v;
    histLimite = HIST_PASO;
    almacen.guardar(CLAVE_PROGRESO, v);
    repintarPanel();
  }

  /** Abre "Traer mis datos de la v1.2" en Ajustes → Datos (desde Ajustes o desde el aviso). */
  function abrirMigracion(fuente = null) {
    migrando = true;
    mig.abrir(fuente);
    abrirAjustes("#mig-t");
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
    const t = ev.target.closest("[data-pestana],[data-pv],[data-av],[data-akg],[data-abase],[data-aprog],[data-anivel],[data-aregion],[data-achip],[data-eje],[data-detalle],[data-abrir],[data-usar],[data-solohoy],[data-volver],[data-vermas],[data-ficha],[data-siempre],[data-fav],[data-filtro],[data-cerrar],[data-consejo],[data-ver3d],[data-accion]");
    // H13: un toque fuera del menú del tipo de serie lo cierra.
    if (menuSerie && raiz === vista && !(t && raiz.contains(t) && (t.dataset.accion === "tipo-serie" || t.dataset.accion === "tipo-elegir"))) cerrarMenuSerie();
    if (!t || !raiz.contains(t)) return;
    const d = t.dataset;
    const enFicha = raiz === dialogo;
    if (d.pestana) {
      elegirPestana(d.pestana);
      // Desde el mensaje "Todavía no hay registros": el foco va a la pestaña elegida.
      if (!t.classList.contains("tab")) vista.querySelector('.tab[aria-selected="true"]')?.focus({ preventScroll: true });
    }
    else if (d.pv) elegirVistaProgreso(d.pv);
    else if (d.av) cambiarArana("vista", d.av);
    else if (d.akg) cambiarArana("kgModo", d.akg);
    else if (d.abase) cambiarArana("base", d.abase);
    else if (d.aprog) cambiarArana("progModo", d.aprog);
    else if (d.anivel) cambiarArana("nivel", d.anivel);
    else if (d.aregion) { if (!t.disabled) cambiarArana("region", d.aregion, { grupos: (d.grupos || "").split(",").filter(Boolean), todos: t.getAttribute("aria-pressed") === "true" }); }
    else if (d.achip) { if (!t.disabled) cambiarArana("chip", d.achip); }
    else if (d.eje) cambiarArana("eje", d.eje);
    else if (d.detalle) abrirDetalle(d.detalle);
    else if (d.abrir) alternar(d.abrir);
    else if (d.consejo) alternarConsejo(t);
    else if (d.fav) alternarFavorito(d.fav, d.ej, enFicha);
    else if (d.usar) elegirHabitual(d.usar, d.ej);
    else if (d.siempre) { cerrarFicha(true); elegirHabitual(d.siempre, d.ej); }
    else if (d.solohoy) { if (enFicha) cerrarFicha(true); usarSoloHoy(d.solohoy, d.ej); }
    else if (d.volver) volver(d.volver);
    else if (d.ficha) abrirFicha(d.ficha, d.ej);
    else if (d.ver3d) ver3D(t, raiz);
    else if (t.hasAttribute("data-cerrar")) {
      if (raiz === dialogoDet) cerrarDetalle();
      else if (raiz === dialogoRes || raiz === dialogoEq) raiz.close();
      else cerrarFicha();
    }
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
    else if (d.accion === "compartir-grupo") compartirLinkGrupo();
    else if (d.accion === "salir-grupo") salirMiGrupo();
    else if (d.accion === "reintentar") cargar();
    else if (d.accion === "abrir-migracion") abrirMigracion();
    else if (d.accion === "exportar-entrenamientos") exportarDatos("entrenamientos");
    else if (d.accion === "exportar-medidas") exportarDatos("medidas");
    else if (d.accion === "ir-migracion") abrirMigracion(hayV1 ? "telefono" : null);
    else if (d.accion === "cerrar-aviso-v1") cerrarAvisoV1();
    else if (d.accion === "barra-programa") alternarBarra(t);
    else if (d.accion === "ver-programa") verPrograma();
    else if (d.accion === "confirmar-inicio") fijarInicio(propuesta());
    else if (d.accion === "cambiar-inicio") irAInicio();
    else if (d.accion === "reiniciar-programa") reiniciarPrograma();
    else if (d.accion === "mas-serie") masSerie(d.bloqueId);
    // H13: registro más rápido
    else if (d.accion === "tipo-serie") abrirMenuSerie(d.bloqueId, +d.j);
    else if (d.accion === "tipo-elegir") fijarTipoSerie(d.bloqueId, +d.j, d.tipo);
    else if (d.accion === "repetir") { let v = null; try { v = JSON.parse(d.v); } catch { /* sin valores */ } repetirSerie(d.bloqueId, +d.j, v); }
    else if (d.accion === "mas-calentamiento") masCalentamiento(d.bloqueId);
    else if (d.accion === "mas-caida") masCaida(d.bloqueId, +d.j, d.kg === "" || d.kg == null ? null : Number(d.kg));
    else if (d.accion === "reabrir") reabrir(d.bloqueId);
    else if (d.accion === "superserie") activarSuperserie(d.bloqueId);         // H14
    else if (d.accion === "quitar-superserie") quitarSuperserie(d.bloqueId);
    else if (d.accion === "disco") alternarDisco(Number(d.kg));
    else if (d.accion === "disco-agregar") agregarDisco();
    else if (d.accion === "iniciar-descanso") { const b = bloques.get(d.bloqueId)?.b; if (b) iniciarDescanso(b); }
    else if (d.accion === "abrir-ajustes") abrirAjustes();
    else if (d.accion === "cerrar-ajustes") cerrarAjustes();
    else if (d.accion === "ir-seccion") irASeccion(d.sec);
    else if (d.accion === "instalar") tocarInstalar();
    else if (d.accion === "instalar-ahora-no") ahoraNoInstalar();
    else if (d.accion === "instalar-como") {
      pasosInstalar = !pasosInstalar;
      repintarPanel();
      vista.querySelector('[data-accion="instalar-como"]')?.focus({ preventScroll: true });
    }
    else if (d.accion === "hist-abrir") abrirSesionHist(d.fecha, d.dia);
    else if (d.accion === "hist-borrar") borrarUnoHist(d.id);
    else if (d.accion === "hist-borrar-fecha") borrarFechaHist(d.fecha);
    else if (d.accion === "hist-mas") {
      const antes = histLimite;
      histLimite += HIST_PASO;
      repintarPanel();
      vista.querySelectorAll(".hcard")[antes]?.querySelector("button")?.focus({ preventScroll: true });
    }
    else if (d.accion === "terminar-sesion") abrirResumen();
    else if (d.accion === "compartir-resumen") compartirResumen(d.modo);
    // H16: Resumen de la semana, el mes y el año, y "Tu semana"
    else if (d.accion === "rp-tipo") cambiarPeriodo(d.tipo);
    else if (d.accion === "rp-mover") moverResumen(Number(d.n));
    else if (d.accion === "rp-compartir") compartirPeriodo();
    else if (d.accion === "tu-semana-ver") verResumenSemana();
    else if (d.accion === "tu-semana-ocultar") ocultarTuSemana();
    else if (d.accion === "guardar-medida") guardarMedidaUI();
    else if (d.accion === "guardar-peso-hoy") guardarPesoHoyUI();
    else if (d.accion === "por-que-fuerza") alternarPorQue(t);
    else if (d.accion === "que-es-equiv") { equivAbierto = !equivAbierto; pintarDetalle(); dialogoDet?.querySelector('[data-accion="que-es-equiv"]')?.focus({ preventScroll: true }); }
    else if (d.accion === "borrar-medida") borrarMedidaUI(d.id);
    else if (d.accion === "guardar-perfil") guardarPerfilUI();
    else if (d.accion === "ir-perfil") abrirAjustes("#pf-peso");
    // H11.1: gráfico de araña y calidad de los datos
    else if (d.accion === "ar-chips") { cambiarArana("chips"); vista.querySelector('[data-accion="ar-chips"]')?.focus({ preventScroll: true }); }
    else if (d.accion === "ver-registro") verRegistro(d.fecha, d.dia, d.rutina);
    else if (d.accion === "dud-revisar") {
      dudAbiertos.has(d.id) ? dudAbiertos.delete(d.id) : dudAbiertos.add(d.id);
      repintarPanel();
      vista.querySelector(`[data-accion="dud-revisar"][data-id="${CSS.escape(d.id)}"]`)?.focus({ preventScroll: true });
    }
    else if (d.accion === "dud-corregir") { const r = registros.get(d.id); if (r) verRegistro(r.fecha, r.diaId, r.rutinaId); }
    else if (d.accion === "dud-ok") marcarCorrecto(d.id);
    else if (d.accion === "cambiar-ej") abrirCambio(d.id);
    else if (d.accion === "molestias") {
      molestiasAbiertas.has(d.bloqueId) ? molestiasAbiertas.delete(d.bloqueId) : molestiasAbiertas.add(d.bloqueId);
      repintarPanel();
      enfocarEn(d.bloqueId, '[data-accion="molestias"]');
    }
    else if (d.accion === "molestia") alternarMolestia(d.art, d.bloqueId);
    else if (d.accion === "quitar-molestias") quitarMolestias();
    else if (d.accion === "editar-nota") editarNota(d.bloqueId);
    else if (d.accion === "peso-base") abrirHojaEquipo(d.ej);
    else if (d.accion === "pareja") cambiarAPareja(d.bloqueId, d.ej);
    else if (d.accion === "carga-entendido") cargaEntendido(d.bloqueId, d.ej);
    else if (d.accion === "eq-carga") elegirCarga(d.carga);
    else if (d.accion === "eq-sugerida") elegirCarga(d.carga, d.kg === "" || d.kg == null ? null : Number(d.kg));
    else if (d.accion === "eq-valor") elegirPesoBase(Number(d.kg));
    else if (d.accion === "eq-nose") elegirPesoBase(null);
    else if (d.accion === "eq-guardar") {
      const kg = pesoBaseValido(dialogoEq?.querySelector("#eq-kg")?.value);
      if (kg == null) { dialogoEq?.querySelector("#eq-kg")?.focus(); aviso("Escribe un peso entre 0 y 500 kg, o elige “No sé”."); }
      else elegirPesoBase(kg);
    }
    else if (d.accion === "eq-anteriores" && eqDlg) fijarPesoBase(eqDlg.ejId, eqDlg.valor, d.si === "1");
    else if (d.accion?.startsWith("mig-")) mig.clic(t);
  }
  vista.addEventListener("click", alClic, senal);
  // Tuerca de la cabecera (H9, F-38): abre o cierra Ajustes.
  botonAjustes?.addEventListener("click", () => (enAjustes ? cerrarAjustes() : abrirAjustes()), senal);
  // Botón Atrás del teléfono: cierra Ajustes (y, más adelante, en la app nativa).
  addEventListener("popstate", () => { if (enAjustes) { ajustesEnHistorial = false; cerrarAjustes(true); } }, senal);

  // Casillas del registro: se guarda mientras se teclea.
  vista.addEventListener("input", (ev) => {
    if (ev.target.dataset?.campo) {
      anotar(ev.target);
      // H9: la aclaración "Anota el peso de una mancuerna" se muestra hasta el primer kg.
      if (!avisoMancuernas && ev.target.dataset.campo === "kg" && ev.target.value.trim()) {
        const e = usadoDe(bloques.get(ev.target.dataset.reg)?.b || {});
        if (e && porUnidad(e)) { avisoMancuernas = true; almacen.guardar(CLAVE_MANCUERNAS, true); }
      }
    }
    else if (ev.target.dataset?.busca) {
      // H12.1: solo se repinta la lista (el campo conserva el foco y el teclado).
      const id = ev.target.dataset.busca;
      busquedas.set(id, ev.target.value);
      const b = bloques.get(id)?.b;
      const caja = vista.querySelector(`[data-mas="${CSS.escape(id)}"]`);
      if (b && caja) {
        caja.innerHTML = resultadosHTML(b, seccionesDe(b));
      }
    }
    else if (ev.target.dataset?.nota) {
      notaBorrador = ev.target.value;
      const n = vista.querySelector(`[data-nota-n="${CSS.escape(ev.target.dataset.nota)}"]`);
      if (n) n.textContent = `${ev.target.value.length}/200`;
    }
    else if (ev.target.id === "cu-peso") borradorMedida.peso = ev.target.value;
    else if (ev.target.id === "cu-cintura") borradorMedida.cintura = ev.target.value;
    else if (ev.target.id === "pf-anio") borradorPerfil.anio = ev.target.value;
    else if (ev.target.id === "pf-estatura") borradorPerfil.estatura = ev.target.value;
    else if (ev.target.id === "pf-peso") borradorPerfil.peso = ev.target.value;
    else if (ev.target.id === "cu-peso-hoy") borradorPesoHoy = ev.target.value;
    else if (ev.target.id === "nombre-visible") borradorNombre = ev.target.value;
    else if (ev.target.id === "grupo-nuevo") borradorGrupoNuevo = ev.target.value;
    else if (ev.target.id === "grupo-nombre") borradorGrupoNombre = ev.target.value;
    else if (ev.target.id === "disco-nuevo") borradorDisco = ev.target.value;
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
    else if (t.id === "aj-pasar") { pasarSolo = t.checked; almacen.guardar(CLAVE_PASAR, pasarSolo); if (!pasarSolo) { cerradas.clear(); abiertasAMano.clear(); } }
    else if (t.id === "aj-pantalla") { pantalla = t.checked; almacen.guardar(CLAVE_PANTALLA, pantalla); actualizarPantalla(); }
    else if (t.id === "cu-fecha") borradorMedida.fecha = t.value || null;
    else if (t.id === "pf-sexo") borradorPerfil.sexo = t.value;
    else if (t.id === "aj-cuerpo") fijarCompartirCuerpo(t.checked);
    else if (t.id === "aj-fuerza") fijarCompartirFuerza(t.checked);
    else if (t.id === "ar-comp") { estadoArana.comparar = t.checked; guardarEstadoArana(); repintarPanel(); }
    else if (t.dataset?.campo) {
      const b = bloques.get(t.dataset.reg)?.b;
      if (b) {
        guardarYa(idDe(b)); descansoAuto(t, b); preguntarBase(t, b);
        // H14: si completó una serie de una superserie (sin cerrar el par), al otro ejercicio.
        if (!revisarCierre(b) && t.dataset.caida == null && ssDe(b)) {
          const campos = camposDe(tipoDe(usadoDe(b)));
          if (t.dataset.campo === campos[campos.length - 1] && serieCompleta(registroDe(b)?.series?.[+t.dataset.j], tipoDe(usadoDe(b)))) pasoDiferido(b, +t.dataset.j);
        }
      }
    }
  }, senal);

  // H13: al salir de una tarjeta completa (p. ej. después de las caídas), se cierra.
  vista.addEventListener("focusout", (ev) => {
    // Una casilla o un botón del registro ("+ caída", menú del tipo…) pierde el foco hacia fuera de la tarjeta.
    const t = ev.target;
    const art = t?.closest?.("[data-bloque]");
    if (!art || !(t.dataset?.campo || t.closest(".log"))) return;
    if (ev.relatedTarget && art.contains(ev.relatedTarget)) return;
    const b = bloques.get(art.dataset.bloque)?.b;
    if (b && !cierrePendiente) revisarCierre(b);
  }, senal);
  // H13: "Por lado" de la casilla de kg que recibe el foco.
  vista.addEventListener("focusin", (ev) => {
    const t = ev.target;
    if (t?.dataset?.campo !== "kg" || !t.dataset.reg) return;
    const b = bloques.get(t.dataset.reg)?.b;
    if (b && t.value.trim()) pintarLado(b, t);
  }, senal);
  // H13: último toque dentro de una tarjeta (para no cerrarla bajo el dedo) y
  // el ✓ no le quita el foco a la casilla abierta (el teclado sigue igual).
  vista.addEventListener("pointerdown", (ev) => {
    const art = ev.target.closest?.("[data-bloque]");
    toqueEn = { bloqueId: art?.dataset.bloque || null, ms: Date.now() };
  }, senal);
  vista.addEventListener("mousedown", (ev) => {
    if (ev.target.closest?.('[data-accion="repetir"]')) ev.preventDefault();
  }, senal);

  // Nota (H9): se guarda al salir del campo.
  vista.addEventListener("focusout", (ev) => {
    if (ev.target.dataset?.nota && notaEditando === ev.target.dataset.nota) terminarNota(ev.target, false, false);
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
    // Nota (H9): Enter guarda, Esc cancela.
    if (ev.target.dataset?.nota && (ev.key === "Enter" || ev.key === "Escape")) {
      ev.preventDefault();
      return terminarNota(ev.target, ev.key === "Escape");
    }
    if (ev.key === "Enter" && (ev.target.id === "cu-peso" || ev.target.id === "cu-cintura")) {
      ev.preventDefault();
      return ev.target.id === "cu-peso" ? vista.querySelector("#cu-cintura")?.focus() : guardarMedidaUI();
    }
    if (ev.key === "Enter" && ev.target.id === "cu-peso-hoy") {
      ev.preventDefault();
      return guardarPesoHoyUI();
    }
    if (ev.key === "Enter" && (ev.target.id === "pf-anio" || ev.target.id === "pf-estatura" || ev.target.id === "pf-peso")) {
      ev.preventDefault();
      return guardarPerfilUI();
    }
    if (ev.key === "Enter" && (ev.target.id === "grupo-nuevo" || ev.target.id === "grupo-nombre")) {
      ev.preventDefault();
      return ev.target.id === "grupo-nuevo" ? crearMiGrupo() : guardarNombreGrupo();
    }
    if (ev.key === "Enter" && ev.target.id === "disco-nuevo") {
      ev.preventDefault();
      return agregarDisco();
    }
    // H13: Escape cierra el menú del tipo de serie.
    if (ev.key === "Escape" && menuSerie) {
      ev.preventDefault();
      return cerrarMenuSerie(true);
    }
    // Enter en una casilla: pasa a la siguiente.
    // H13 (F-39): en el último campo de una serie, si la tarjeta quedó completa,
    // se cierra y el foco pasa a la siguiente tarjeta no completada.
    if (ev.key === "Enter" && ev.target.dataset?.campo) {
      ev.preventDefault();
      const t = ev.target, b = bloques.get(t.dataset.reg)?.b;
      if (b && pasarSolo) {
        const campos = t.dataset.caida != null ? ["kg", "reps"] : camposDe(tipoDe(contenido.ejercicios.get(registroDe(b)?.ejercicioId)));
        if (t.dataset.campo === campos[campos.length - 1]) {
          const id = idDe(b);
          guardarYa(id);
          descansoAuto(t, b);
          // Tarjeta completa (con un drop set: con al menos una caída hecha): pasa a la siguiente.
          // H14: en una superserie, cuando las dos están completas; si no, al otro ejercicio.
          if (cerrable(b)) { clearTimeout(cierrePendiente?.timer); cierrePendiente = null; avanzar(b, { foco: true }); return; }
          if (t.dataset.caida == null && !abiertasAMano.has(id) && serieCompleta(registroDe(b)?.series?.[+t.dataset.j], tipoDe(usadoDe(b))) &&
            pasarEnSS(b, +t.dataset.j, { foco: true })) { clearTimeout(pasoPendiente?.timer); pasoPendiente = null; return; }
          // Drop set sin terminar: el foco va a "+ caída" (para otra caída se toca ese botón).
          const caidas = registroDe(b)?.series?.[+t.dataset.j]?.caidas;
          const esDrop = tipoSerie(registroDe(b)?.series?.[+t.dataset.j]) === "drop";
          const masCaidas = esDrop && (!Array.isArray(caidas) || caidas.length < MAX_CAIDAS);
          // (si la serie D acaba de recibir su peso, el botón todavía no está pintado)
          if (masCaidas && !enTarjeta(b.id, '[data-accion="mas-caida"]')) repintarPanel();
          const boton = masCaidas ? enTarjeta(b.id, '[data-accion="mas-caida"]') : null;
          if (boton) { boton.focus(); return; }
        }
      }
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
    for (const r of lista) nuevo.set(r.id, r);
    // Con escrituras pendientes, lo escrito en este teléfono manda (la foto puede ser vieja).
    // Sin pendientes, el servidor ya tiene todo: se acepta tal cual.
    if (!pendientes) locales.clear();
    for (const [id, r] of locales) r ? nuevo.set(id, r) : nuevo.delete(id);
    let cambio = nuevo.size !== registros.size;
    for (const [id, r] of nuevo) {
      const f = firma(r);
      nuevasFirmas.set(id, f);
      if (firmas.get(id) !== f) cambio = true;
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
      const igual = JSON.stringify([elecciones, soloHoy, superseries]) === JSON.stringify([x.mapa, x.soloHoy, x.superseries]);
      elecciones = x.mapa;
      soloHoy = x.soloHoy;
      superseries = x.superseries;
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
      pararEquipo?.();
      await Promise.all([
        primeraLectura((listo) => escucharMiGrupo(grupoId, listo)),
        primeraLectura((listo) => {
          let primera = true;
          const mismo = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
          pararPerfil = escucharPerfil(usuario.uid, (pf) => {
            const igual = mismo(pf.favoritos, favoritos) && mismo(pf.equipoNoDisponible, equipoNo) &&
              pf.nombreVisible === nombreVisible && pf.grupoId === grupoId && pf.migracionV1 === migracionV1 &&
              pf.fechaInicio === fechaInicio && JSON.stringify(pf.historialRutinas) === JSON.stringify(historial) &&
              JSON.stringify(pf.discosDisponibles) === JSON.stringify(discos);
            discos = pf.discosDisponibles; // H13: null = los de por defecto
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
        // H9: peso de barra y máquina (afecta la sugerencia: se espera para no cambiarla enseguida).
        primeraLectura((listo) => {
          let primera = true;
          pararEquipo = escucharEquipo(usuario.uid, (m) => {
            // Solo se repinta si cambió algo (el eco de una escritura propia no repinta).
            const igual = JSON.stringify([...m]) === JSON.stringify([...equipoBase]);
            equipoBase = m;
            if (primera) { primera = false; listo(); }
            else if (!igual && activo && pintado) repintarPanel();
          }, () => { if (primera) { primera = false; listo(); } });
        }),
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
              programarFuerza();
            }
          }, () => {
            if (primera) { primera = false; listo(); }
            aviso("No se pudieron leer tus registros.");
          });
        })
      ]);
      if (!activo) return;
      escucharSeguimiento();
      pintarRutina();
      pintado = true;
      pintarBotonAjustes();
      asegurarRutinas();
      actualizarPantalla();
      revisarInvitacion();
    } catch (e) {
      if (activo) pintarError(e);
    }
  }

  /**
   * Escuchas del H9 que no hacen falta para la primera pintura: perfil
   * privado (molestias, compartir), notas y medidas. Repintan al llegar.
   */
  function escucharSeguimiento() {
    pararPrivado?.(); pararNotas?.(); pararMedidas?.();
    const repintar = () => { if (activo && pintado && contenido?.rutina) repintarPanel(); };
    pararPrivado = escucharPrivado(usuario.uid, (pv) => {
      const clave = (x) => JSON.stringify([x.anioNacimiento, x.sexo, x.estaturaCm, [...x.molestias].sort(), x.compartirCuerpo, x.compartirFuerza]);
      const igual = clave(privado) === clave(pv);
      privado = pv;
      if (pv.confirmado) { privadoConfirmado = true; sincronizarCompartido(); }
      if (!igual) repintar();
    });
    // Solo se repinta si cambió algo: el eco de una escritura propia no repinta.
    pararNotas = escucharNotas(usuario.uid, (m) => {
      const igual = JSON.stringify([...m]) === JSON.stringify([...notas]);
      notas = m;
      if (!igual) repintar();
    });
    const claveMedidas = (l) => JSON.stringify([...l].map((m) => [m.id, m.pesoKg, m.cinturaCm]).sort());
    pararMedidas = escucharMedidas(usuario.uid, (l) => {
      const igual = claveMedidas(l) === claveMedidas(medidas);
      medidas = l;
      sincronizarCompartido();
      if (!igual) repintar();
    });
  }

  descanso.iniciarDescansos(); // retoma un descanso en curso si la página se recargó
  // H12: cambia la tarjeta y Ajustes → App cuando el navegador ofrece instalar o se instala.
  const pararInstalacion = alCambiarInstalacion(() => {
    if (activo && pintado && contenido?.rutina) repintarPanel();
  });
  cargar();

  return function desmontar() {
    guardarTodo();
    activo = false;
    actualizarPantalla();
    descanso.parar();
    control.abort();
    pararInstalacion();
    pararElecciones?.();
    pararRegistros?.();
    pararPerfil?.();
    pararPrivado?.(); pararEquipo?.(); pararNotas?.(); pararMedidas?.();
    pararGrupoTodo();
    cerrarConfirmar();
    cerrar3D();
    if (botonAjustes) botonAjustes.hidden = true;
    for (const d of [dialogoRes, dialogoEq]) { if (d?.open) d.close(); d?.remove(); }
    if (dialogo?.open) dialogo.close();
    dialogo?.remove();
    if (dialogoDet?.open) dialogoDet.close();
    dialogoDet?.remove();
    if (dialogoRut?.open) dialogoRut.close();
    dialogoRut?.remove();
    clearTimeout(repintarRutinas);
    clearTimeout(timerFuerza);
    ocultar();
  };
}
