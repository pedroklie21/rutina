// Service worker mínimo de Gymbrosio v2: permite abrir la app sin señal.
//
// - "Red primero": si hay señal, siempre se usa la versión de la red (y se
//   guarda una copia). Si no hay señal (o tarda más de 4 s), se usa la copia.
// - Solo guarda los archivos de la app (esta carpeta v2/), el SDK de Firebase
//   de gstatic y las fuentes de Google. Nunca toca las peticiones a Firestore
//   ni al login: de los datos sin señal se encarga la caché de Firestore.
// - No borra datos del sitio ni localStorage (las claves rutina-* de la v1.2
//   quedan intactas). Solo limpia versiones viejas de SU propia caché.
// - No hay lista fija de archivos de la app: la app le manda las direcciones
//   que ya cargó (mensaje "guardar"). Solo el manifest y los íconos (H12) se
//   guardan al instalar el service worker, porque el navegador los pide por
//   su cuenta y la app no los ve cargar.
// - Al cambiar de versión de caché, lo guardado se copia a la nueva antes de
//   borrar la vieja: la app sigue abriendo sin señal justo después de actualizar.
// - H17: las animaciones (carpeta media/) van "caché primero": se guardan la
//   primera vez que se ven (nada se precarga) y después salen de la copia al
//   instante, también sin señal; con señal, la copia se renueva por detrás.
//   El video se pide por partes (Range): se baja entero una vez, se guarda y
//   se responde con la parte pedida.
const CACHE = "gymbrosio-app-4";
const ESPERA_MS = 4000;
const AQUI = new URL("./", self.location).href;
const HOSTS = ["https://www.gstatic.com/firebasejs/", "https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

// App instalable (H12): manifest e íconos, relativos a esta carpeta.
const PRECARGA = [
  "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png",
  "icons/maskable-192.png", "icons/maskable-512.png",
  "icons/apple-touch-icon.png", "icons/favicon-32.png", "icons/favicon.svg"
].map((p) => new URL(p, AQUI).href);

const MEDIA = AQUI + "media/";
const seGuarda = (url) => url.startsWith(AQUI) || HOSTS.some((h) => url.startsWith(h));

self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Uno por uno: si alguno falla (sin señal), el service worker se instala igual.
    await Promise.all(PRECARGA.map(async (u) => {
      try {
        const r = await fetch(u, { cache: "no-cache" });
        if (r.ok) await c.put(u, r);
      } catch { /* se guardará cuando el navegador lo pida con señal */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil((async () => {
    const nueva = await caches.open(CACHE);
    for (const k of await caches.keys()) {
      if (!k.startsWith("gymbrosio-app-") || k === CACHE) continue;
      // Copia lo que falte en la nueva (con señal, "red primero" lo renueva) y borra la vieja.
      try {
        const vieja = await caches.open(k);
        for (const req of await vieja.keys()) {
          if (await nueva.match(req)) continue;
          const r = await vieja.match(req);
          if (r) await nueva.put(req, r);
        }
      } catch { /* si falla la copia, se borra igual */ }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// La app avisa qué archivos ya cargó, para tenerlos guardados desde el principio.
self.addEventListener("message", (ev) => {
  if (ev.data?.tipo !== "guardar" || !Array.isArray(ev.data.urls)) return;
  ev.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ev.data.urls.filter(seGuarda).map(async (u) => {
      if (await c.match(u)) return;
      try {
        const r = await fetch(u, { mode: u.startsWith(self.location.origin) ? "same-origin" : "cors", credentials: "omit" });
        if (r.ok) await c.put(u, r);
      } catch { /* sin señal: se guardará la próxima vez */ }
    }));
  })());
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET" || !seGuarda(req.url)) return;
  if (req.url.startsWith(MEDIA)) return ev.respondWith(media(req, ev));
  const red = fetch(req);
  // Copia de lo que llega de la red (solo respuestas correctas; las de otro
  // dominio deben venir con CORS). El clon se hace antes de que la página lea.
  ev.waitUntil(red.then(async (r) => {
    if (!r.ok || (r.type !== "basic" && r.type !== "cors")) return;
    const copia = r.clone();
    await (await caches.open(CACHE)).put(req, copia);
  }).catch(() => {}));
  ev.respondWith(redPrimero(req, red));
});

async function redPrimero(req, red) {
  const navegacion = req.mode === "navigate";
  const copia = async () => {
    const c = await caches.open(CACHE);
    const r = await c.match(req, { ignoreSearch: navegacion });
    if (r || !navegacion) return r;
    // Página sin copia exacta (p. ej. con ?algo): se usa la de la app.
    return (await c.match(AQUI, { ignoreSearch: true })) || (await c.match(AQUI + "index.html", { ignoreSearch: true }));
  };
  try {
    // Si la red tarda mucho y hay copia, se usa la copia (la red sigue y actualiza la copia).
    const r = await Promise.race([red, new Promise((ok) => setTimeout(ok, ESPERA_MS, null))]);
    if (r) return r;
    return (await copia()) || (await red);
  } catch (e) {
    const r = await copia();
    if (r) return r;
    throw e;
  }
}

// ---------- Animaciones (media/), H17 ----------
const enCurso = new Map(); // url → Promise<boolean> (una sola descarga a la vez)

/**
 * Baja el archivo ENTERO (sin Range) y lo guarda. true si quedó guardado.
 * La caché HTTP del navegador evita bajarlo de nuevo si no cambió.
 */
function bajarMedia(url) {
  if (!enCurso.has(url)) {
    enCurso.set(url, (async () => {
      const r = await fetch(url, { credentials: "same-origin" });
      if (r.status !== 200) return false;
      await (await caches.open(CACHE)).put(url, r);
      return true;
    })().finally(() => enCurso.delete(url)));
  }
  return enCurso.get(url);
}

/** Respuesta 206 con la parte pedida ("bytes=a-b") de una respuesta entera. */
async function parte(r, rango) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(rango || "");
  if (!m) return r;
  const datos = await r.arrayBuffer();
  const total = datos.byteLength;
  let ini = m[1] === "" ? Math.max(0, total - Number(m[2] || 0)) : Number(m[1]);
  let fin = m[1] !== "" && m[2] !== "" ? Math.min(Number(m[2]), total - 1) : total - 1;
  if (ini >= total || ini > fin) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  return new Response(datos.slice(ini, fin + 1), {
    status: 206, statusText: "Partial Content",
    headers: {
      "Content-Type": r.headers.get("Content-Type") || "application/octet-stream",
      "Content-Range": `bytes ${ini}-${fin}/${total}`,
      "Content-Length": String(fin - ini + 1),
      "Accept-Ranges": "bytes"
    }
  });
}

async function media(req, ev) {
  const url = req.url.split("#")[0];
  const rango = req.headers.get("range");
  const c = await caches.open(CACHE);
  const guardada = await c.match(url, { ignoreSearch: true });
  if (guardada) {
    // Con señal, se renueva por detrás (sin bloquear la respuesta).
    ev.waitUntil(bajarMedia(url).catch(() => {}));
    return rango ? parte(guardada, rango) : guardada;
  }
  try {
    const r = (await bajarMedia(url)) && (await c.match(url));
    if (r) return rango ? parte(r, rango) : r;
  } catch { /* sin señal y sin copia: se intenta la red tal cual */ }
  return fetch(req);
}
