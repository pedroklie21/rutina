# Animaciones · Peso muerto rumano en máquina Smith (`peso-muerto-rumano-smith`)

Lote 2 de C-14, renderizado el 2026-12-08 (versión corregida con las notas de Pedro). **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/peso-muerto-rumano-smith/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/peso-muerto-rumano-smith/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista lateral, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: isquios. Secundarios en rojo suave: glúteos y lumbar.
Técnica: tibias verticales; las rodillas se doblan hasta ~28° empujando muslos y glúteos hacia atrás y el tronco se inclina con la espalda recta; la barra baja recta por la guía, a ~4 cm de las piernas, hasta debajo de las rodillas.
Referencias: free-exercise-db "Romanian Deadlift" (dominio público); guías de StrengthLog, Rep Fitness y Garage Gym Reviews.

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py peso-muerto-rumano-smith` arma `blender/peso_muerto_rumano_smith.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_peso_muerto_rumano_smith.bat` (216 cuadros, ~17 min). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), sin partes del cuerpo dentro del equipo, apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina genérica modelada a partir de referencias públicas de técnica; guiones y dibujos: contenido propio del proyecto.
