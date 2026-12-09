# Animaciones · Elevaciones laterales en máquina (`elevaciones-laterales-maquina`)

Lote 4 de C-14, renderizado el 2026-12-08. **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/elevaciones-laterales-maquina/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/elevaciones-laterales-maquina/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista de frente: de lado no se ve el movimiento, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: hombro lateral. Secundarios en rojo suave: trapecio.
Técnica: sentado con la espalda en el respaldo y los pies planos; codos a 90° con los antebrazos hacia adelante, almohadillas por fuera del brazo cerca del codo y manija vertical (agarre neutro). Los brazos suben de ~15° hasta la altura de los hombros: el eje de cada palanca está en línea con el hombro y todo el brazo gira como una pieza, así que la muñeca no se dobla y los hombros no se encogen.
Referencias: guías de técnica de la máquina de elevaciones laterales sentado (máquina genérica de selector).

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py elevaciones-laterales-maquina` arma `blender/elevaciones_laterales_maquina.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_elevaciones_laterales_maquina.bat` (216 cuadros, ~17 min). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), manos en línea con el antebrazo (muñecas rectas, C-24), sin partes del cuerpo dentro del equipo, apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina y equipo genéricos modelados a partir de referencias públicas de técnica; guiones y dibujos: contenido propio del proyecto.
