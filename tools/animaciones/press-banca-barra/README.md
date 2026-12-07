# Animaciones · Press de banca con barra (`press-banca-barra`)

Modelo aprobado por Pedro el 2026-12-07 (C-14): **2D en la tarjeta del ejercicio y 3D al tocar "Ver en 3D"**.

## Archivos listos (`salida/`)
| Archivo | Qué es | Peso |
|---|---|---|
| `animacion-2d.svg` | Animación 2D en bucle (vista lateral, CSS dentro del SVG). Colores con variables CSS con valor de respaldo: `--body` (figura), `--muted` (contornos y equipo) y `--accent` (músculos). Con `prefers-reduced-motion` queda quieta en la pose de arriba | 26 KB |
| `arriba-2d.svg`, `abajo-2d.svg` | Pose inicial y final en 2D (quietas) | 9 KB c/u |
| `animacion-3d-720.webm` | Animación 3D en bucle, 720 × 540, VP9 **con transparencia** (sirve en claro y oscuro), 24 fps, 3,6 s | 119 KB |
| `animacion-3d-480.webm` | Igual, 480 × 360 | 65 KB |
| `poster-3d.webp` | Primer cuadro del 3D (para mostrar mientras carga) | 64 KB |

Límite conocido: Safari (iPhone) no reproduce VP9 con transparencia. Hoy nadie del grupo usa iPhone; para iOS habrá que generar una versión HEVC con transparencia o MP4 con fondo por tema.

## Cómo se generan
- **2D:** `python3 generador_2d.py` (sin dependencias). Escribe `v2-press-banca-{anim,ini,fin}.svg`, que se renombran a `animacion-2d.svg`, `arriba-2d.svg` y `abajo-2d.svg`.
- **3D:** `blender/press_banca.py` con Blender 5.3 + extensión MPFB 2 (MakeHuman) y sus paquetes de assets "MakeHuman system assets", "Arms 01" y "Hands 01". En el PC de Pedro (GTX 1070 Ti, OptiX) se ejecuta con `blender/2_animacion_press_banca.bat` (86 cuadros PNG en `cuadros/`, ~7 min); `1_prueba_press_banca.bat` hace un solo cuadro de prueba. Los WebM se arman con ffmpeg:
  `ffmpeg -framerate 24 -i cuadros/f_%04d.png -vf scale=720:540 -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 36 -row-mt 1 -an animacion-3d-720.webm` (480: `scale=480:360` y `-crf 38`).
- Técnica representada: barra sobre los hombros arriba y a la parte baja del pecho abajo en una curva leve; antebrazo vertical (muñeca sobre el codo); codos a ~50° del torso; agarre de ~72 cm con nudillos paralelos a la barra y dedos y pulgar alrededor de ella. Pecho en rojo; hombro anterior y tríceps en rojo suave.

## Licencias
- Personaje y esqueleto: **MakeHuman / MPFB 2, assets CC0** (dominio público). Blender es GPL; lo que renderiza es del autor.
- Dibujo 2D y guiones: contenido propio del proyecto.
