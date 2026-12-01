// Plataforma: TODO lo que cambia entre la web y la app nativa (Capacitor,
// plan sección 10) pasa por aquí: login, compartir, instalar (service worker
// y aviso de versión nueva), vibrar y, más adelante, notificaciones.
// El resto del código no pregunta en qué plataforma está: llama a estas
// funciones. Este módulo no importa Firebase de forma fija (así app.js puede
// mostrar el aviso de "No se pudo cargar" sin señal).
import { vigilarVersion } from "./actualizar.js";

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

// ---------- Login ----------

/**
 * Abre el login de Google. En la web, la ventana de Google (signInWithPopup).
 * App nativa: plugin @capacitor-firebase/authentication (login nativo) y
 * después signInWithCredential con el mismo Firebase.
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

// ---------- Vibrar ----------

/** Vibra si el teléfono lo permite. App nativa: plugin Haptics. */
export function vibrar(patron = [250, 120, 250]) {
  try { navigator.vibrate?.(patron); } catch { /* sin vibración */ }
}
