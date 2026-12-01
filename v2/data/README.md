# Datos semilla de la v2

Estos archivos son la **semilla**: el contenido inicial que `admin.html` (hito H2) carga en Firestore. La app no los lee directamente: lee Firestore. Los genera `tools/build_data.py` a partir de la v1.2 (`python3 tools/build_data.py .` desde la raíz del repo).

| Archivo | Colección en Firestore | Qué contiene |
|---|---|---|
| `ejercicios.json` | `ejercicios` (un documento por ejercicio, id = `id`) | La librería (el campo `total` dice cuántos hay), con todas las categorías del esquema (`docs/plan_v2.md`, sección 5) |
| `rutina.json` | `rutinas/rutina-5-dias` | Los 5 días con sus 30 bloques. Cada bloque tiene series, rango de reps, descanso y `opciones` (ids de la librería, en orden máquina/polea → mancuernas → alternativa) |
| `musculos.json` | `config/musculos` | Músculos (nombre, grupo y regiones del mapa corporal de la v1.2) y los grupos de la vista "Por músculo" |
| `claves.json` | `config/claves` (lo carga `admin.html` desde el H5) | Contenido de la sección Claves: recomposición, cómo progresar, cómo saber si funciona y cómo usar las opciones. `tipo` = `tabla`, `lista` o `pasos`. Se edita a mano |
| `programa.json` | `config/programa` (lo carga `admin.html` desde el H8) | Fases del programa (adaptación, progresión, descarga y ciclo desde la semana 9), esfuerzo objetivo, calentamiento con series de aproximación y glosario. Sale de la guía de 5 días. Se edita a mano. Cada día de `rutina.json` indica qué movilidad usar (`calentamiento`: `torso` o `pierna`) |
| `migracion_v1.json` | No se carga: lo usa `js/migracion.js` (hito H6) | Traducción de la v1.2: `dia1-0` → bloque `d1-b1`; `opcionesPorIndice` traduce las elecciones guardadas por número de posición; `opciones` traduce el nombre de opción de cada registro a un `ejercicioId` |

Notas:
- "Press de banca con mancuernas" (Día 1) y "Press plano con mancuernas" (Día 3) de la v1.2 son el mismo ejercicio: los dos nombres apuntan a `press-banca-mancuernas`, así que comparten historial.
- `musculoPrincipal` y `musculosSecundarios` usan las claves detalladas (`dorsal`, `espalda_media`…). El campo `grupo` de cada bloque usa los grupos de "Por músculo" y coincide con el conteo de series de la v1.2.
- `incrementoKg` es orientativo: depende de los discos y mancuernas de cada gimnasio. `null` = peso corporal.
- `media` está vacío: las miniaturas se agregan más adelante (F-08).

## Ampliación de la librería
Se agrega por tandas en `tools/build_data.py`. Cada ejercicio nuevo indica su `fuente`: `free-exercise-db (dominio público, Unlicense): <nombre original>` o `Contenido propio`. Los textos (nombre, alias, consejo) son propios, en español; no se usan imágenes de terceros.

| Tanda | Grupos | Ejercicios nuevos |
|---|---|---|
| 1 | Pecho, espalda, trapecio, cadena posterior | 33 |
| 2 | Hombros, bíceps, tríceps, antebrazo | 37 |
| 3 | Piernas, glúteos, gemelos, core | 35 |

Total: 182 ejercicios (77 de la v1.2 + 105 nuevos).

## Rutinas por bloques (`rutinas/`)
Desde el H8.1, cada rutina es un archivo en `v2/data/rutinas/{id}.json` y `rutinas/index.json` dice cuáles se cargan y cuál es la **recomendada** (la que se ofrece con "Rutina nueva · Empezar").
- `rutina-5-dias.json`: la rutina original (copia de `rutina.json`, que queda como histórico).
- `bloque-2.json`: Bloque 2, disponible desde el 7 de diciembre de 2026, 8 semanas. Campos nuevos: `nombre`, `descripcion`, `disponibleDesde`, `semanas`, `reemplaza`.
- Se generan con `python3 tools/rutina_bloque_2.py .`, que valida las opciones contra la librería y muestra las series semanales por músculo frente a la rutina anterior.
- Los ids de días y bloques llevan el prefijo del bloque (`b2-d1-b1`), para que no se mezclen con los de otras rutinas.
