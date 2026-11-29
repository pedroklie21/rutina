// Configuración web del proyecto Firebase "gymbrosio".
// Estos datos son PÚBLICOS: identifican el proyecto, no dan permisos.
// La seguridad la dan las reglas de Firestore (firestore.rules) y los
// dominios autorizados de Authentication en la consola de Firebase.
export const firebaseConfig = {
  apiKey: "AIzaSyBj7hIr0jDiNLYLPHWvtPx7r2G7jzhNz84",
  authDomain: "gymbrosio.firebaseapp.com",
  projectId: "gymbrosio",
  storageBucket: "gymbrosio.firebasestorage.app",
  messagingSenderId: "667877990022",
  appId: "1:667877990022:web:b00d944fbf4937b0f9bb07"
};

// Cuenta administradora: puede cargar la librería y la rutina (admin.html).
// Debe coincidir con la función esAdmin() de firestore.rules. Esto solo
// decide qué botones se muestran; quien protege los datos son las reglas.
export const ADMIN_EMAIL = "pedroklie21@gmail.com";
