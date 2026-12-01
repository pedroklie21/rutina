# Instrucciones para Claude Code: repo `rutina`

## Quién y qué
- El dueño es **Pedro**. No es programador de profesión: tiene conocimientos básicos y está haciendo un curso de desarrollo web. Háblale **en español**, paso a paso, y explica los términos técnicos la primera vez que aparezcan.
- La app se llama **Gymbrosio** (nombre tentativo). Es una app de entrenamiento que usan 4 personas en el teléfono, en el gimnasio. Hoy tiene una sola rutina (5 días: Torso / Pierna 1 / Empuje / Tirón / Pierna 2), pero más adelante debe admitir rutinas con distintos splits: no escribas en la interfaz textos fijos de un split concreto.
- **Meta final:** una **app nativa** (Android y después iOS) publicada en las tiendas, más su **versión web**, las dos con el mismo código de `v2/`. La app nativa se hará empaquetando `v2/` con Capacitor (`docs/plan_v2.md`, sección 10). Todo lo que escribas debe poder empaquetarse así sin rehacerlo.
- El plan completo está en **`docs/plan_v2.md`**. Léelo antes de cada tarea.

## Estructura del repo
- `index.html` (raíz) = **v1.2 en uso real. NO lo modifiques**, salvo que Pedro lo pida explícitamente.
- `v2/` = la nueva versión con Firebase. Todo el trabajo nuevo va aquí.
- `docs/` = documentación. `firestore.rules` = reglas de seguridad de Firestore.

## Reglas técnicas (v2)
- HTML + CSS + JavaScript con módulos ES. **Sin frameworks, sin build, sin npm en producción.** Firebase JS SDK modular desde la CDN oficial de gstatic, con la versión fija.
- Firestore con caché local persistente: la app debe funcionar sin señal.
- Login con Google mediante `signInWithPopup`. Detecta los navegadores internos (WhatsApp, Instagram, Facebook) y pide abrir la app en Chrome o Safari.
- Siempre `<!doctype html>`, `<html lang="es">`, `<meta charset="utf-8">` y el meta viewport con `viewport-fit=cover`.
- Mobile-first: funciona a 400 px, sin scroll horizontal, con botones grandes. Tema claro y oscuro con tokens CSS en `:root`. Respeta el sistema de diseño de la v1.2 (fuentes Saira Condensed, IBM Plex Sans y Mono; colores de "discos" azul, amarillo y verde).
- **Datos separados de la presentación:** el contenido de la rutina y de la librería viene de Firestore (semilla en `v2/data/*.json`). Las vistas no llevan texto de la rutina escrito a mano.
- La v2 **puede leer** las claves de localStorage de la v1.2 (`rutina-*`) para migrar, pero **nunca las escribe ni las borra**.
- No subas al repo claves privadas, cuentas de servicio ni tokens. La config web de Firebase (`v2/js/firebase-config.js`) es pública y puede ir al repo: la seguridad la dan las reglas.
- Textos en español neutro, directos y cortos. Unidades en kg y min. Series en formato "3 × 8–10".
- Versión visible en el pie (`v2.0.0-alfa.N` durante el desarrollo).

## Preparada para la app nativa (Capacitor)
- **Rutas relativas.** Nada puede depender de la dirección `/rutina/v2/`.
- **Todo lo que cambia entre web y app nativa pasa por `v2/js/plataforma.js`**: login, compartir, instalar, vibrar, notificaciones. Si ese módulo todavía no existe, créalo la primera vez que toques una de esas funciones y mueve ahí lo que ya exista. El resto del código no pregunta en qué plataforma está.
- En la web: `signInWithPopup`, `navigator.share`, service worker y aviso de versión nueva. En la app nativa, esas piezas se cambiarán por plugins de Capacitor; deja el punto de cambio claro en `plataforma.js`, pero no instales Capacitor ni añadas npm hasta que un hito lo pida.
- No uses funciones que solo existen en un navegador de escritorio, ni ventanas emergentes (`alert`, `confirm`, `window.open`) para el flujo principal: usa la interfaz de la app.

## Cómo trabajar
- **Quién lleva el control:** el chat del proyecto "App de entrenamiento" en claude.ai planifica y revisa; tú implementas el hito que te pidan. Solo trabajas en lo que diga el mensaje de Pedro (empieza con "PARA CLAUDE CODE"). No empieces otro hito ni cambies `v2/data/`, `tools/` o `docs/` salvo que el mensaje lo pida.
- Una tarea = un hito de `docs/plan_v2.md` = una rama = un PR. No mezcles hitos.
- Antes de terminar: revisa que no haya errores de JavaScript y prueba a 400 px en claro y oscuro (con Playwright si está disponible).
- Al terminar, explica en español, en pocas líneas: qué cambió, qué tiene que hacer Pedro a mano (por ejemplo, pegar reglas nuevas en Firebase) y cómo probarlo en el teléfono.
- Si cambias `firestore.rules`, avísalo de forma destacada: Pedro tiene que pegarlas en la consola de Firebase.
- Actualiza `docs/plan_v2.md` si una decisión cambia.

## Contenido de entrenamiento
- Mantén los principios de la guía: sobrecarga progresiva, doble progresión, cada músculo 2 veces por semana, de 10 a 20 series por músculo a la semana, rango completo y descarga cada 6–8 semanas.
- No des consejos médicos. Ante dolor articular: cambiar a la alternativa y consultar a un profesional.

## Al terminar cada tarea: bloque para el chat del proyecto
Termina SIEMPRE tu respuesta final con este bloque, para que Pedro lo copie y lo pegue en el chat del proyecto:

```
PARA EL CHAT DEL PROYECTO
Hito: H? — título
PR: #número (enlace) · rama: nombre-de-la-rama
Archivos cambiados: lista corta
Qué se hizo: 3–6 viñetas
Decisiones tomadas o cambios al plan: (o "ninguno")
Pasos manuales para Pedro: (reglas de Firebase, etc., o "ninguno")
Cómo se probó: (navegador, 400 px, claro/oscuro, emulador…)
Problemas o dudas pendientes: (o "ninguno")
Versión: v2.0.0-alfa.N
```
