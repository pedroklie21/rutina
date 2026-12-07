# Animaciones · Press de banca con barra (`press-banca-barra`)

Lote 1 de C-14, renderizado el 2026-12-07. **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos listos (`salida/`)
| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista lateral), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas) |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: pecho. Secundarios en rojo suave: hombro anterior y tríceps.
Técnica: banco plano con barra: la barra baja en línea recta desde encima de los hombros hasta la parte baja del pecho; cabeza, espalda alta y glúteos apoyados; rodillas a 90°.

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py press-banca-barra` arma `blender/press_banca_barra.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_press_banca_barra.bat` (216 cuadros, ~16 min). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modo `revisar`): sin partes del cuerpo dentro del equipo y con los apoyos cumplidos en 5 momentos del movimiento.

## Versión anterior
La 2D dibujada a mano (`generador_2d.py` y sus SVG) y el guion 3D de la primera versión se conservan en `2d_a_mano/` y en el historial de git, por si se quiere volver a ese estilo.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina genérica modelada a partir de referencias públicas de técnica; guiones y dibujos: contenido propio del proyecto.
