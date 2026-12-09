# Animaciones · Pájaros en polea (cruce inverso) (`pajaros-polea`)

Lote 6 de C-14, renderizado el 2026-12-09. **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/pajaros-polea/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/pajaros-polea/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista de atrás, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: hombro posterior. Secundarios en rojo suave: espalda media y trapecio.
Técnica: de pie entre dos torres de polea, con las poleas a la altura de los hombros y un poco adelante, y los cables cruzados (cada mano toma el cable de la torre del otro lado). Con los brazos casi estirados a la altura de los hombros y las palmas hacia abajo, se abren desde adelante hasta quedar en cruz, sin encoger los hombros; los codos quedan apenas doblados y fijos.
Referencias: free-exercise-db "Cable Rear Delt Fly" (dominio público) y guías de técnica.

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py pajaros-polea` arma `blender/pajaros_polea.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_pajaros_polea.bat` (216 cuadros, ~17 min). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), manos en línea con el antebrazo (muñecas rectas, C-24), sin partes del cuerpo dentro del equipo, apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina y equipo genéricos modelados a partir de referencias públicas de técnica; guiones y dibujos: contenido propio del proyecto.
