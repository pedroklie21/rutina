# Animaciones · Curl martillo cruzado (`curl-martillo-cruzado`)

Lote 6 de C-14, renderizado el 2026-12-09. **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/curl-martillo-cruzado/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/curl-martillo-cruzado/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista de frente, un poco de lado; muestra el brazo de adelante, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: bíceps. Secundarios en rojo suave: antebrazo.
Técnica: de pie, con una mancuerna en cada mano a los costados y agarre neutro. Alternando los brazos (en cada vuelta del video sube primero uno y después el otro), la mancuerna sube en diagonal hacia el hombro contrario con el brazo junto al costado; la palma sigue mirando hacia el cuerpo y la muñeca queda recta.
Referencias: free-exercise-db "Cross Body Hammer Curl" (dominio público) y guías de técnica.

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py curl-martillo-cruzado` arma `blender/curl_martillo_cruzado.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_curl_martillo_cruzado.bat` (216 cuadros, ~17 min). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), manos en línea con el antebrazo (muñecas rectas, C-24), sin partes del cuerpo dentro del equipo, apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina y equipo genéricos modelados a partir de referencias públicas de técnica; guiones y dibujos: contenido propio del proyecto.
