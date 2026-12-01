// Login con Google (Firebase Authentication).
import {
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { auth } from "./firebase.js";
import { entrarConGoogle as abrirLogin } from "./plataforma.js";

const proveedor = new GoogleAuthProvider();
// Siempre deja elegir la cuenta (útil si el teléfono tiene varias).
proveedor.setCustomParameters({ prompt: "select_account" });

/** Llama a `fn(usuario)` cada vez que cambia la sesión (null = sin sesión). */
export function alCambiarSesion(fn) {
  return onAuthStateChanged(auth, fn);
}

/** Abre la ventana de Google. Devuelve null si salió bien o un mensaje de error. */
export async function entrarConGoogle() {
  try {
    await abrirLogin(auth, proveedor); // web: ventana de Google; app nativa: login nativo (plataforma.js)
    return null;
  } catch (e) {
    return mensajeDeError(e);
  }
}

export function cerrarSesion() {
  return signOut(auth);
}

function mensajeDeError(e) {
  const codigo = (e && e.code) || "";
  switch (codigo) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return ""; // La persona cerró la ventana: no hace falta avisar.
    case "auth/popup-blocked":
      return "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio y vuelve a intentarlo.";
    case "auth/network-request-failed":
      return "No hay conexión. Para entrar la primera vez necesitas señal.";
    case "auth/unauthorized-domain":
      return "Este sitio aún no está autorizado en Firebase. Hay que agregar el dominio en Authentication → Configuración → Dominios autorizados.";
    case "auth/operation-not-allowed":
      return "El login con Google no está activado en Firebase (Authentication → Método de acceso → Google).";
    case "auth/web-storage-unsupported":
      return "Este navegador no deja guardar la sesión. Abre la app en Chrome o Safari, fuera del modo incógnito.";
    default:
      console.error(e);
      return "No se pudo entrar. Inténtalo otra vez." + (codigo ? ` (${codigo})` : "");
  }
}
