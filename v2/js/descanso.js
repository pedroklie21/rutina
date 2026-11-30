// Temporizador de descanso (H8, F-03) y "pantalla encendida" (Screen Wake Lock).
//
// - Barra fija abajo: cuenta regresiva, ejercicio, rango del bloque, "+30 s" y "Saltar".
// - Se basa en la HORA REAL (Date.now()): si la pantalla se apaga o se cambia
//   de app, al volver muestra el tiempo correcto (o "Descanso terminado").
// - Se guarda en el teléfono (localStorage, clave gymbrosio-descanso): si el
//   navegador recarga la pestaña, el descanso sigue donde iba.
// - Un temporizador a la vez: uno nuevo reemplaza al anterior.
import { esc, almacen } from "./util.js";

const CLAVE = "gymbrosio-descanso";
const MS_AVISO_FIN = 15000; // la barra de "terminado" se va sola
const SUMA = 30;            // "+30 s"

let estado = null;  // { fin, ejercicio, rango, terminado, avisado }
let barra = null, tick = null, quitarFin = null;
let iniciado = false;

const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function asegurarBarra() {
  if (barra) return;
  barra = document.createElement("div");
  barra.className = "descanso";
  barra.setAttribute("role", "timer");
  barra.setAttribute("aria-label", "Descanso");
  barra.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-d]");
    if (!b) return;
    if (b.dataset.d === "mas") sumar(SUMA);
    else parar();
  });
  document.body.appendChild(barra);
}

function guardar() { almacen.guardar(CLAVE, estado && !estado.terminado ? { fin: estado.fin, ejercicio: estado.ejercicio, rango: estado.rango } : null); }

function pintar() {
  if (!estado) return;
  asegurarBarra();
  const resta = estado.fin - Date.now();
  if (resta <= 0 && !estado.terminado) return terminar();
  document.body.classList.add("con-descanso");
  if (estado.terminado) {
    barra.className = "descanso fin";
    barra.innerHTML = `<span class="d-txt"><b class="d-t">Descanso terminado</b><span class="d-ej">${esc(estado.ejercicio)}</span></span>
      <span class="d-btns"><button type="button" class="d-btn" data-d="cerrar">Cerrar</button></span>`;
    return;
  }
  const t = barra.querySelector(".d-t");
  if (t && barra.dataset.ej === estado.ejercicio + "|" + estado.fin) { t.textContent = fmt(resta); return; }
  barra.className = "descanso";
  barra.dataset.ej = estado.ejercicio + "|" + estado.fin;
  barra.innerHTML = `<span class="d-txt"><b class="d-t" aria-live="off">${fmt(resta)}</b>
      <span class="d-ej">${esc(estado.ejercicio)}${estado.rango ? ` · ${esc(estado.rango)}` : ""}</span></span>
    <span class="d-btns">
      <button type="button" class="d-btn" data-d="mas" aria-label="Sumar 30 segundos">+30 s</button>
      <button type="button" class="d-btn" data-d="saltar">Saltar</button>
    </span>`;
}

function terminar() {
  estado.terminado = true;
  clearInterval(tick);
  tick = null;
  guardar();
  // Solo vibra si la app está a la vista (con la pantalla apagada el navegador no deja).
  if (document.visibilityState === "visible") {
    estado.avisado = true;
    try { navigator.vibrate?.([250, 120, 250]); } catch { /* sin vibración */ }
  }
  pintar();
  barra?.setAttribute("aria-live", "assertive"); // el lector de pantalla anuncia el final
  clearTimeout(quitarFin);
  if (estado.avisado) quitarFin = setTimeout(parar, MS_AVISO_FIN);
}

function arrancarTick() {
  clearInterval(tick);
  tick = setInterval(pintar, 250);
}

function alVolver() {
  if (!estado || document.visibilityState !== "visible") return;
  if (estado.terminado && !estado.avisado) {
    // Terminó con la app en segundo plano: se avisa al volver.
    estado.avisado = true;
    try { navigator.vibrate?.([250, 120, 250]); } catch { /* sin vibración */ }
    clearTimeout(quitarFin);
    quitarFin = setTimeout(parar, MS_AVISO_FIN);
  }
  pintar();
}

/** Prepara los eventos y retoma un descanso guardado (si sigue vigente). */
export function iniciarDescansos() {
  if (iniciado) return;
  iniciado = true;
  document.addEventListener("visibilitychange", alVolver);
  addEventListener("pageshow", alVolver);
  const g = almacen.leer(CLAVE);
  if (g && Number.isFinite(g.fin) && g.fin > Date.now()) {
    estado = { fin: g.fin, ejercicio: String(g.ejercicio || ""), rango: String(g.rango || ""), terminado: false, avisado: false };
    arrancarTick();
    pintar();
  } else if (g) almacen.guardar(CLAVE, null);
}

/**
 * Empieza un descanso (reemplaza al que hubiera).
 * @param {{segundos: number, ejercicio: string, rango?: string}} op
 */
export function iniciar({ segundos, ejercicio, rango = "" }) {
  if (!(segundos > 0)) return;
  clearTimeout(quitarFin);
  estado = { fin: Date.now() + segundos * 1000, ejercicio: ejercicio || "", rango, terminado: false, avisado: false };
  if (barra) barra.removeAttribute("aria-live");
  guardar();
  arrancarTick();
  pintar();
}

/** Suma segundos al descanso en curso. */
export function sumar(seg) {
  if (!estado || estado.terminado) return;
  estado.fin += seg * 1000;
  guardar();
  pintar();
}

/** Quita el descanso (Saltar o Cerrar). */
export function parar() {
  clearInterval(tick);
  clearTimeout(quitarFin);
  tick = null;
  estado = null;
  almacen.guardar(CLAVE, null);
  document.body.classList.remove("con-descanso");
  barra?.remove();
  barra = null;
}

/** Hay un descanso en curso (para las pruebas y la vista). */
export const enCurso = () => !!estado && !estado.terminado;

// ---------- Pantalla encendida (Screen Wake Lock) ----------
let bloqueo = null, quererBloqueo = false;

export const hayWakeLock = () => typeof navigator !== "undefined" && !!navigator.wakeLock?.request;

async function pedirBloqueo() {
  if (!quererBloqueo || bloqueo || document.visibilityState !== "visible" || !hayWakeLock()) return;
  try {
    bloqueo = await navigator.wakeLock.request("screen");
    bloqueo.addEventListener("release", () => { bloqueo = null; });
    if (!quererBloqueo) soltarBloqueo();
  } catch { bloqueo = null; /* el navegador no lo dio (batería baja, etc.) */ }
}

function soltarBloqueo() {
  const b = bloqueo;
  bloqueo = null;
  b?.release?.().catch?.(() => {});
}

/**
 * Mantener la pantalla encendida (si = true) o no. Se vuelve a pedir al
 * volver a la app (el navegador lo suelta al ocultarla).
 */
export function pantallaEncendida(si) {
  quererBloqueo = !!si;
  if (quererBloqueo) pedirBloqueo(); else soltarBloqueo();
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => pedirBloqueo());
