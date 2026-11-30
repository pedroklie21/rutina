// Pestaña Por músculo: series por semana de cada grupo según la rutina, con
// el rango recomendado de 10 a 20 series directas. Los grupos salen de
// config/musculos y los bloques de la rutina: aquí no hay texto de la rutina.
import { esc, discoDe } from "../util.js";
import { mapaCorporal } from "../mapa.js";

const MIN = 10, MAX = 20; // rango recomendado de series directas por semana (guía)
const SIN_DATOS = "El administrador aún no cargó este contenido.";

/**
 * @param {object} op
 * @param {object} op.rutina      rutina actual (dias → bloques)
 * @param {Array}  op.grupos      config/musculos.grupos, en su orden
 * @param {Map}    op.musculos    músculos (id → {nombre, grupo, mapaFrente, mapaEspalda})
 * @param {(b) => object|null} op.habitualDe  ejercicio elegido para el bloque
 */
export function musculosHTML({ rutina, grupos, musculos, habitualDe }) {
  const cabeza = `<section class="dayhead">
      <h2>Por músculo</h2>
      <p class="small">Series por semana según tu rutina. La marca de la barra está en ${MIN}, el mínimo recomendado; el máximo útil ronda ${MAX}.</p>
    </section>`;
  if (!grupos.length) return cabeza + `<section class="panel"><p class="small">${SIN_DATOS}</p></section>`;

  const bloques = [];
  (rutina.dias || []).forEach((d, i) => (d.bloques || []).forEach((b) => bloques.push({ b, d, i })));

  const tarjetas = grupos.map((g) => {
    const directos = bloques.filter((x) => x.b.grupo === g.id);
    const directas = directos.reduce((a, x) => a + (x.b.series || 0), 0);
    const indirectas = bloques.filter((x) => (x.b.secundarios || []).includes(g.id)).reduce((a, x) => a + (x.b.series || 0), 0);
    if (!directas && !indirectas) return "";

    const ids = [...musculos.values()].filter((m) => m.grupo === g.id).map((m) => m.id);
    const mapa = ids.length ? mapaCorporal(ids, [], musculos, g.nombre) : "";
    const enRango = directas >= MIN && directas <= MAX;
    const texto = directas
      ? `${directas} ${directas === 1 ? "serie directa" : "series directas"} por semana${indirectas ? ` · +${indirectas} indirectas` : ""}`
      : `Solo trabajo indirecto: ${indirectas} series por semana`;
    const lista = directos.map(({ b, d, i }) => {
      const e = habitualDe(b);
      return `<li>
          <span class="mb-dia">D${i + 1} ${esc(d.corto || d.nombre)} · ${esc(b.nombre)}</span>
          ${e ? `<span class="mb-ej"><i class="plate k-${discoDe(e.equipo)}"></i>${esc(e.nombre)}</span>` : ""}
        </li>`;
    }).join("");

    return `<article class="mcard">
        <div class="mtop">
          ${mapa ? `<div class="mmap">${mapa}</div>` : ""}
          <div>
            <h3>${esc(g.nombre || g.id)}</h3>
            <p class="small">${esc(texto)}</p>
            <div class="bar${enRango ? " ok" : ""}" role="img" aria-label="${esc(`${directas} series directas; rango recomendado de ${MIN} a ${MAX}`)}">
              <i style="width:${Math.min(100, (directas / MAX) * 100)}%"></i><u style="left:${(MIN / MAX) * 100}%"></u>
            </div>
          </div>
        </div>
        ${lista ? `<ul class="mblq">${lista}</ul>` : ""}
      </article>`;
  }).filter(Boolean);

  return cabeza + (tarjetas.length
    ? `<div class="mgrid">${tarjetas.join("")}</div>`
    : `<section class="panel"><p class="small">La rutina no tiene bloques con grupo muscular.</p></section>`);
}
