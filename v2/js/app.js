// Arranque y navegación de la v2.
// Decide qué pantalla mostrar: aviso de navegador interno, entrar o inicio.
import { detectarNavegadorInterno } from "./navegador.js";
import { VERSION } from "./version.js";
import { ADMIN_EMAIL } from "./firebase-config.js";

const vista = document.getElementById("vista");
const pie = document.getElementById("version");
pie.textContent = VERSION;

// Evita que un nombre con símbolos rompa el HTML.
const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function mostrar(html) {
  vista.innerHTML = html;
  vista.removeAttribute("aria-busy");
}

// ---------- Estado de la conexión (chip en la cabecera) ----------
const chip = document.getElementById("conexion");
function pintarConexion() {
  const ok = navigator.onLine;
  chip.textContent = ok ? "En línea" : "Sin señal";
  chip.className = "chip " + (ok ? "ok" : "warn");
}
addEventListener("online", pintarConexion);
addEventListener("offline", pintarConexion);
pintarConexion();

// ---------- Aviso para navegadores internos ----------
function vistaNavegadorInterno({ app, so }) {
  const url = location.href.split("#")[0];
  // En Android, este enlace abre la misma dirección directamente en Chrome.
  const intent = "intent://" + url.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.android.chrome;end";
  const pasos = so === "ios"
    ? `Toca <b>···</b> o el ícono de compartir y elige <b>Abrir en Safari</b>.`
    : so === "android"
      ? `Toca <b>Abrir en Chrome</b>. Si no funciona, toca <b>⋮</b> y elige <b>Abrir en el navegador</b>.`
      : `Copia el enlace y ábrelo en Chrome o Safari.`;
  mostrar(`
    <section class="panel aviso">
      <div class="eyebrow">Navegador de ${esc(app)}</div>
      <h2>Ábrela en Chrome o Safari</h2>
      <p>Google no deja iniciar sesión dentro de ${esc(app)}. ${pasos}</p>
      <div class="btns col">
        ${so === "android" ? `<a class="btn primary grande" href="${esc(intent)}">Abrir en Chrome</a>` : ""}
        <button class="btn grande" id="copiar" type="button">Copiar enlace</button>
        <button class="btn quiet" id="seguir" type="button">Intentar aquí de todos modos</button>
      </div>
      <p class="small" id="copiado" role="status"></p>
    </section>`);
  document.getElementById("copiar").onclick = async () => {
    const msg = document.getElementById("copiado");
    try { await navigator.clipboard.writeText(url); msg.textContent = "Enlace copiado. Pégalo en Chrome o Safari."; }
    catch { msg.textContent = url; }
  };
  document.getElementById("seguir").onclick = () => arrancarFirebase();
}

// ---------- Pantalla de entrar ----------
function vistaEntrar(auth, error = "") {
  mostrar(`
    <section class="panel entrar">
      <h2>Entra con tu cuenta</h2>
      <p>Tus elecciones y registros se guardan en tu cuenta de Google y se ven en cualquier teléfono.</p>
      <button class="btn primary grande" id="entrar" type="button">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        Entrar con Google
      </button>
      <p class="error" id="error" role="alert">${esc(error)}</p>
    </section>`);
  const boton = document.getElementById("entrar");
  boton.onclick = async () => {
    boton.disabled = true;
    document.getElementById("error").textContent = "";
    const msg = await auth.entrarConGoogle();
    // Si salió bien, alCambiarSesion cambia la pantalla solo.
    if (msg !== null) {
      boton.disabled = false;
      document.getElementById("error").textContent = msg;
    }
  };
}

// ---------- Pantalla de inicio ----------
function iniciales(nombre) {
  return (nombre || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

function vistaInicio(auth, usuario) {
  const nombre = usuario.displayName || usuario.email || "Sin nombre";
  const primerNombre = nombre.split(/\s+/)[0];
  const foto = usuario.photoURL
    ? `<img class="avatar" src="${esc(usuario.photoURL)}" alt="" referrerpolicy="no-referrer" width="64" height="64">`
    : `<span class="avatar ini" aria-hidden="true">${esc(iniciales(nombre))}</span>`;
  mostrar(`
    <section class="panel perfil">
      ${foto}
      <div class="perfil-txt">
        <div class="eyebrow">Hola</div>
        <h2>${esc(primerNombre)}</h2>
        <p class="small">${esc(nombre)}${usuario.email && usuario.email !== nombre ? ` · ${esc(usuario.email)}` : ""}</p>
      </div>
    </section>
    <section class="panel">
      <h3>Tu rutina llega pronto</h3>
      <p class="small">Esta es la versión en construcción. Mientras tanto, sigue entrenando con la v1.2.</p>
      <div class="btns col">
        <a class="btn grande" href="../">Abrir la v1.2</a>
        <button class="btn quiet" id="salir" type="button">Cerrar sesión</button>
      </div>
    </section>
    ${usuario.email === ADMIN_EMAIL ? `<a class="btn quiet" href="admin.html">Administración</a>` : ""}`);
  // Si la foto falla (por ejemplo, sin señal), se muestran las iniciales.
  const img = vista.querySelector("img.avatar");
  if (img) img.onerror = () => img.replaceWith(Object.assign(document.createElement("span"), {
    className: "avatar ini", textContent: iniciales(nombre)
  }));
  document.getElementById("salir").onclick = () => auth.cerrarSesion();
}

// ---------- Error al cargar Firebase ----------
function vistaErrorCarga() {
  mostrar(`
    <section class="panel">
      <h2>No se pudo cargar</h2>
      <p>La primera vez necesitas conexión para descargar la app. Revisa la señal y vuelve a intentarlo.</p>
      <div class="btns col"><button class="btn primary grande" type="button" onclick="location.reload()">Reintentar</button></div>
    </section>`);
}

// ---------- Arranque ----------
async function arrancarFirebase() {
  let auth;
  try {
    // Se importa aquí (y no arriba) para poder mostrar un aviso si falla.
    auth = await import("./auth.js");
  } catch (e) {
    console.error(e);
    vistaErrorCarga();
    return;
  }
  auth.alCambiarSesion((usuario) => (usuario ? vistaInicio(auth, usuario) : vistaEntrar(auth)));
}

const interno = detectarNavegadorInterno();
if (interno) vistaNavegadorInterno(interno);
else arrancarFirebase();
