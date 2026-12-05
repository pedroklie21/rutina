# Ícono de Gymbrosio

Fuente del ícono de la app (opción **H · Barra cargada** del canvas "Gymbrosio · opciones de ícono"). Elegido el 2026-12-05 como ícono **provisional**: se puede cambiar más adelante.

| Archivo | Para qué |
|---|---|
| `gymbrosio-h.svg` | Ícono normal: fondo oscuro con esquinas redondeadas (favicon, `apple-touch-icon`, ícono "any" del manifest). |
| `gymbrosio-h-maskable.svg` | Versión "maskable" para Android: fondo cuadrado completo y el dibujo reducido al 72 % para que quede dentro de la zona segura (Android recorta el ícono en círculo, gota, etc.). |

Las imágenes PNG de la app (`v2/icons/`) se generan a partir de estos SVG.

## Cómo cambiar el ícono
1. Reemplazar estos dos SVG por el diseño nuevo, **con los mismos nombres** (`gymbrosio-h.svg` y `gymbrosio-h-maskable.svg`; la versión maskable con el dibujo dentro del 80 % central). Si cambian los nombres, actualizar las dos primeras constantes de `tools/iconos.mjs` y esta página.
2. Volver a generar las imágenes de `v2/icons/` con este comando, desde la carpeta del repo:

   ```bash
   node tools/iconos.mjs
   ```

   Genera `icon-192.png`, `icon-512.png`, `maskable-192.png`, `maskable-512.png`, `apple-touch-icon.png` (180 px, fondo `#101317` cuadrado), `favicon-32.png` y `favicon.svg`. En una sesión de Claude Code en la nube funciona tal cual (Playwright ya está instalado). En una PC hace falta Node y, una sola vez, `npm install --no-save playwright` y `npx playwright install chromium` (la carpeta `node_modules/` no se sube: está en `.gitignore`). Es una herramienta de desarrollo: la app no la usa.
3. Subir la versión de la app (`v2/js/version.js`) y el nombre de la caché en `v2/sw.js` (`gymbrosio-app-N`), para que los teléfonos descarguen los íconos nuevos.
4. Web/PWA: los teléfonos que ya instalaron la app actualizan el ícono solos al cabo de un tiempo (Android lo revisa periódicamente; puede tardar hasta un día). Si no cambia, basta con desinstalar y volver a instalar: los datos están en la cuenta, no se pierden.
5. App nativa (Capacitor): el ícono se define al empaquetar, a partir de estos mismos SVG; cambiarlo es generar los recursos de nuevo y publicar una actualización en la tienda.
