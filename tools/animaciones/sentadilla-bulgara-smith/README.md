# Animaciones · Sentadilla búlgara en máquina Smith (`sentadilla-bulgara-smith`)

Lote 8 de C-14, renderizado el 2026-12-10 y corregido el 2026-12-11 (manos y antebrazos). **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/sentadilla-bulgara-smith/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/sentadilla-bulgara-smith/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista de lado, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: cuádriceps. Secundarios en rojo suave: glúteos y aductores (solo la pierna que trabaja, la de adelante).
Técnica: el pie izquierdo adelante, plano, y el empeine del derecho sobre un banco detrás; barra de la Smith apoyada en el trapecio, unos cm por encima de los hombros, con las manos justo por fuera de los hombros, agarre completo (el pulgar rodea la barra), escápulas juntas y los codos abajo, debajo de la barra: el antebrazo queda cerca del ángulo del tronco (unos 24° de lado) y la muñeca casi recta (11°). La barra cruza la palma un poco en diagonal, por eso el anular y el meñique se cierran algo menos. La barra baja y sube por la guía vertical hasta que el muslo de adelante queda casi paralelo al piso y la rodilla de atrás cerca del suelo; la tibia de adelante queda casi vertical abajo y el tronco apenas inclinado.
Referencias: Elitefts y BarBend (codos debajo de la barra → tronco erguido), Muscle & Strength y RitFit (barra en la parte alta del trapecio, agarre un poco más ancho que los hombros), free-exercise-db "Smith Single-Leg Split Squat" (dominio público) y guías de técnica de la sentadilla búlgara (ACE, StrengthLog).

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py sentadilla-bulgara-smith` arma `blender/sentadilla_bulgara_smith.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_sentadilla_bulgara_smith.bat` (216 cuadros, ~17 min, prioridad baja). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), manos en línea con el antebrazo (muñecas rectas, C-24), sin partes del cuerpo dentro del equipo, trayectoria recta de la barra (desvío < 2 cm), apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Máquina Smith y banco genéricos modelados a partir de referencias públicas; guiones y dibujos: contenido propio del proyecto.
