# Animaciones · Puente de glúteo con barra (`puente-gluteo-barra`)

Lote 8 de C-14, renderizado el 2026-12-10. **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D".**

## Archivos finales (`v2/media/ejercicios/puente-gluteo-barra/`)
Cada animación existe una sola vez en el repo: en `v2/media/ejercicios/puente-gluteo-barra/`, que es lo que usa la app. Aquí quedan solo este README y los guiones de `blender/`. Al volver a renderizar, los archivos nuevos se copian directo a esa carpeta.

| Archivo | Qué es |
|---|---|
| `animacion-2d.svg` | 2D en bucle (vista de lado; se ocultan los discos del lado cercano para que no tapen el cuerpo, 30 posturas), generada desde el 3D. Colores con `--body`, `--muted` y `--accent` con valor de respaldo. Quieta con `prefers-reduced-motion` |
| `inicio-2d.svg`, `fin-2d.svg` | Pose inicial y final en 2D (quietas). La app no las usa: no están en `v2/media`, solo en el historial de git |
| `animacion-3d-720.webm` | 3D en bucle, 720 × 540, VP9 con transparencia, **60 fps**, 3,6 s (216 cuadros) |
| `animacion-3d-480.webm` | Igual, 480 × 360 |
| `poster-3d.webp` | Primer cuadro del 3D |

Músculo principal en rojo: glúteos. Secundarios en rojo suave: isquiotibiales.
Técnica: acostado boca arriba en el piso, rodillas dobladas y pies planos y paralelos a la anchura de la cadera; barra con almohadilla sobre el pliegue de la cadera, sujeta con las manos y con los codos hacia el piso a los costados. La cadera sube hasta que hombros, cadera y rodillas quedan en línea (rodillas a ~90°) y baja con control hasta casi tocar el piso; la espalda alta y la cabeza siguen apoyadas. Discos de 45 cm: con la cadera abajo quedan un poco separados del piso.
Referencias: free-exercise-db "Barbell Glute Bridge" (dominio público) y guías de técnica (StrengthLog, ACE).

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia.

## Cómo se generan
- Base común en `tools/animaciones/_base/` (`construir.py puente-gluteo-barra` arma `blender/puente_gluteo_barra.py` y sus .bat). Guía completa: `claude/10_Guia_animaciones.md` del proyecto.
- **3D:** Blender 5.3 + MPFB 2 (MakeHuman). En el PC de Pedro (GTX 1070 Ti, OptiX): `blender/2_animacion_puente_gluteo_barra.bat` (216 cuadros, ~17 min, prioridad baja). WebM con ffmpeg a `-framerate 60` (720: `-crf 36`; 480: `-crf 38`).
- **2D:** modo `plano` del mismo guion (siluetas planas, contornos y sombras) y `_base/vectorizar.py` (potrace) para el SVG.
- Revisión automática (modos `revisar` y `revisar_piernas`) en 5 momentos del movimiento: huesos rígidos (solo se doblan las articulaciones), manos en línea con el antebrazo (muñecas rectas, C-24), cabeza y espalda alta en el piso, rodillas sobre los pies, sin partes del cuerpo dentro del equipo, apoyos cumplidos, planta completa apoyada, tobillos en rango, rodillas en la línea del pie y pies quietos.

## Licencias
- Personaje y esqueleto: MakeHuman / MPFB 2, assets CC0. Blender es GPL; lo que renderiza es del autor.
- Barra y almohadilla genéricas modeladas a partir de referencias públicas; guiones y dibujos: contenido propio del proyecto.
