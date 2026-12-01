// Pestaña Por músculo: series por semana de cada grupo según la rutina, con
// el rango recomendado (config/musculos.volumen; si falta, 10–20). H11.1: las
// series indirectas cuentan como media (volumen.indirectas), igual que en la
// vista Volumen de Fuerza y en "Esta semana" de Músculos listos.
// Los grupos salen de config/musculos y los bloques de la rutina: aquí no hay
// texto de la rutina.
import { esc, discoDe } from "../util.js";
import { mapaCorporal, mapaPorValor } from "../mapa.js";
import { NOMBRE_ESTADO, ESTADOS } from "../recuperacion.js";
import { fechaCorta } from "../registro.js";

const VOL_DEF = { indirectas: 0.5, minimo: 4, rango: [10, 20] };
const f1 = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
const SIN_DATOS = "El administrador aún no cargó este contenido.";

/**
 * @param {object} op
 * @param {object} op.rutina      rutina actual (dias → bloques)
 * @param {Array}  op.grupos      config/musculos.grupos, en su orden
 * @param {Map}    op.musculos    músculos (id → {nombre, grupo, mapaFrente, mapaEspalda})
 * @param {(b) => object|null} op.habitualDe  ejercicio elegido para el bloque
 * @param {Array|null} [op.listos]  (H11) de musculosListos(): sección "Músculos listos" arriba
 * @param {{indirectas, minimo, rango}} [op.volumen]  (H11.1) forma de contar el volumen
 */
export function musculosHTML({ rutina, grupos, musculos, habitualDe, listos = null, volumen = VOL_DEF }) {
  const [MIN, MAX] = volumen.rango;
  const cabeza = `<section class="dayhead">
      <h2>Por músculo</h2>
    </section>`;
  if (!grupos.length) return cabeza + `<section class="panel"><p class="small">${SIN_DATOS}</p></section>`;
  const arriba = (listos?.length ? listosHTML(listos, musculos, volumen) : "") +
    `<h3 class="sect">Según tu rutina</h3>
    <p class="small">Series por semana según tu rutina. Las series donde el músculo ayuda cuentan como media. La marca de la barra está en ${MIN}; el rango recomendado para crecer es de ${MIN} a ${MAX}.</p>`;

  const bloques = [];
  (rutina.dias || []).forEach((d, i) => (d.bloques || []).forEach((b) => bloques.push({ b, d, i })));

  const tarjetas = grupos.map((g) => {
    const directos = bloques.filter((x) => x.b.grupo === g.id);
    const directas = directos.reduce((a, x) => a + (x.b.series || 0), 0);
    const indirectas = bloques.filter((x) => (x.b.secundarios || []).includes(g.id)).reduce((a, x) => a + (x.b.series || 0), 0);
    if (!directas && !indirectas) return "";

    const ids = [...musculos.values()].filter((m) => m.grupo === g.id).map((m) => m.id);
    const mapa = ids.length ? mapaCorporal(ids, [], musculos, g.nombre) : "";
    const total = directas + volumen.indirectas * indirectas;
    const enRango = total >= MIN && total <= MAX;
    const texto = indirectas
      ? `${f1(total)} series por semana (${directas} ${directas === 1 ? "directa" : "directas"} + ${indirectas} indirectas, cuentan como media)`
      : `${directas} ${directas === 1 ? "serie directa" : "series directas"} por semana`;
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
            <div class="bar${enRango ? " ok" : ""}" role="img" aria-label="${esc(`${f1(total)} series por semana; rango recomendado de ${MIN} a ${MAX}`)}">
              <i style="width:${Math.min(100, (total / MAX) * 100)}%"></i><u style="left:${(MIN / MAX) * 100}%"></u>
            </div>
          </div>
        </div>
        ${lista ? `<ul class="mblq">${lista}</ul>` : ""}
      </article>`;
  }).filter(Boolean);

  return cabeza + arriba + (tarjetas.length
    ? `<div class="mgrid">${tarjetas.join("")}</div>`
    : `<section class="panel"><p class="small">La rutina no tiene bloques con grupo muscular.</p></section>`);
}

// ---------- Músculos listos (H11, F-45) ----------

export const COLOR_ESTADO = { listo: "var(--plate-a)", casi: "var(--plate-d)", recuperando: "var(--accent)" };
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const diaSemana = (f) => { const [a, m, d] = String(f).split("-").map(Number); return DIAS[new Date(a, m - 1, d).getDay()]; };
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** "6 series directas y 3 indirectas el lun 30 nov, hace 26 h; necesita ~72 h". */
export function porQueListo(s) {
  const partes = [];
  if (s.directas) partes.push(plural(s.directas, "serie directa", "series directas"));
  if (s.indirectas) partes.push(s.directas ? plural(s.indirectas, "indirecta", "indirectas") : plural(s.indirectas, "serie indirecta", "series indirectas"));
  return `${partes.join(" y ")} el ${diaSemana(s.fecha)} ${fechaCorta(s.fecha)}, hace ${Math.round(s.horas)} h; necesita ~${Math.round(s.necesarias)} h`;
}

/**
 * Sección "Músculos listos": mapa coloreado por estado, leyenda y una fila por
 * grupo con su estado, el porqué y el volumen de esta semana. Es solo una guía.
 */
export function listosHTML(listos, musculos, volumen = VOL_DEF) {
  const [MIN, MAX] = volumen.rango;
  const estadoGrupo = new Map(listos.map((g) => [g.id, g.estado]));
  const porMusculo = new Map();
  for (const m of musculos.values()) if (estadoGrupo.has(m.grupo)) porMusculo.set(m.id, estadoGrupo.get(m.grupo));
  const resumen = ESTADOS.map((e) => {
    const l = listos.filter((g) => g.estado === e).map((g) => g.nombre);
    return l.length ? `${NOMBRE_ESTADO[e]}: ${l.join(", ")}` : "";
  }).filter(Boolean).join(". ");
  const mapa = mapaPorValor(porMusculo, COLOR_ESTADO, ESTADOS, musculos, `Músculos listos. ${resumen}`);
  const leyenda = [...ESTADOS].reverse().map((e) => `<li><i class="lst-dot" style="background:${COLOR_ESTADO[e]}"></i>${esc(NOMBRE_ESTADO[e])}</li>`).join("");
  const filas = listos.map((g) => `<li class="lst-fila">
      <span class="lst-cab"><span class="lst-nom">${esc(g.nombre)}</span><span class="tag lst-${g.estado}">${esc(NOMBRE_ESTADO[g.estado])}</span></span>
      ${g.sesion ? `<span class="small">${esc(porQueListo(g.sesion))}</span>` : ""}
      <span class="small">Esta semana: ${esc(`${f1(g.semana)} ${g.semana === 1 ? "serie" : "series"}`)} · meta ${MIN}–${MAX}</span>
    </li>`).join("");
  return `<section class="listos" aria-labelledby="lst-t">
      <h3 class="sect" id="lst-t">Músculos listos</h3>
      <div class="lst-top">
        <div class="lst-map">${mapa}</div>
        <ul class="lst-ley" aria-label="Leyenda">${leyenda}</ul>
      </div>
      <p class="small">Recuperación estimada según las series de los últimos 7 días. Las series donde el músculo ayuda cuentan como media, también en "Esta semana".</p>
      <ul class="lst-lista">${filas}</ul>
      <p class="small lst-guia">Es una guía. Si te sientes bien y la técnica sale limpia, entrena; si algo duele, cambia a la alternativa y consulta a un profesional.</p>
    </section>`;
}
