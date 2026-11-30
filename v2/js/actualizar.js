// Aviso de versión nueva.
//
// Cómo funciona (sin service worker y sin borrar nada):
// 1. Al abrir la app y cada vez que se vuelve a ella, se descarga version.js
//    saltándose la caché ("no-store") y se compara con la versión cargada.
// 2. Si la publicada es más nueva, se muestra "Hay una versión nueva · Actualizar".
// 3. Al tocar "Actualizar", se vuelven a descargar de la red la página y los
//    archivos de la app que ya están cargados ("reload" reemplaza la copia
//    vieja de la caché del navegador) y se recarga la página.
// No se tocan los datos del sitio, ni la caché de Firestore, ni localStorage
// (las claves rutina-* de la v1.2 siguen intactas).
import { VERSION } from "./version.js";
import { avisoFijo } from "./aviso.js";

const URL_VERSION = new URL("./version.js", import.meta.url);
const CARPETA = new URL("../", import.meta.url).href; // .../v2/
const CADA_MS = 30_000;

let ultima = 0;
let avisado = false;

/** "v2.0.0-alfa.5" → [2, 0, 0, 0, 5]. alfa < beta < rc < final. */
export function claveVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([a-z]+)\.?(\d+)?)?/i.exec(String(v || "").trim());
  if (!m) return null;
  const etapa = m[4] ? ({ alfa: 0, alpha: 0, beta: 1, rc: 2 }[m[4].toLowerCase()] ?? 0) : 3;
  return [+m[1], +m[2], +m[3], etapa, m[5] ? +m[5] : 0];
}

/** true si `a` es más nueva que `b`. */
export function esMasNueva(a, b) {
  const ka = claveVersion(a), kb = claveVersion(b);
  if (!ka || !kb) return false;
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] > kb[i];
  return false;
}

async function versionPublicada() {
  const r = await fetch(URL_VERSION, { cache: "no-store" });
  if (!r.ok) return null;
  return /VERSION\s*=\s*["']([^"']+)["']/.exec(await r.text())?.[1] || null;
}

async function comprobar() {
  if (avisado || !navigator.onLine || Date.now() - ultima < CADA_MS) return;
  ultima = Date.now();
  try {
    const publicada = await versionPublicada();
    if (publicada && esMasNueva(publicada, VERSION)) {
      avisado = true;
      avisoFijo("Hay una versión nueva", { accion: "Actualizar", alTocar: actualizar });
    }
  } catch { /* sin señal o error de red: se intenta la próxima vez */ }
}

/** Renueva en la caché del navegador los archivos de la app y recarga. */
async function actualizar(boton) {
  if (boton) { boton.disabled = true; boton.textContent = "Actualizando…"; }
  const urls = new Set([location.href.split("#")[0]]);
  for (const e of performance.getEntriesByType("resource")) {
    const u = e.name.split("#")[0];
    if (u.startsWith(CARPETA)) urls.add(u);
  }
  try {
    await Promise.all([...urls].map((u) => fetch(u, { cache: "reload" }).catch(() => null)));
  } finally {
    location.reload();
  }
}

/** Empieza a vigilar: ahora, al volver a la app y al recuperar la señal. */
export function vigilarVersion() {
  comprobar();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") comprobar();
  });
  addEventListener("online", comprobar);
}
