// Plataforma: TODO lo que cambia entre la web y la app nativa (Capacitor,
// plan sección 10) pasa por aquí: login, compartir, instalar (service worker
// y aviso de versión nueva), descargar archivos (H15), vibrar, si se puede
// mostrar el video 3D de los ejercicios (H17) y, más adelante, notificaciones.
// El resto del código no pregunta en qué plataforma está: llama a estas
// funciones. Este módulo no importa Firebase de forma fija (así app.js puede
// mostrar el aviso de "No se pudo cargar" sin señal).
import { vigilarVersion } from "./actualizar.js";
import { detectarNavegadorInterno } from "./navegador.js";

/**
 * ¿Corre dentro de la app nativa? Hoy siempre es false en la web. Cuando se
 * empaquete con Capacitor, `window.Capacitor.isNativePlatform()` dará true y
 * cada función de abajo usará su plugin.
 */
export const ES_NATIVA = !!globalThis.Capacitor?.isNativePlatform?.();

const SDK_AUTH = "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js"; // misma versión FIJA que firebase.js

// ---------- Instalar: service worker y aviso de versión nueva ----------

/**
 * Solo en la web: service worker (abre la app sin señal) y aviso de versión
 * nueva. En la app nativa las actualizaciones llegan por la tienda.
 */
export function iniciarWeb() {
  if (ES_NATIVA) return; // App nativa: no hay service worker ni aviso de versión.
  escucharInstalacion();
  vigilarVersion();
  if (!("serviceWorker" in navigator)) return;
  addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then((reg) => {
      // Se le pasan los archivos ya cargados para que los guarde.
      const urls = [location.href.split("#")[0], ...performance.getEntriesByType("resource").map((e) => e.name)];
      reg.active?.postMessage({ tipo: "guardar", urls });
    }).catch((e) => console.warn("Service worker:", e));
  });
}

// ---------- Instalar la app en el teléfono (PWA, H12) ----------
// Solo en la web. En la app nativa (Capacitor) la app ya está instalada desde
// la tienda: estadoInstalacion() devuelve "nativa" y las vistas no muestran
// nada de esto (ni la sección "App" de Ajustes ni la tarjeta "Instala Gymbrosio").

let avisoInstalar = null;          // evento beforeinstallprompt guardado (Chrome/Android/Edge)
let instaladaAhora = false;        // appinstalled llegó en esta visita
const suscritos = new Set();
const avisarCambio = () => suscritos.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });

function escucharInstalacion() {
  addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault(); // sin la barra automática: se ofrece desde la app (Ajustes y tarjeta)
    avisoInstalar = ev;
    avisarCambio();
  });
  addEventListener("appinstalled", () => {
    avisoInstalar = null;
    instaladaAhora = true;
    avisarCambio();
  });
  // Al abrir o cerrar el modo instalado (p. ej. Chrome pasa la pestaña a la app).
  try { matchMedia("(display-mode: standalone)").addEventListener("change", avisarCambio); } catch { /* navegador viejo */ }
}

/**
 * En qué tipo de navegador corre la web: "android", "ios", "escritorio" o
 * "interno" (WhatsApp, Instagram, Facebook…: ahí no se puede instalar).
 */
export function plataforma(ua = navigator.userAgent || "") {
  if (detectarNavegadorInterno(ua)) return "interno";
  // iPadOS se presenta como Mac: se reconoce por la pantalla táctil.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "escritorio";
}

/** ¿Está abierta como app instalada (pantalla completa, sin barra del navegador)? */
export function estaInstalada() {
  if (ES_NATIVA || instaladaAhora) return true;
  const modo = (m) => { try { return matchMedia(`(display-mode: ${m})`).matches; } catch { return false; } };
  return modo("standalone") || modo("fullscreen") || navigator.standalone === true; // navigator.standalone: iPhone
}

/** ¿Se puede abrir ya el aviso de instalar del navegador? */
export function puedeInstalar() {
  return !!avisoInstalar && !estaInstalada();
}

/**
 * Abre el aviso de instalar del navegador. Tiene que llamarse dentro de un toque.
 * @returns {Promise<"aceptada"|"rechazada"|"no-disponible">}
 */
export async function instalar() {
  const ev = avisoInstalar;
  if (!ev || estaInstalada()) return "no-disponible";
  avisoInstalar = null; // el aviso se puede usar una sola vez
  try {
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    if (outcome !== "accepted") return "rechazada";
    instaladaAhora = true; // no esperar a "appinstalled" para dejar de ofrecerla
    return "aceptada";
  } catch {
    return "no-disponible";
  } finally {
    avisarCambio();
  }
}

/**
 * Estado para las vistas (así no preguntan en qué plataforma están):
 * - "nativa": app de la tienda (Capacitor). No se muestra nada de instalar.
 * - "instalada": abierta como app instalada.
 * - "lista": el navegador ofrece instalar → botón "Instalar".
 * - "ios": iPhone o iPad (no hay aviso automático) → instrucciones de Compartir.
 * - "interno": navegador de WhatsApp, Instagram… → abrir en Chrome o Safari.
 * - "sin-aviso": el navegador no ofreció instalar (todavía o nunca) → instrucciones del menú.
 */
export function estadoInstalacion() {
  if (ES_NATIVA) return "nativa";
  if (estaInstalada()) return "instalada";
  const p = plataforma();
  if (p === "interno") return "interno";
  if (avisoInstalar) return "lista";
  if (p === "ios") return "ios";
  return "sin-aviso";
}

/** Llama a `fn()` cuando cambia algo de la instalación. Devuelve la función para dejar de escuchar. */
export function alCambiarInstalacion(fn) {
  suscritos.add(fn);
  return () => suscritos.delete(fn);
}

// ---------- Login ----------

/**
 * Abre el login de Google. En la web, la ventana de Google (signInWithPopup).
 * App nativa: plugin @capacitor-firebase/authentication (login nativo) y
 * después signInWithCredential con el mismo Firebase.
 *
 * iPhone con la app instalada (pantalla completa): si la ventana de Google no
 * vuelve a la app, el plan B va AQUÍ, sin tocar el resto: (1) con
 * estadoInstalacion() === "instalada" y plataforma() === "ios", pedir "Entra
 * una vez desde Safari" (la sesión queda guardada en el teléfono), o
 * (2) signInWithRedirect con el authDomain servido desde el mismo dominio de
 * la web (hoy es firebaseapp.com y Safari bloquearía la vuelta).
 */
export async function entrarConGoogle(auth, proveedor) {
  const { signInWithPopup } = await import(SDK_AUTH);
  return signInWithPopup(auth, proveedor);
}

// ---------- Compartir y copiar ----------

/** Copia un texto. Devuelve true si se pudo. App nativa: plugin Clipboard. */
export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** Abre una dirección externa con un enlace dentro del mismo toque (sin ventanas emergentes). */
function abrirEnlace(url) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Comparte un texto (p. ej. el resumen de la sesión). Orden: el menú de
 * compartir del teléfono; si no existe, WhatsApp (wa.me); si falla, copiar.
 * App nativa: plugin Share.
 * @returns {Promise<"compartido"|"cancelado"|"whatsapp"|"copiado"|"manual">}
 *   "manual" = no se pudo de ninguna forma: la vista muestra el texto para copiarlo a mano.
 */
export async function compartirTexto(texto) {
  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
      return "compartido";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado"; // la persona cerró el menú
    }
  }
  try {
    abrirEnlace("https://wa.me/?text=" + encodeURIComponent(texto));
    return "whatsapp";
  } catch { /* sigue con copiar */ }
  return (await copiarTexto(texto)) ? "copiado" : "manual";
}

/**
 * Comparte un link (invitación al grupo). Orden: el menú de compartir; si no
 * existe, copiar. App nativa: plugin Share.
 * @returns {Promise<"compartido"|"cancelado"|"copiado"|"manual">}
 */
export async function compartirLink({ titulo, texto, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url });
      return "compartido";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado";
    }
  }
  return (await copiarTexto(url)) ? "copiado" : "manual";
}

// ---------- Descargar un archivo (H15, F-46) ----------

/**
 * ¿La descarga con un enlace funciona bien aquí? No en navegadores internos
 * (WhatsApp, Instagram…), ni en el iPhone con la app instalada (abre una vista
 * del archivo sin forma de volver), ni si el navegador no conoce `download`.
 */
function descargaFiable() {
  if (!("download" in HTMLAnchorElement.prototype)) return false;
  const p = plataforma();
  if (p === "interno") return false;
  if (p === "ios" && estaInstalada()) return false;
  return true;
}

/** Abre el menú de compartir con el archivo. null = no se puede compartir archivos aquí. */
async function compartirArchivo(nombre, blob, tipo) {
  let archivo;
  try { archivo = new File([blob], nombre, { type: tipo }); } catch { return null; }
  if (!navigator.share || !navigator.canShare?.({ files: [archivo] })) return null;
  try {
    await navigator.share({ files: [archivo], title: nombre });
    return "compartido";
  } catch (e) {
    return e?.name === "AbortError" ? "cancelado" : null;
  }
}

/**
 * Guarda un archivo de texto en el teléfono (p. ej. el CSV de "Descargar mis datos").
 * Tiene que llamarse dentro de un toque. Orden en la web: descarga con un enlace
 * (Blob + `download`); si aquí no es fiable, el menú de compartir con el archivo;
 * si tampoco, "no-disponible" (la vista muestra un aviso dentro de la app).
 * App nativa (Capacitor): AQUÍ va el cambio, sin tocar el resto. Plugin
 * @capacitor/filesystem (Filesystem.writeFile en Directory.Cache, encoding utf8)
 * y después @capacitor/share (Share.share({ files: [uri] })) para guardarlo en
 * Archivos, Drive o mandarlo. No se instala nada hasta que un hito lo pida.
 * @param {{nombre: string, texto: string, tipo?: string}} op
 * @returns {Promise<"descargado"|"compartido"|"cancelado"|"no-disponible">}
 */
export async function descargarArchivo({ nombre, texto, tipo = "text/plain;charset=utf-8" }) {
  let blob;
  try { blob = new Blob([texto], { type: tipo }); } catch { return "no-disponible"; }
  if (descargaFiable()) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000); // tiempo para que empiece la descarga
      return "descargado";
    } catch { /* sigue con compartir */ }
  }
  return (await compartirArchivo(nombre, blob, tipo)) || "no-disponible";
}

// ---------- Vibrar ----------

/** Vibra si el teléfono lo permite. App nativa: plugin Haptics. */
export function vibrar(patron = [250, 120, 250]) {
  try { navigator.vibrate?.(patron); } catch { /* sin vibración */ }
}

// ---------- Video 3D de los ejercicios (H17, C-14) ----------

/** Safari de escritorio (WebKit sin Chrome, Edge, Opera ni Firefox). */
export function esSafari(ua = navigator.userAgent || "") {
  return /Safari\//.test(ua) && /Version\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR\/|Android/i.test(ua);
}

let ver3d = null;
/**
 * ¿Se puede mostrar el video 3D? Los videos son WebM VP9 con transparencia.
 * Safari (Mac y todo lo de iPhone/iPad, que usa WebKit) dice que reproduce
 * VP9, pero sin transparencia: ahí no se ofrece "Ver en 3D" y queda la 2D.
 * App nativa: en Android (WebView de Chrome) sirve igual; en iOS habrá que
 * cambiar aquí cuando exista una versión HEVC con transparencia.
 */
export function puedeVer3D() {
  if (ver3d !== null) return ver3d;
  try {
    const v = document.createElement("video");
    const vp9 = !!v.canPlayType?.('video/webm; codecs="vp9"');
    const ua = navigator.userAgent || "";
    // iOS también dentro de WhatsApp/Instagram (plataforma() dice "interno").
    const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    ver3d = vp9 && !ios && !esSafari(ua);
  } catch { ver3d = false; }
  return ver3d;
}
