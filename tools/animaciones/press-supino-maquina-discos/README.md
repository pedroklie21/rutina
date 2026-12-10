# Animaciones · Press de pecho acostado en máquina de discos (`press-supino-maquina-discos`)

Lote 7 de C-14, renderizado el 2026-12-09. **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/press-supino-maquina-discos/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/press-supino-maquina-discos/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista de lado, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: pecho. Secundarios en rojo suave: tríceps y hombro frontal.
Técnica: acostado en el banco con la cabeza, la espalda alta y los glúteos apoyados y los pies planos. Agarre prono en las manijas; empuja hacia arriba hasta casi estirar los brazos, sin trabar, y baja hasta la altura de la parte baja del pecho. Antebrazos verticales, codos a unos 40–50° del tronco y muñecas rectas. Máquina genérica de palancas independientes con el eje atrás de la cabeza, por fuera del banco (en la 2D se ocultan los discos del lado lejano para que no tapen la cara).
Referencias: guías de "Lever Lying Chest Press (plate loaded)" y fichas de máquinas de press acostado de palanca (Hammer Strength Iso-Lateral Horizontal Bench Press, Life Fitness).

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py press-supino-maquina-discos` arma `blender/press_supino_maquina_discos.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_press_supino_maquina_discos.bat` (216 cuadros, ~17 min, prioridad baja). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), manos en línea con el antebrazo (muñecas rectas, C-24) y brazo sin girar sobre su eje, sin partes del cuerpo dentro del equipo, apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina genérica modelada a partir de referencias públicas; guiones y dibujos: contenido propio del proyecto.
