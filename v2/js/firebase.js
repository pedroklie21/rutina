// Arranque de Firebase. Todo se carga desde la CDN oficial de Google (gstatic)
// con una versión FIJA: así la app no cambia sola cuando Firebase publica otra.
// Para actualizar, cambia el número en las tres líneas de abajo a la vez.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

export const app = initializeApp(firebaseConfig);

// Login. Firebase recuerda la sesión en el teléfono, también sin señal.
export const auth = getAuth(app);
auth.languageCode = "es";

// Base de datos con caché local persistente: lo leído queda guardado en el
// teléfono y lo escrito sin señal se sube solo al volver la conexión.
// "MultipleTab" permite tener la app abierta en varias pestañas a la vez.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
