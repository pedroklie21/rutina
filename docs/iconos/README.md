# Ícono de Gymbrosio

Fuente del ícono de la app (opción **H · Barra cargada** del canvas "Gymbrosio · opciones de ícono"). Elegido el 2026-12-05 como ícono **provisional**: se puede cambiar más adelante.

| Archivo | Para qué |
|---|---|
| `gymbrosio-h.svg` | Ícono normal: fondo oscuro con esquinas redondeadas (favicon, `apple-touch-icon`, ícono "any" del manifest). |
| `gymbrosio-h-maskable.svg` | Versión "maskable" para Android: fondo cuadrado completo y el dibujo reducido al 72 % para que quede dentro de la zona segura (Android recorta el ícono en círculo, gota, etc.). |

Las imágenes PNG de la app (`v2/icons/`) se generan a partir de estos SVG.

## Cómo cambiar el ícono más adelante
1. Reemplazar estos dos SVG por el diseño nuevo (mismos nombres o nombres nuevos, y actualizar este archivo).
2. Volver a generar los PNG de `v2/icons/` y subir la versión de la app (el service worker descarga los íconos nuevos).
3. Web/PWA: los teléfonos que ya instalaron la app actualizan el ícono solos al cabo de un tiempo (Android lo revisa periódicamente; puede tardar hasta un día). Si no cambia, basta con desinstalar y volver a instalar: los datos están en la cuenta, no se pierden.
4. App nativa (Capacitor): el ícono se define al empaquetar; cambiarlo es generar los recursos de nuevo y publicar una actualización en la tienda.
