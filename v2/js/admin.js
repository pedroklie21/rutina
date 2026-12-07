// Página de administración: carga los datos semilla (v2/data/*.json) en Firestore.
// Solo el administrador puede escribir: lo garantizan las reglas (firestore.rules).
import {
  collection, doc, writeBatch, serverTimestamp,
  getCountFromServer, getDocFromServer, getDocsFromServer
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { alCambiarSesion, entrarConGoogle, cerrarSesion } from "./auth.js";
import { ADMIN_EMAIL } from "./firebase-config.js";
import { VERSION } from "./version.js";
import { huellaEjercicios } from "./huella.js";
import { problemasMedia } from "./media.js";

const vista = document.getElementById("vista");
document.getElementById("version").textContent = VERSION;

const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function mostrar(html) {
  vista.innerHTML = html;
  vista.removeAttribute("aria-busy");
}

// ---------- Semilla ----------

async function leerJSON(nombre) {
  const r = await fetch(`data/${nombre}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`No se pudo leer data/${nombre} (${r.status})`);
  return r.json();
}

// Rutinas (H8.1): data/rutinas/index.json = {recomendada, rutinas: [ids]} y un
// archivo por rutina, data/rutinas/{id}.json. (data/rutina.json queda como
// histórico: ya no se lee.)
async function leerSemilla() {
  const [ejercicios, indice, musculos, claves, programa, fuerza] = await Promise.all([
    leerJSON("ejercicios.json"), leerJSON("rutinas/index.json"), leerJSON("musculos.json"), leerJSON("claves.json"),
    leerJSON("programa.json"), leerJSON("fuerza.json")
  ]);
  const ids = Array.isArray(indice?.rutinas) ? indice.rutinas : [];
  const rutinas = await Promise.all(ids.map((id) => {
    if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) throw new Error(`rutinas/index.json tiene un id no válido: "${id}"`);
    return leerJSON(`rutinas/${id}.json`).then((r) => ({ ...r, _archivo: id }));
  }));
  return { ejercicios, indice, rutinas, musculos, claves, programa, fuerza };
}

/** La rutina tal como se sube (sin el nombre del archivo, que solo sirve para revisar). */
const sinArchivo = ({ _archivo, ...r }) => r;

const TIPOS_CLAVES = ["tabla", "lista", "pasos"];

// Firestore no acepta listas dentro de listas: cada fila de una tabla de
// Claves se sube como {celdas: [...]} (la app lee los dos formatos).
function clavesParaFirestore(claves) {
  return {
    ...claves,
    secciones: (claves.secciones || []).map((x) =>
      Array.isArray(x.filas) ? { ...x, filas: x.filas.map((f) => ({ celdas: Array.isArray(f) ? f : f?.celdas || [] })) } : x)
  };
}

// Revisa programa.json (H8): fases, ciclo y calentamiento (de los días de todas las rutinas).
function revisarPrograma(programa, rutinas) {
  const problemas = [];
  const fases = Array.isArray(programa?.fases) ? programa.fases : [];
  if (!fases.length) problemas.push("programa.json no tiene fases[]");
  const ids = new Set();
  for (const [i, f] of fases.entries()) {
    const nombre = f?.id || `#${i + 1}`;
    if (!f?.id || !f.nombre) problemas.push(`Programa: la fase ${nombre} necesita id y nombre`);
    if (ids.has(f?.id)) problemas.push(`Programa: fase repetida ${f.id}`);
    ids.add(f?.id);
    const s = f?.semanas;
    if (!Array.isArray(s) || s.length !== 2 || !s.every(Number.isInteger) || s[0] < 1 || s[1] < s[0])
      problemas.push(`Programa: la fase ${nombre} necesita semanas [desde, hasta]`);
    if (!(typeof f?.factorSeries === "number" && f.factorSeries > 0 && f.factorSeries <= 1))
      problemas.push(`Programa: la fase ${nombre} necesita factorSeries entre 0 y 1`);
  }
  const c = programa?.ciclo;
  if (c) {
    const lista = Array.isArray(c.fasesPorSemanaDelCiclo) ? c.fasesPorSemanaDelCiclo : [];
    if (!Number.isInteger(c.desdeSemana) || c.desdeSemana < 1) problemas.push("Programa: ciclo.desdeSemana debe ser un número de semana");
    if (!lista.length || c.longitud !== lista.length) problemas.push("Programa: ciclo.longitud debe ser el largo de fasesPorSemanaDelCiclo");
    for (const id of lista) if (!ids.has(id)) problemas.push(`Programa: el ciclo usa la fase "${id}", que no existe`);
  }
  const cal = programa?.calentamiento;
  if (!cal) problemas.push("programa.json no tiene calentamiento");
  else {
    if (!Array.isArray(cal.aproximacion?.primerEjercicio) || !cal.aproximacion.primerEjercicio.every((p) => typeof p?.porcentaje === "number"))
      problemas.push("Programa: calentamiento.aproximacion.primerEjercicio necesita {porcentaje, reps}");
    const mov = cal.movilidad || {};
    for (const r of rutinas) for (const d of r.dias || [])
      if (d.calentamiento && !Array.isArray(mov[d.calentamiento]))
        problemas.push(`El día ${d.id} (${r.id}) usa el calentamiento "${d.calentamiento}", que no está en programa.json`);
  }
  return problemas;
}

const CONFIANZAS = ["alta", "media", "baja"];
const esObjeto = (o) => !!o && typeof o === "object" && !Array.isArray(o);

// Revisa fuerza.json (H10): familias, anclas y equivalencias contra la librería.
function revisarFuerza(fuerza, lista) {
  const problemas = [];
  const lib = new Map(lista.map((e) => [e.id, e]));
  const esPeso = (id) => (lib.get(id)?.tipoRegistro || "peso") === "peso";
  if (!esObjeto(fuerza?.familias) || !esObjeto(fuerza?.ejercicios)) return ["fuerza.json necesita familias{} y ejercicios{}"];
  for (const [fam, f] of Object.entries(fuerza.familias)) {
    if (!lib.has(f?.ancla)) problemas.push(`Fuerza: el ancla de ${fam} ("${f?.ancla ?? ""}") no está en la librería`);
    else if (!esPeso(f.ancla)) problemas.push(`Fuerza: el ancla de ${fam} (${f.ancla}) no es de tipo peso`);
  }
  for (const [id, d] of Object.entries(fuerza.ejercicios)) {
    if (!lib.has(id)) { problemas.push(`Fuerza: ${id} no está en la librería`); continue; }
    if (!esPeso(id)) problemas.push(`Fuerza: ${id} no es de tipo peso`);
    const fam = fuerza.familias[d?.familia];
    if (!fam) problemas.push(`Fuerza: ${id} usa la familia "${d?.familia ?? ""}", que no existe`);
    else if (d.ancla !== fam.ancla) problemas.push(`Fuerza: ${id} tiene ancla "${d.ancla}", pero la de ${d.familia} es "${fam.ancla}"`);
    if (d?.multiplicador !== 1 && d?.multiplicador !== 2) problemas.push(`Fuerza: ${id} necesita multiplicador 1 o 2`);
    if (!(typeof d?.relativa === "number" && d.relativa >= 0.2 && d.relativa <= 3)) problemas.push(`Fuerza: ${id} necesita relativa entre 0,2 y 3`);
    if (!CONFIANZAS.includes(d?.confianza)) problemas.push(`Fuerza: ${id} tiene confianza "${d?.confianza ?? ""}" (alta, media o baja)`);
  }
  for (const campo of ["margenSeguridad", "pesoConfianza"])
    for (const c of CONFIANZAS) {
      const v = fuerza[campo]?.[c];
      if (!(typeof v === "number" && v >= 0 && v <= 1)) problemas.push(`Fuerza: ${campo}.${c} debe ser un número entre 0 y 1`);
    }
  const cal = fuerza.calibracion;
  if (!(Number.isInteger(cal?.ventanaDias) && cal.ventanaDias > 0)) problemas.push("Fuerza: calibracion.ventanaDias debe ser un número entero de días");
  if (!(typeof cal?.pesoValorInicial === "number" && cal.pesoValorInicial > 0)) problemas.push("Fuerza: calibracion.pesoValorInicial debe ser mayor que 0");
  if (fuerza.puntos != null) problemas.push(...revisarPuntos(fuerza.puntos, fuerza.familias));
  return problemas;
}

// Revisa el bloque puntos de fuerza.json (H11): puntos de fuerza por grupo muscular.
function revisarPuntos(p, familias) {
  const problemas = [];
  if (!esObjeto(p)) return ["Fuerza: puntos debe ser un objeto"];
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  if (!(num(p.exponente) && p.exponente >= 0.3 && p.exponente <= 1)) problemas.push("Puntos: exponente debe estar entre 0,3 y 1");
  for (const s of ["hombre", "mujer"])
    if (!(num(p.pesoReferencia?.[s]) && p.pesoReferencia[s] >= 30 && p.pesoReferencia[s] <= 200)) problemas.push(`Puntos: pesoReferencia.${s} debe estar entre 30 y 200 kg`);
  if (!(Number.isInteger(p.ventanaDias) && p.ventanaDias > 0)) problemas.push("Puntos: ventanaDias debe ser un número entero de días mayor que 0");
  if (!Array.isArray(p.niveles) || !p.niveles.length) problemas.push("Puntos: niveles[] no puede estar vacío");
  else {
    p.niveles.forEach((n, i) => {
      if (!n?.id || !n.nombre) problemas.push(`Puntos: el nivel #${i + 1} necesita id y nombre`);
      if (!num(n?.desde)) problemas.push(`Puntos: el nivel ${n?.id ?? `#${i + 1}`} necesita "desde" (número)`);
      else if (i > 0 && num(p.niveles[i - 1]?.desde) && !(n.desde > p.niveles[i - 1].desde)) problemas.push(`Puntos: los niveles deben ir ordenados por "desde" (${n.id})`);
    });
  }
  if (!esObjeto(p.referencias)) problemas.push("Puntos: falta referencias{}");
  else {
    for (const fam of Object.keys(familias || {})) {
      const r = p.referencias[fam];
      if (!r) { problemas.push(`Puntos: falta la referencia de la familia ${fam}`); continue; }
      if (!(num(r.hombre) && r.hombre > 0) || !(num(r.mujer) && r.mujer > 0)) problemas.push(`Puntos: la referencia de ${fam} necesita hombre y mujer mayores que 0`);
      if (!CONFIANZAS.includes(r.confianza)) problemas.push(`Puntos: la referencia de ${fam} tiene confianza "${r.confianza ?? ""}" (alta, media o baja)`);
    }
    for (const fam of Object.keys(p.referencias)) if (!familias?.[fam]) problemas.push(`Puntos: hay una referencia para "${fam}", que no es una familia`);
  }
  return problemas;
}

// Revisa las horas de recuperación de cada grupo de musculos.json (H11; si falta, la app usa 48).
function revisarRecuperacion(musculos) {
  const problemas = [];
  for (const g of Array.isArray(musculos?.grupos) ? musculos.grupos : []) {
    if (g?.recuperacionHoras == null) continue;
    const h = g.recuperacionHoras;
    if (!(typeof h === "number" && h >= 12 && h <= 168)) problemas.push(`Músculos: recuperacionHoras de ${g.id} debe ser un número entre 12 y 168`);
  }
  return problemas;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Revisa las rutinas (H8.1): índice, ids, días, opciones y campos del bloque.
function revisarRutinas(indice, rutinas, idsEjercicios) {
  const problemas = [];
  const ids = new Set(rutinas.map((r) => r._archivo));
  if (!rutinas.length) problemas.push("rutinas/index.json no tiene rutinas[]");
  if (ids.size !== rutinas.length) problemas.push("rutinas/index.json repite una rutina");
  if (!indice?.recomendada || !ids.has(indice.recomendada))
    problemas.push(`rutinas/index.json: la recomendada "${indice?.recomendada ?? ""}" no está en la lista de rutinas`);
  const bloquesVistos = new Map(); // bloqueId → rutina
  for (const r of rutinas) {
    const n = r._archivo;
    if (r.id !== n) problemas.push(`rutinas/${n}.json tiene id "${r.id}" (debe ser "${n}")`);
    if (!r.nombre) problemas.push(`La rutina ${n} no tiene nombre`);
    if (r.disponibleDesde != null && !FECHA.test(String(r.disponibleDesde))) problemas.push(`La rutina ${n}: disponibleDesde debe ser AAAA-MM-DD`);
    if (r.semanas != null && !(Number.isInteger(r.semanas) && r.semanas > 0)) problemas.push(`La rutina ${n}: semanas debe ser un número entero`);
    if (r.reemplaza != null && !ids.has(r.reemplaza)) problemas.push(`La rutina ${n} reemplaza a "${r.reemplaza}", que no está en el índice`);
    if (!Array.isArray(r.dias) || !r.dias.length) problemas.push(`La rutina ${n} no tiene días`);
    const dias = new Set();
    for (const d of r.dias || []) {
      if (!d.id) problemas.push(`La rutina ${n} tiene un día sin id`);
      if (dias.has(d.id)) problemas.push(`La rutina ${n} repite el día ${d.id}`);
      dias.add(d.id);
      for (const b of d.bloques || []) {
        if (!b.id) { problemas.push(`El día ${d.id} (${n}) tiene un bloque sin id`); continue; }
        if (bloquesVistos.has(b.id)) problemas.push(`El bloque ${b.id} está en ${bloquesVistos.get(b.id)} y en ${n}`);
        bloquesVistos.set(b.id, n);
        for (const o of b.opciones || [])
          if (!idsEjercicios.has(o)) problemas.push(`El bloque ${b.id} (${n}) usa "${o}", que no está en la librería`);
      }
    }
    for (const x of r.semanaTipo || [])
      if (x != null && !dias.has(x)) problemas.push(`La rutina ${n}: semanaTipo usa el día "${x}", que no existe`);
  }
  return problemas;
}

// Revisa la semilla antes de subirla. Devuelve una lista de problemas (vacía = todo bien).
function revisarSemilla({ ejercicios, indice, rutinas, musculos, claves, programa, fuerza }) {
  const problemas = [];
  const lista = ejercicios.ejercicios || [];
  const ids = new Set();
  for (const e of lista) {
    if (!e.id || !/^[a-z0-9-]+$/.test(e.id)) problemas.push(`Ejercicio con id no válido: "${e.id}"`);
    if (ids.has(e.id)) problemas.push(`Ejercicio repetido: ${e.id}`);
    ids.add(e.id);
    problemas.push(...problemasMedia(e)); // H17: rutas relativas que empiezan con media/
  }
  if (ejercicios.total !== lista.length) problemas.push(`ejercicios.json dice total ${ejercicios.total} pero trae ${lista.length}`);
  problemas.push(...revisarRutinas(indice, rutinas, ids));
  if (!Array.isArray(musculos.musculos) || !Array.isArray(musculos.grupos)) problemas.push("musculos.json no tiene musculos[] y grupos[]");
  problemas.push(...revisarRecuperacion(musculos));
  problemas.push(...revisarRegiones(musculos));
  if (!Array.isArray(claves.secciones) || !claves.secciones.length) problemas.push("claves.json no tiene secciones[]");
  for (const [i, x] of (claves.secciones || []).entries()) {
    const nombre = x?.id || `#${i + 1}`;
    if (!x?.id || !x.titulo) problemas.push(`Claves: la sección ${nombre} necesita id y titulo`);
    if (!TIPOS_CLAVES.includes(x?.tipo)) problemas.push(`Claves: la sección ${nombre} tiene tipo "${x?.tipo}" (debe ser tabla, lista o pasos)`);
    else if (x.tipo === "tabla" && (!Array.isArray(x.columnas) || !Array.isArray(x.filas) || !x.filas.every(Array.isArray)))
      problemas.push(`Claves: la tabla ${nombre} necesita columnas[] y filas[[...]]`);
    else if (x.tipo !== "tabla" && (!Array.isArray(x.items) || !x.items.length)) problemas.push(`Claves: la sección ${nombre} necesita items[]`);
  }
  problemas.push(...revisarPrograma(programa, rutinas));
  problemas.push(...revisarFuerza(fuerza, lista));
  return problemas;
}

const textoClaves = (c) => `${(c.secciones || []).length} secciones · v${c.version}`;

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaCorta = (f) => { const [, m, d] = String(f).split("-").map(Number); return `${d} ${MESES[m - 1] || ""}`; };

// Rutina: días, bloques, versión, (H8) en cuántos días hay calentamiento y
// (H8.1) semanas y fecha desde la que está disponible.
function textoRutina(r) {
  const dias = r.dias || [];
  const bloques = dias.reduce((n, d) => n + (d.bloques || []).length, 0);
  const cal = dias.filter((d) => d.calentamiento).length;
  return `${dias.length} días · ${bloques} bloques · v${r.version}` +
    `${r.semanas ? ` · ${r.semanas} semanas` : ""}${r.disponibleDesde ? ` · desde ${fechaCorta(r.disponibleDesde)}` : ""}` +
    ` · calentamiento en ${cal}/${dias.length} días`;
}

// Programa (H8): fases, desde qué semana se repite el ciclo y versión.
const textoPrograma = (p) =>
  `${(p.fases || []).length} fases${p.ciclo?.desdeSemana ? ` · ciclo desde la semana ${p.ciclo.desdeSemana}` : ""} · v${p.version}`;

// Fuerza (H10): familias, ejercicios con equivalencia y versión.
const textoFuerza = (f) => `${Object.keys(f.familias || {}).length} familias · ${Object.keys(f.ejercicios || {}).length} ejercicios` +
  `${f.puntos ? ` · puntos (${Object.keys(f.puntos.referencias || {}).length} referencias)` : " · sin puntos"} · v${f.version}`;

// H11.1: regiones del cuerpo (vista simple del gráfico de araña) y forma de contar el volumen.
// Las dos son opcionales: sin ellas la app usa solo la vista detallada y los valores por defecto.
function revisarRegiones(musculos) {
  const problemas = [];
  const regiones = musculos?.regiones;
  if (regiones != null) {
    if (!Array.isArray(regiones)) problemas.push("Músculos: regiones debe ser una lista");
    else {
      const ids = new Set();
      for (const r of regiones) {
        if (!r || typeof r.id !== "string" || !r.id || typeof r.nombre !== "string" || !r.nombre) problemas.push("Músculos: cada región necesita id y nombre");
        else if (ids.has(r.id)) problemas.push(`Músculos: la región ${r.id} está repetida`);
        else ids.add(r.id);
      }
      for (const g of Array.isArray(musculos?.grupos) ? musculos.grupos : []) {
        if (g?.region != null && !ids.has(g.region)) problemas.push(`Músculos: la región ${g.region} del grupo ${g.id} no existe`);
      }
    }
  }
  const v = musculos?.volumen;
  if (v != null) {
    const num = (x, a, b) => typeof x === "number" && x >= a && x <= b;
    if (!num(v.indirectas, 0, 1)) problemas.push("Músculos: volumen.indirectas debe estar entre 0 y 1");
    if (!num(v.minimo, 0, 50)) problemas.push("Músculos: volumen.minimo debe estar entre 0 y 50");
    if (!Array.isArray(v.rango) || v.rango.length !== 2 || !num(v.rango[0], 0, 100) || !num(v.rango[1], 0, 100) || v.rango[0] >= v.rango[1] || v.minimo > v.rango[0]) {
      problemas.push("Músculos: volumen.rango debe ser [desde, hasta], con desde < hasta y mínimo ≤ desde");
    }
  }
  return problemas;
}

// Músculos: cuántos, cuántos grupos y (H11) cuántos traen horas de recuperación.
const textoMusculos = (m) => `${(m.musculos || []).length} músculos · ${(m.grupos || []).length} grupos` +
  ` · recuperación en ${(m.grupos || []).filter((g) => typeof g?.recuperacionHoras === "number").length}` +
  ` · ${Array.isArray(m.regiones) ? m.regiones.length : 0} regiones${m.volumen ? " · volumen" : ""}`;

function resumenSemilla({ ejercicios, indice, rutinas, musculos, claves, programa, fuerza }) {
  return {
    // H12.3: cantidad y huella del contenido (si cambia un ejercicio, la fila sale en amarillo).
    ejercicios: `${(ejercicios.ejercicios || []).length} · ${huellaEjercicios(ejercicios)}`,
    total: (ejercicios.ejercicios || []).length,
    rutinas: new Map(rutinas.map((r) => [r.id, { nombre: r.nombre || r.id, texto: textoRutina(r) }])),
    recomendada: indice.recomendada,
    musculos: textoMusculos(musculos),
    claves: textoClaves(claves),
    programa: textoPrograma(programa),
    fuerza: textoFuerza(fuerza)
  };
}

// ---------- Firestore ----------

async function leerEstadoFirestore() {
  const [cuenta, rutinas, recomendada, musculos, claves, programa, fuerza, semilla] = await Promise.all([
    getCountFromServer(collection(db, "ejercicios")),
    getDocsFromServer(collection(db, "rutinas")),
    getDocFromServer(doc(db, "config", "rutinas")),
    getDocFromServer(doc(db, "config", "musculos")),
    getDocFromServer(doc(db, "config", "claves")),
    getDocFromServer(doc(db, "config", "programa")),
    getDocFromServer(doc(db, "config", "fuerza")),
    getDocFromServer(doc(db, "config", "semilla"))
  ]);
  const lista = new Map();
  rutinas.forEach((d) => { const r = d.data(); lista.set(d.id, { nombre: r.nombre || d.id, texto: textoRutina(r) }); });
  const m = musculos.exists() ? musculos.data() : null;
  const c = claves.exists() ? claves.data() : null;
  const p = programa.exists() ? programa.data() : null;
  const s = semilla.exists() ? semilla.data() : null;
  return {
    ejercicios: `${cuenta.data().count} · ${s?.ejerciciosHuella || "sin huella"}`,
    rutinas: lista,
    recomendada: recomendada.exists() ? recomendada.data().recomendada || "—" : "—",
    musculos: m ? textoMusculos(m) : "—",
    claves: c ? textoClaves(c) : "—",
    programa: p ? textoPrograma(p) : "—",
    fuerza: fuerza.exists() ? textoFuerza(fuerza.data()) : "—",
    cargadoEn: s && s.cargadoEn ? s.cargadoEn.toDate().toLocaleString("es") : null,
    cargadoPor: s ? s.cargadoPor : null
  };
}

// Sube todo en una sola operación (todo o nada). Sobrescribe lo que haya
// con el mismo id; no borra ejercicios ni rutinas que ya no estén en la semilla.
async function cargarEnFirestore({ ejercicios, indice, rutinas, musculos, claves, programa, fuerza }, email) {
  const lote = writeBatch(db);
  for (const e of ejercicios.ejercicios) lote.set(doc(db, "ejercicios", e.id), e);
  // Rutinas (H8.1): todas las del índice y cuál es la recomendada.
  for (const r of rutinas) lote.set(doc(db, "rutinas", r.id), sinArchivo(r));
  lote.set(doc(db, "config", "rutinas"), { recomendada: indice.recomendada });
  lote.set(doc(db, "config", "musculos"), musculos);
  lote.set(doc(db, "config", "claves"), clavesParaFirestore(claves));
  // Programa (H8). No tiene listas dentro de listas (semanas va dentro de cada fase).
  lote.set(doc(db, "config", "programa"), programa);
  // Equivalencias de fuerza (H10). Sin listas dentro de listas: se sube tal cual.
  lote.set(doc(db, "config", "fuerza"), fuerza);
  lote.set(doc(db, "config", "semilla"), {
    ejerciciosVersion: ejercicios.version,
    ejerciciosTotal: ejercicios.ejercicios.length,
    ejerciciosHuella: huellaEjercicios(ejercicios),
    rutinas: Object.fromEntries(rutinas.map((r) => [r.id, r.version ?? null])),
    recomendada: indice.recomendada,
    clavesVersion: claves.version ?? null,
    programaVersion: programa.version ?? null,
    fuerzaVersion: fuerza.version ?? null,
    cargadoEn: serverTimestamp(),
    cargadoPor: email
  });
  await lote.commit();
}

function mensajeError(e) {
  const c = (e && e.code) || "";
  if (c === "permission-denied")
    return "Firestore no dio permiso. Revisa que pegaste firestore.rules en la consola (Firestore → Reglas → Publicar) y que entraste con la cuenta de administrador.";
  if (c === "unavailable" || !navigator.onLine)
    return "Sin conexión con Firestore. Revisa la señal y vuelve a intentarlo.";
  if (c === "failed-precondition" || c === "not-found")
    return "No se encontró la base de datos. Revisa que Firestore esté creado en la consola de Firebase.";
  console.error(e);
  return "Error: " + (e && e.message ? e.message : String(e));
}

// ---------- Vistas ----------

function vistaEntrar(error = "") {
  mostrar(`
    <section class="panel">
      <h2>Administración</h2>
      <p>Entra con la cuenta de administrador.</p>
      <div class="btns col"><button class="btn primary grande" id="entrar" type="button">Entrar con Google</button></div>
      <p class="error" id="error" role="alert">${esc(error)}</p>
    </section>`);
  const b = document.getElementById("entrar");
  b.onclick = async () => {
    b.disabled = true;
    const msg = await entrarConGoogle();
    if (msg !== null) { b.disabled = false; document.getElementById("error").textContent = msg; }
  };
}

function vistaNoAdmin(usuario) {
  mostrar(`
    <section class="panel">
      <h2>Solo administrador</h2>
      <p>Entraste como ${esc(usuario.email)}. Esta página es solo para la cuenta de administrador.</p>
      <div class="btns col">
        <a class="btn grande" href="./">Volver al inicio</a>
        <button class="btn quiet" id="salir" type="button">Cerrar sesión</button>
      </div>
    </section>`);
  document.getElementById("salir").onclick = () => cerrarSesion();
}

function fila(nombre, semilla, firestore) {
  const igual = String(semilla) === String(firestore);
  return `<tr><th scope="row">${esc(nombre)}</th><td>${esc(semilla)}</td><td class="${igual ? "ok" : "dif"}">${esc(firestore)}</td></tr>`;
}

async function vistaAdmin(usuario) {
  mostrar(`<p class="small cargando">Leyendo datos…</p>`);
  let semilla, problemas, resumen;
  try {
    semilla = await leerSemilla();
    problemas = revisarSemilla(semilla);
    resumen = resumenSemilla(semilla);
  } catch (e) {
    mostrar(`<section class="panel"><h2>Error en la semilla</h2><p class="error">${esc(e.message)}</p></section>`);
    return;
  }

  mostrar(`
    <section class="panel">
      <div class="eyebrow">Administración</div>
      <h2>Datos de la app</h2>
      <p class="small">Compara los archivos semilla (<code>v2/data/</code>) con lo que hay en Firestore.</p>
      <div class="tabla-wrap">
        <table>
          <thead><tr><th></th><th>Semilla</th><th>Firestore</th></tr></thead>
          <tbody id="tabla"><tr><td colspan="3" class="small">Consultando Firestore…</td></tr></tbody>
        </table>
      </div>
      <p class="small" id="ultima"></p>
    </section>
    <section class="panel">
      <h3>Cargar en Firestore</h3>
      <p class="small">Sube la librería, las rutinas (y cuál es la recomendada), los músculos, las claves, el programa y las equivalencias de fuerza en una sola operación (todo o nada). Sobrescribe lo que haya con el mismo nombre y no borra nada más. Se puede repetir sin duplicar.</p>
      ${problemas.length ? `<ul class="error">${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
      <div class="btns col">
        <button class="btn primary grande" id="cargar" type="button" ${problemas.length ? "disabled" : ""}>Cargar en Firestore</button>
      </div>
      <p class="small" id="estado" role="status"></p>
    </section>
    <div class="btns col">
      <a class="btn quiet" href="./">Volver al inicio</a>
      <button class="btn quiet" id="salir" type="button">Cerrar sesión (${esc(usuario.email)})</button>
    </div>`);

  document.getElementById("salir").onclick = () => cerrarSesion();

  const tabla = document.getElementById("tabla");
  const ultima = document.getElementById("ultima");
  async function refrescar() {
    try {
      const fs = await leerEstadoFirestore();
      // Una fila por rutina: las del índice y, después, las que solo están en Firestore.
      const ids = [...resumen.rutinas.keys(), ...[...fs.rutinas.keys()].filter((id) => !resumen.rutinas.has(id))];
      const filasRutinas = ids.map((id) => {
        const sem = resumen.rutinas.get(id), fir = fs.rutinas.get(id);
        const nombre = `Rutina: ${(sem || fir).nombre}${id === resumen.recomendada ? " · recomendada" : ""}`;
        return fila(nombre, sem ? sem.texto : "—", fir ? fir.texto : "—");
      }).join("");
      const nombreRec = (id) => resumen.rutinas.get(id)?.nombre || fs.rutinas.get(id)?.nombre || id;
      tabla.innerHTML =
        fila("Ejercicios", resumen.ejercicios, fs.ejercicios) +
        filasRutinas +
        fila("Recomendada", nombreRec(resumen.recomendada), fs.recomendada === "—" ? "—" : nombreRec(fs.recomendada)) +
        fila("Músculos", resumen.musculos, fs.musculos) +
        fila("Claves", resumen.claves, fs.claves) +
        fila("Programa", resumen.programa, fs.programa) +
        fila("Fuerza", resumen.fuerza, fs.fuerza);
      ultima.textContent = fs.cargadoEn ? `Última carga: ${fs.cargadoEn}${fs.cargadoPor ? ` · ${fs.cargadoPor}` : ""}` : "Todavía no se ha cargado nada.";
    } catch (e) {
      tabla.innerHTML = `<tr><td colspan="3" class="error">${esc(mensajeError(e))}</td></tr>`;
    }
  }
  refrescar();

  const boton = document.getElementById("cargar");
  const estado = document.getElementById("estado");
  boton.onclick = async () => {
    const nr = resumen.rutinas.size;
    if (!confirm(`¿Cargar ${resumen.total} ejercicios, ${nr === 1 ? "la rutina" : `las ${nr} rutinas`}, los músculos, las claves, el programa y las equivalencias de fuerza en Firestore?`)) return;
    boton.disabled = true;
    estado.className = "small";
    estado.textContent = "Guardando…";
    try {
      await cargarEnFirestore(semilla, usuario.email);
      estado.className = "small ok";
      estado.textContent = "Listo: datos cargados en Firestore.";
      await refrescar();
    } catch (e) {
      estado.className = "error";
      estado.textContent = mensajeError(e);
    } finally {
      boton.disabled = false;
    }
  };
}

// ---------- Arranque ----------

alCambiarSesion((usuario) => {
  if (!usuario) vistaEntrar();
  else if (usuario.email !== ADMIN_EMAIL) vistaNoAdmin(usuario);
  else vistaAdmin(usuario);
});
