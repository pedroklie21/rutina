// Progreso → Fuerza (H11, F-17; ajustes H11.1): gráfico de araña por grupo
// muscular o por región del cuerpo (vista simple).
// Funciones puras: reciben los datos (de fuerza-grupos.js) y devuelven HTML.
// SVG propio, sin librerías. Los grupos y las regiones salen de config/musculos
// (en su orden) y los nombres de los ejercicios de la librería: aquí no hay
// texto de la rutina. Todo son estimaciones: se muestran así, sin prometer exactitud.
import { esc } from "../util.js";
import { fkg, fechaCorta } from "../registro.js";
import { rankingGrupo } from "../fuerza-grupos.js";

export const VISTAS = [
  { id: "kg", txt: "Kg" },
  { id: "progreso", txt: "Progreso" },
  { id: "volumen", txt: "Volumen" },
  { id: "ranking", txt: "Ranking" },
  { id: "puntos", txt: "Puntos" }
];
export const MIN_EJES = 3;
const AVISO = "Es una estimación. Lo importante es compararte contigo mismo.";

// Estilo de cada polígono: color (tokens) y tipo de línea.
const ESTILOS = [
  { color: "var(--accent)", dash: "", linea: "línea llena" },
  { color: "var(--plate-m)", dash: "7 4", linea: "línea rayada" },
  { color: "var(--plate-a)", dash: "1.5 4", linea: "línea punteada" },
  { color: "var(--plate-d)", dash: "9 3 2 3", linea: "raya y punto" },
  { color: "var(--muted)", dash: "4 2", linea: "rayas cortas" }
];
const PUNTEADA = "1.5 4";

const ent = (v) => String(Math.round(v));
const f1 = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
const pct = (v) => `${v > 0.5 ? "+" : v < -0.5 ? "−" : ""}${ent(Math.abs(v))} %`;
const minus = (s) => { const t = String(s || ""); return t.charAt(0).toLocaleLowerCase("es") + t.slice(1); };
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** "60 kg × 8" o "35 kg c/u × 10". */
const serieTxt = (kg, unidad, reps) => `${fkg(kg)} ${unidad} × ${reps}`;

/** Una línea por ejercicio de Progreso: "Press de banca con barra · 60 kg × 8 → 65 kg × 6 · +8 % (+2 reps)". */
export function lineaProgreso(e, info) {
  const reps = e.masReps > 0 ? ` (+${e.masReps} reps)` : "";
  return `${info.nombre} · ${serieTxt(e.base.kg, info.unidad, e.base.reps)} → ${serieTxt(e.reciente.kg, info.unidad, e.reciente.reps)} · ${e.aprox ? "≈ " : ""}${pct(e.pct)}${reps}`;
}

/**
 * Arma lo que se dibuja: ejes, polígonos, filas de la tabla y escala.
 * @param {object} op
 * @param {string} op.vista        "kg" | "progreso" | "volumen" | "ranking" | "puntos"
 * @param {string} op.kgModo       "maximo" | "estimado" | "ambos"
 * @param {boolean} op.comparar    superponer a los demás miembros
 * @param {Array<{id, nombre}>} op.ejes  grupos (vista detallada) o regiones (vista simple), en su orden
 * @param {Set<string>} op.ocultos ejes quitados con los chips
 * @param {Array} op.miembros      [{uid, nombre, esYo, fuerza, progreso, volumen, puntos, sub}] (el propio primero)
 *   fuerza: Map de fuerzaPorGrupo (o kgRegion); progreso: Map de progresoPorEjercicio (o progresoRegion);
 *   volumen: Map de volumenPorGrupo (o volumenRegion); puntos: Map grupo → {puntos, nivel, aprox, ...} o null.
 *   sub: en la vista simple, los mismos mapas por grupo (para las filas de grupo de la tabla).
 * @param {Map<string, Array<{id, nombre}>>|null} [op.hijos] vista simple: grupos de cada región
 * @param {(id: string) => {nombre, unidad, ancla, anclaUnidad, anclaMult, nombreBase}} op.ej  datos del ejercicio
 * @param {{minimo, rango}} [op.volumen]  forma de contar el volumen (config/musculos.volumen)
 * @param {Array<{id, nombre}>} [op.grupos]  todos los grupos (para las listas de volumen bajo)
 */
export function modeloArana({ vista, kgModo = "maximo", comparar = false, ejes: todos, ocultos = new Set(), miembros, hijos = null, ej,
  volumen = { minimo: 4, rango: [10, 20] }, grupos = [] }) {
  const yo = miembros.find((m) => m.esYo) || miembros[0];
  const modo = comparar && kgModo === "ambos" ? "maximo" : kgModo;
  const fuerzaDe = (m, sub) => (sub ? m.sub?.fuerza : m.fuerza);
  const rkDe = (sub) => (vista === "ranking"
    ? rankingGrupo(new Map(miembros.map((m) => [m.uid, new Map([...(fuerzaDe(m, sub) || new Map())].map(([g, x]) => [g, x.kgEstimado]))])))
    : null);
  const rk = rkDe(false), rkSub = hijos ? rkDe(true) : null;
  const propio = (m) => m.esYo;

  /** Celda {v, aprox, texto, sub, fuente, detalle, registro, lineas, vacio} de un miembro en un eje (o null). */
  const valor = (m, id, subModo = modo, sub = false) => {
    const mapas = sub ? m.sub || {} : m;
    const reg = (r) => (propio(m) && r?.fecha ? r : null);
    if (vista === "kg") {
      const x = mapas.fuerza?.get(id);
      if (!x) return null;
      if (subModo === "maximo") {
        const mx = x.maximo;
        if (!(mx?.kg > 0)) return null;
        const e = ej(mx.ejercicioId);
        const conBase = Math.abs(mx.kg - mx.kgAnotado * (mx.multiplicador || 1)) > 0.01;
        const que = mx.multiplicador === 2 ? "serie más pesada, contando las dos" : conBase ? `serie más pesada, con ${e.nombreBase || "la barra"}` : "serie más pesada";
        return { v: mx.kg, aprox: false, texto: `${ent(mx.kg)} kg`, fuente: e.nombre, registro: reg(mx.registro),
          detalle: `${e.nombre} · ${serieTxt(mx.kgAnotado, e.unidad, mx.reps)} · ${fechaCorta(mx.fecha)} → ${fkg(mx.kg)} kg (${que})` };
      }
      if (!(x.kgEstimado > 0)) return null;
      const e = ej(x.ejercicioId);
      const ancla = e.ancla || e.nombre;
      const kgA = x.kgEstimado / (e.anclaMult || 1);
      const s = x.serie;
      return { v: x.kgEstimado, aprox: x.aprox, texto: `≈ ${ent(kgA)} ${e.anclaUnidad || "kg"}`, sub: `en ${minus(ancla)}`, fuente: e.nombre, registro: reg(x.registro),
        detalle: `${e.nombre} · ${s ? `${serieTxt(s.kg, e.unidad, s.reps)} · ` : ""}${fechaCorta(x.fecha)} → equivale a ≈ ${ent(kgA)} ${e.anclaUnidad || "kg"} en ${minus(ancla)}, 1 repetición${x.aprox ? " · con datos de adaptación o descarga" : ""}` };
    }
    if (vista === "progreso") {
      const x = mapas.progreso?.get(id);
      if (!x) return null;
      if (x.pct == null) return { v: null, vacio: true, aprox: false, texto: "—", fuente: "", lineas: [], detalle: "Sin ejercicios para comparar todavía: hace falta el mismo ejercicio en la base y en las últimas 4 semanas." };
      const lineas = x.ejercicios.map((e) => lineaProgreso(e, ej(e.id)));
      const fuente = x.ejercicios.length === 1 ? ej(x.ejercicios[0].id).nombre : plural(x.ejercicios.length, "ejercicio", "ejercicios");
      return { v: x.pct, aprox: x.aprox, texto: `${x.aprox ? "≈ " : ""}${pct(x.pct)}`, fuente, lineas, registro: reg(x.ejercicios[0].reciente.registro),
        detalle: `${lineas.join(" · ")}${x.ejercicios.length > 1 ? ` · promedio ${pct(x.pct)}` : ""}` };
    }
    if (vista === "volumen") {
      const x = mapas.volumen?.get(id);
      if (!x) return null;
      const ind = x.indirectas ? ` + ${f1(x.indirectas / 4)} indirectas (cuentan como media)` : "";
      const reg2 = x.grupos > 1 ? ` · promedio de ${x.grupos} grupos` : "";
      return { v: x.porSemana, aprox: false, texto: f1(x.porSemana), fuente: "",
        detalle: `${f1(x.porSemana)} series por semana: ${f1(x.directas / 4)} directas${ind}${reg2} · promedio de 4 semanas` };
    }
    if (vista === "ranking") {
      const v = (sub ? rkSub : rk)?.get(m.uid)?.get(id);
      if (v == null) return null;
      const x = mapas.fuerza.get(id);
      const e = ej(x.ejercicioId);
      let lider = null;
      for (const o of miembros) { const y = fuerzaDe(o, sub)?.get(id); if (y?.kgEstimado > 0 && (!lider || y.kgEstimado > lider.kg)) lider = { kg: y.kgEstimado, nombre: o.esYo ? "tú" : o.nombre }; }
      return { v, aprox: x.aprox, texto: ent(v), fuente: e.nombre, registro: reg(x.registro),
        detalle: `≈ ${ent(x.kgEstimado)} kg de 1RM estimado con ${minus(e.nombre)} (${fechaCorta(x.fecha)}); el más alto del grupo: ≈ ${ent(lider.kg)} kg (${lider.nombre})` };
    }
    // puntos
    const x = mapas.puntos?.get(id);
    if (!x) return null;
    const nivel = x.nivel?.nombre ? ` · ${x.nivel.nombre}` : "";
    if (!x.ejercicioId) return { v: x.puntos, aprox: false, texto: ent(x.puntos), fuente: "", detalle: `${ent(x.puntos)} puntos${nivel}` };
    const e = ej(x.ejercicioId);
    const prom = x.grupos > 1 ? ` · promedio de ${x.grupos} grupos: ${ent(x.puntos)}` : ` · grupo: ${ent(x.puntos)}`;
    return { v: x.puntos, aprox: x.aprox, texto: `${x.aprox ? "≈ " : ""}${ent(x.puntos)}`, fuente: e.nombre, registro: reg(x.registro),
      detalle: `${e.nombre}${x.registro?.fecha ? ` · ${fechaCorta(x.registro.fecha)}` : ""} · ≈ ${ent(x.kgEq)} kg de 1RM estimado → ${ent(x.puntosEjercicio)} puntos${prom}${nivel}` };
  };

  // Ejes = los grupos o regiones (en su orden) con datos propios en esta vista.
  const tiene = (id) => (vista === "kg" && modo === "ambos" ? valor(yo, id, "estimado") || valor(yo, id, "maximo") : valor(yo, id));
  const conDatos = todos.filter((g) => tiene(g.id));
  const visibles = conDatos.filter((g) => !ocultos.has(g.id));
  const ejes = visibles.length >= MIN_EJES ? visibles : conDatos; // nunca menos de 3 si se puede

  // Polígonos.
  let series;
  if (vista === "kg" && modo === "ambos") {
    series = [
      { clave: "est", nombre: "1RM estimado", ...ESTILOS[0], valor: (g, sub) => valor(yo, g, "estimado", sub) },
      { clave: "max", nombre: "Peso máximo", color: ESTILOS[0].color, dash: PUNTEADA, linea: "línea punteada", valor: (g, sub) => valor(yo, g, "maximo", sub) }
    ];
  } else {
    const lista = comparar ? miembros : [yo];
    series = lista.map((m, i) => ({ clave: m.uid, nombre: m.esYo ? "Tú" : m.nombre, ...ESTILOS[i % ESTILOS.length], valor: (g, sub) => valor(m, g, modo, sub) }));
  }
  const filas = ejes.map((g) => ({
    id: g.id, nombre: g.nombre || g.id, celdas: series.map((s) => s.valor(g.id)),
    // Una región de un solo grupo con el mismo nombre (Pecho → Pecho) no repite la fila.
    hijos: (hijos?.get(g.id) || []).filter((h, _i, l) => !(l.length === 1 && h.id === g.id))
      .map((h) => ({ id: h.id, nombre: h.nombre || h.id, celdas: series.map((s) => s.valor(h.id, true)) }))
      .filter((h) => h.celdas.some(Boolean))
  }));

  // Escala.
  const vals = filas.flatMap((f) => f.celdas.filter((c) => c && c.v != null).map((c) => c.v));
  const maxV = vals.length ? Math.max(...vals) : 0, minV = vals.length ? Math.min(...vals) : 0;
  let escala;
  const [r0, r1] = volumen.rango;
  if (vista === "ranking") escala = { min: 0, max: 100, anillos: [25, 50, 75, 100] };
  else if (vista === "progreso") {
    // El 0 % nunca queda en el centro: así se ve qué grupos bajaron.
    const max = redondo(Math.max(5, maxV)), min = minV < 0 ? -redondo(-minV) : -max / 4;
    escala = { min, max, anillos: [...new Set([min, 0, max / 2, max])], etiquetas: [0, max / 2, max, ...(minV < 0 ? [min] : [])], cero: true };
  } else if (vista === "volumen") {
    const max = redondo(Math.max(r1 + 4, maxV));
    escala = {
      min: 0, max, anillos: [...new Set([volumen.minimo, r0, r1, max])].filter((v) => v > 0),
      zonas: [{ desde: volumen.minimo, hasta: r0, color: "var(--plate-d)", op: 0.13 }, { desde: r0, hasta: r1, color: "var(--plate-a)", op: 0.18 }]
    };
  } else if (vista === "puntos") {
    const max = redondo(Math.max(160, maxV));
    escala = { min: 0, max, anillos: [50, 100, 150, ...(max > 170 ? [max] : [])] };
  } else {
    const max = redondo(Math.max(10, maxV));
    escala = { min: 0, max, anillos: [max / 4, max / 2, (3 * max) / 4, max], etiquetas: [max / 2, max] };
  }

  // Volumen bajo (siempre por grupo): muy poco (< mínimo) y "funciona" (mínimo a rango).
  let bajo = null;
  if (vista === "volumen") {
    const mapa = yo.sub?.volumen || yo.volumen || new Map();
    const lista = (grupos.length ? grupos : todos).filter((g) => mapa.has(g.id)).map((g) => ({ g, x: mapa.get(g.id) }));
    bajo = {
      muyPoco: lista.filter(({ x }) => x.porSemana < volumen.minimo),
      funciona: lista.filter(({ x }) => x.porSemana >= volumen.minimo && x.porSemana < r0)
    };
  }

  /** Detalle de un eje o de una fila de grupo de la tabla (vista simple). */
  const detalleDe = (id) => {
    const e = ejes.find((g) => g.id === id);
    if (e) { const c = valor(yo, id, modo === "ambos" ? "estimado" : modo); return c ? { nombre: e.nombre || e.id, c } : null; }
    for (const f of filas) {
      const h = f.hijos.find((x) => x.id === id);
      if (h) { const c = valor(yo, id, modo === "ambos" ? "estimado" : modo, true); return c ? { nombre: h.nombre, c } : null; }
    }
    return null;
  };
  return { vista, modo, ejes, conDatos, series, filas, escala, bajo, detalleDe, valorYo: (g) => valor(yo, g, modo === "ambos" ? "estimado" : modo) };
}

/** Siguiente número "redondo" (1, 2, 2,5, 5 × 10^n) mayor o igual que v. */
function redondo(v) {
  if (!(v > 0)) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v - 1e-9) return k * p;
  return 10 * p;
}

const etiquetaAnillo = (vista, v) => (vista === "progreso" ? pct(v) : ent(v));

/** SVG del gráfico. */
function graficoSVG(md) {
  const W = 360, H = 330, cx = 180, cy = 165, R = 100;
  const { min, max } = md.escala;
  const n = md.ejes.length;
  const ang = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const rad = (v) => (R * (Math.max(min, Math.min(max, v)) - min)) / (max - min || 1);
  const pt = (i, r) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];
  const xy = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const anillo = (r) => md.ejes.map((_, i) => xy(pt(i, r))).join(" ");
  let s = "";
  // zonas del volumen (mínimo → rango, y el rango recomendado)
  for (const z of md.escala.zonas || []) {
    if (!(z.hasta > z.desde)) continue;
    s += `<path d="M${anillo(rad(z.hasta)).split(" ").join(" L")} Z M${anillo(rad(z.desde)).split(" ").reverse().join(" L")} Z" fill="${z.color}" fill-opacity="${z.op}" fill-rule="evenodd"/>`;
  }
  for (const v of md.escala.anillos) {
    const cero = md.escala.cero && v === 0;
    s += `<polygon points="${anillo(rad(v))}" fill="none" stroke="${cero ? "var(--ink)" : "var(--line)"}" stroke-width="${cero ? 1.4 : 1}"${cero ? ' stroke-dasharray="3 3"' : ""}/>`;
  }
  md.ejes.forEach((_, i) => { const [x2, y2] = pt(i, R); s += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--line)" stroke-width="1"/>`; });
  // valores de los anillos (sobre el primer eje, hacia arriba)
  for (const v of md.escala.etiquetas || md.escala.anillos) {
    const [x, y] = pt(0, rad(v));
    s += `<text x="${(x + 4).toFixed(1)}" y="${(y - 3).toFixed(1)}" font-size="9.5" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(etiquetaAnillo(md.vista, v))}</text>`;
  }
  // polígonos (los demás debajo, el propio encima). Un eje sin valor va al centro, sin punto.
  [...md.series].reverse().forEach((se, k) => {
    const propio = k === md.series.length - 1;
    const pts = md.ejes.map((g, i) => { const c = se.valor(g.id); return pt(i, c && c.v != null ? rad(c.v) : rad(min)); });
    s += `<polygon points="${pts.map(xy).join(" ")}" fill="${se.color}" fill-opacity="${propio ? 0.14 : 0.04}" stroke="${se.color}" stroke-width="${propio ? 2.4 : 2}" stroke-linejoin="round"${se.dash ? ` stroke-dasharray="${se.dash}" stroke-linecap="round"` : ""}/>`;
    md.ejes.forEach((g, i) => { const c = se.valor(g.id); if (c && c.v != null) s += `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="${propio ? 3.2 : 2.6}" fill="${propio ? se.color : "var(--surface)"}" stroke="${se.color}" stroke-width="1.6"/>`; });
  });
  // ejes tocables: etiqueta (en una o dos líneas) y zona de toque
  md.ejes.forEach((g, i) => {
    const [x, y] = pt(i, R + 14);
    const c = Math.cos(ang(i));
    const anchor = Math.abs(c) < 0.3 ? "middle" : c > 0 ? "start" : "end";
    const nombre = String(g.nombre || g.id);
    const palabras = nombre.split(" ");
    const lineas = palabras.length > 1 && nombre.length > 9 ? [palabras[0], palabras.slice(1).join(" ")] : [nombre];
    const sen = Math.sin(ang(i));
    const y0 = y + (sen > 0.3 ? 8 : sen < -0.3 ? -4 - 12 * (lineas.length - 1) : 4 - 6 * (lineas.length - 1));
    const [hx, hy] = pt(i, R);
    s += `<g class="ar-eje" data-eje="${esc(g.id)}"><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="16" fill="transparent"/>` +
      `<text x="${x.toFixed(1)}" y="${y0.toFixed(1)}" text-anchor="${anchor}" font-size="11.5" font-family="IBM Plex Sans, sans-serif" fill="var(--ink)">` +
      lineas.map((l, k) => `<tspan x="${x.toFixed(1)}" dy="${k ? 12 : 0}">${esc(l)}</tspan>`).join("") + `</text></g>`;
  });
  const resumen = md.filas.map((f) => `${f.nombre}: ${f.celdas[0] ? (f.celdas[0].vacio ? "sin ejercicios para comparar" : f.celdas[0].texto) : "sin datos"}`).join("; ");
  return `<svg class="ar-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Gráfico de araña. ${resumen}`)}">${s}</svg>`;
}

function leyendaHTML(md) {
  if (md.series.length < 2) return "";
  return `<ul class="ar-ley">${md.series.map((se) =>
    `<li><svg viewBox="0 0 30 10" width="30" height="10" aria-hidden="true"><line x1="1" y1="5" x2="29" y2="5" stroke="${se.color}" stroke-width="2.4"${se.dash ? ` stroke-dasharray="${se.dash}" stroke-linecap="round"` : ""}/></svg>${esc(se.nombre)}<span class="sr"> (${esc(se.linea || "")})</span></li>`).join("")}</ul>`;
}

const tituloValor = { kg: "Kg", progreso: "Cambio", volumen: "Series/sem.", ranking: "Ranking", puntos: "Puntos" };

/** Texto de una celda: valor, línea pequeña ("en press de banca con barra") y, en Progreso, una línea por ejercicio. */
function celdaHTML(c, conLineas) {
  if (!c) return "—";
  if (c.vacio) return `<span class="small">Sin ejercicios para comparar todavía</span>`;
  return `<span class="ar-num">${esc(c.texto)}</span>${c.sub ? `<span class="small ar-sub">${esc(c.sub)}</span>` : ""}` +
    (conLineas && c.lineas?.length ? `<span class="ar-lineas">${c.lineas.map((l) => `<span class="small">${esc(l)}</span>`).join("")}</span>` : "");
}

function tablaHTML(md, simple) {
  const varias = md.series.length > 1;
  const conLineas = md.vista === "progreso";
  const conDe = md.vista !== "volumen"; // el volumen no sale de un ejercicio
  const cab = varias ? md.series.map((s) => `<th scope="col">${esc(s.nombre)}</th>`).join("") : `<th scope="col">${tituloValor[md.vista]}</th>${conDe ? `<th scope="col">De</th>` : ""}`;
  // Las líneas por ejercicio (Progreso) van en la fila más detallada: la del grupo
  // (o la de la región, si no tiene filas de grupo debajo).
  const fila = (f, hijo) => {
    const lineas = conLineas && !f.hijos?.length;
    const celdas = varias
      ? f.celdas.map((c) => `<td class="nw">${celdaHTML(c, false)}</td>`).join("")
      : `<td class="ar-val"${f.celdas[0]?.vacio && conDe ? ` colspan="2"` : ""}>${celdaHTML(f.celdas[0], lineas)}</td>${f.celdas[0]?.vacio || !conDe ? "" : `<td>${esc(f.celdas[0]?.fuente || "")}</td>`}`;
    return `<tr${hijo ? ` class="ar-hijo"` : simple ? ` class="ar-region"` : ""}><th scope="row"><button class="enlace" type="button" data-eje="${esc(f.id)}">${esc(f.nombre)}</button></th>${celdas}</tr>`;
  };
  const filas = md.filas.map((f) => fila(f, false) + f.hijos.map((h) => fila(h, true)).join("")).join("");
  return `<table class="det-tabla ar-tabla"><caption class="sr">Valores del gráfico</caption>
      <thead><tr><th scope="col">${simple ? "Región" : "Grupo"}</th>${cab}</tr></thead><tbody>${filas}</tbody></table>`;
}

/** Explicación de una línea debajo del selector. */
function explicacion(vista, { modo, base, semanas, sinSexo }) {
  if (vista === "kg") {
    if (modo === "estimado") return "Cuánto levantarías en 1 repetición del ejercicio de referencia de cada grupo (por ejemplo, press de banca con barra), calculado con tus series. Es una estimación.";
    if (modo === "ambos") return `Línea llena: 1RM estimado en el ejercicio de referencia. Punteada: la serie más pesada que anotaste. Últimas ${semanas} semanas.`;
    return `La serie más pesada que anotaste en los ejercicios de cada grupo (con la barra o la máquina; en mancuernas, las dos), en las últimas ${semanas} semanas.`;
  }
  if (vista === "progreso") {
    const que = modo === "estimado" ? "su mejor 1RM estimado" : "su serie más pesada";
    return base === "8sem"
      ? `Cada ejercicio comparado solo consigo mismo (${que}): últimas 4 semanas frente a las 4 anteriores. El grupo es el promedio de sus ejercicios. La línea punteada es el 0 %.`
      : `Cada ejercicio comparado solo consigo mismo (${que}): últimas 4 semanas frente a tus primeras 4 semanas con ese ejercicio. El grupo es el promedio de sus ejercicios. La línea punteada es el 0 %.`;
  }
  if (vista === "volumen") return "Series por semana (promedio de 4 semanas). Las series donde el músculo ayuda (por ejemplo, el tríceps en un press) cuentan como media.";
  if (vista === "ranking") return "Tu 1RM estimado frente al más alto del grupo en cada eje (100 = el más alto).";
  return `100 = nivel intermedio para tu peso corporal${sinSexo ? "" : " y tu sexo"}. Anillos en 50, 100 y 150.`;
}

/** Vistas que se ofrecen: Kg con config/fuerza; Ranking con grupo y config/fuerza; Progreso, Volumen y Puntos siempre. */
export function vistasDisponibles({ conGrupo, hayFuerza }) {
  return VISTAS.filter((v) => (v.id !== "kg" || hayFuerza) && (v.id !== "ranking" || (conGrupo && hayFuerza)));
}

/** La vista elegida si se ofrece; si no, la primera disponible. */
export function vistaEfectiva(vista, op) {
  const vs = vistasDisponibles(op);
  return vs.some((v) => v.id === vista) ? vista : vs[0].id;
}

/** Aviso de registros que parecen un error (H11.1), arriba de Fuerza. */
function dudososHTML(lista) {
  if (!lista?.length) return "";
  const n = lista.length;
  const items = lista.map((d) => `<li class="dud-item">
      <span>${esc(d.nombre)} · ${esc(d.serie)} · ${esc(fechaCorta(d.fecha))}</span>
      <button class="enlace" type="button" data-accion="dud-revisar" data-id="${esc(d.id)}" aria-expanded="${!!d.abierto}">Revisar</button>
      ${d.abierto ? `<div class="btns dud-ops">
        <button class="btn" type="button" data-accion="dud-corregir" data-id="${esc(d.id)}">Corregir</button>
        <button class="btn" type="button" data-accion="cambiar-ej" data-id="${esc(d.id)}">Cambiar ejercicio</button>
        <button class="btn" type="button" data-accion="dud-ok" data-id="${esc(d.id)}">Es correcto</button>
      </div>
      <p class="small dud-ayuda">Corregir abre ese día para cambiar el peso. Si el ejercicio quedó mal asignado, cámbialo. Si el peso es real, marca "Es correcto" y se vuelve a contar.</p>` : ""}
    </li>`).join("");
  return `<div class="panel dudosos" role="status">
      <p><b>${n === 1 ? "1 registro parece un error y no se cuenta:" : `${n} registros parecen un error y no se cuentan:`}</b></p>
      <ul class="dud-lista">${items}</ul>
    </div>`;
}

/** Botón y filas de chips (dentro del desplegable "Elegir músculos"). */
function chipsHTML(md, { abierto, simple, regiones }) {
  const visibles = md.ejes.length;
  const enEje = (id) => md.ejes.some((e) => e.id === id);
  const chip = (g) => {
    const on = enEje(g.id);
    return `<button class="chip-f" type="button" data-achip="${esc(g.id)}" aria-pressed="${on}"${on && visibles <= MIN_EJES ? " disabled" : ""}>${esc(g.nombre || g.id)}</button>`;
  };
  let cuerpo;
  const datos = new Set(md.conDatos.map((g) => g.id));
  if (!simple && regiones?.length) {
    cuerpo = regiones.map((r) => {
      const gs = md.conDatos.filter((g) => r.grupos.includes(g.id));
      if (!gs.length) return "";
      const on = gs.filter((g) => enEje(g.id)).length;
      const todos = on === gs.length;
      const bloq = todos && visibles - on < MIN_EJES;
      return `<div class="ar-fila"><button class="enlace ar-reg" type="button" data-aregion="${esc(r.id)}" data-grupos="${esc(gs.map((g) => g.id).join(","))}" aria-pressed="${todos}"${bloq ? " disabled" : ""}
          aria-label="${esc(`${r.nombre}: ${todos ? "quitar" : "poner"} toda la región`)}">${esc(r.nombre)}</button>
        <div class="chips ar-chips">${gs.map(chip).join("")}</div></div>`;
    }).join("");
  } else {
    cuerpo = `<div class="chips ar-chips">${md.conDatos.filter((g) => datos.has(g.id)).map(chip).join("")}</div>`;
  }
  return `<div class="ar-elegir">
      <button class="btn quiet ar-toggle" type="button" data-accion="ar-chips" aria-expanded="${!!abierto}" aria-controls="ar-chips-c">Elegir ${simple ? "regiones" : "músculos"} · ${visibles} de ${md.conDatos.length} <span aria-hidden="true">${abierto ? "▴" : "▾"}</span></button>
      <div id="ar-chips-c" class="ar-chips-c"${abierto ? "" : " hidden"}>
        <p class="small">Mínimo ${MIN_EJES} en el gráfico.${!simple && regiones?.length ? " Toca el nombre de una región para poner o quitar todos sus músculos." : ""}</p>
        ${cuerpo}
      </div>
    </div>`;
}

/**
 * HTML de la vista Fuerza.
 * @param {object} op
 * @param {object} op.estado     {vista, nivel, kgModo, progModo, base, comparar, eje, chipsAbiertos}
 * @param {boolean} op.conGrupo  la persona tiene grupo (Ranking y "Comparar")
 * @param {object|null} op.md    de modeloArana() (null en Puntos sin datos de puntos o sin peso)
 * @param {number} op.semanas    semanas de la ventana de fuerza
 * @param {boolean} op.hayFuerza existe config/fuerza
 * @param {boolean} op.hayPuntos existe el bloque puntos
 * @param {boolean} [op.hayRegiones] hay regiones: se ofrece Simple / Detallada
 * @param {Array} [op.regiones]  de regionesDe() (filas de chips en la vista detallada)
 * @param {{minimo, rango}} [op.volumen]
 * @param {boolean} [op.esAdmin]
 * @param {Array} [op.dudosos]   registros propios que parecen un error: [{id, nombre, serie, fecha, abierto}]
 * @param {object} [op.puntos]   {sinPeso, sinSexo, pesoViejo, peso: {kg, semana}, noComparten: number}
 */
export function fuerzaHTML({ estado, conGrupo, md, semanas, hayFuerza, hayPuntos, hayRegiones = false, regiones = [],
  volumen = { minimo: 4, rango: [10, 20] }, esAdmin = false, dudosos = [], puntos = {} }) {
  const vistas = vistasDisponibles({ conGrupo, hayFuerza });
  const vista = vistaEfectiva(estado.vista, { conGrupo, hayFuerza });
  const comparar = conGrupo && !!estado.comparar;
  const simple = hayRegiones && estado.nivel === "simple";
  const sel = `<div class="chips ar-vistas" role="group" aria-label="Qué mostrar">${vistas.map((v) =>
    `<button class="chip-f" type="button" data-av="${v.id}" aria-pressed="${v.id === vista}">${esc(v.txt)}</button>`).join("")}</div>`;
  const seg = (attr, ops, actual, etiqueta, clase = "") => `<div class="seg ar-seg${clase}" role="group" aria-label="${esc(etiqueta)}">${ops.map(([k, t]) =>
    `<button class="segb" type="button" ${attr}="${k}" aria-pressed="${k === actual}">${esc(t)}</button>`).join("")}</div>`;
  const nivel = hayRegiones ? seg("data-anivel", [["simple", "Simple"], ["detallada", "Detallada"]], simple ? "simple" : "detallada", "Cuánto detalle", " ar-nivel") : "";
  const kgModo = comparar && estado.kgModo === "ambos" ? "maximo" : estado.kgModo;
  let sub = "";
  if (vista === "kg") {
    const ops = [["maximo", "Peso máximo"], ["estimado", "1RM estimado"], ...(comparar ? [] : [["ambos", "Ambos"]])];
    sub = seg("data-akg", ops, kgModo, "Peso máximo o 1RM estimado");
  } else if (vista === "progreso") {
    sub = seg("data-aprog", [["maximo", "Peso máximo"], ["estimado", "1RM estimado"]], estado.progModo, "Qué comparar") +
      seg("data-abase", [["inicio", "Desde el inicio"], ["8sem", "Últimas 8 semanas"]], estado.base, "Comparar con");
  }
  const comp = conGrupo
    ? `<label class="eq toggle ar-comp"><input type="checkbox" id="ar-comp"${comparar ? " checked" : ""}> <span>Comparar con el grupo</span></label>`
    : "";
  const modo = vista === "progreso" ? estado.progModo : kgModo;
  const cabeza = `${dudososHTML(dudosos)}<section class="arana" aria-labelledby="ar-t">
      <h3 class="sect" id="ar-t">Fuerza por ${simple ? "región del cuerpo" : "grupo muscular"}</h3>
      ${sel}
      ${nivel}
      <p class="small ar-exp">${esc(explicacion(vista, { modo, base: estado.base, semanas, sinSexo: puntos.sinSexo }))}</p>
      ${sub}${comp}`;
  const pie = `<p class="small ar-aviso">${AVISO}</p></section>`;

  if (vista === "puntos" && !hayPuntos) {
    return cabeza + `<div class="panel ar-vacio"><p>Los puntos de fuerza todavía no están disponibles.</p>
        ${esAdmin ? `<p class="small">Vuelve a cargar los datos en <a href="admin.html">Administración</a>.</p>` : ""}</div>` + pie;
  }
  if (vista === "puntos" && puntos.sinPeso) {
    return cabeza + `<div class="panel ar-vacio"><p>Anota tu peso para ver tus puntos de fuerza.</p>
        <div class="btns"><button class="btn" type="button" data-accion="ir-perfil">Ir a Ajustes → Mi perfil</button></div></div>` + pie;
  }
  const notas = [];
  if (vista === "puntos") {
    if (puntos.peso) notas.push(`Con tu peso ${puntos.peso.semana ? "promedio de esta semana" : "anotado"}: ${f1(puntos.peso.kg)} kg.`);
    if (puntos.pesoViejo) notas.push("Tu último peso tiene más de 8 semanas: actualízalo en Ajustes → Mi perfil.");
    if (puntos.sinSexo) notas.push("Sin sexo indicado: se usa el promedio de las referencias de hombre y mujer.");
    if (comparar) notas.push(puntos.noComparten ? "Solo se ven los puntos de quien los comparte (Ajustes → Grupo)." : "Cada uno decide si comparte sus puntos (Ajustes → Grupo).");
  }
  const notasHTML = notas.length ? `<p class="small ar-notas">${notas.map(esc).join(" ")}</p>` : "";

  const que = simple ? "regiones del cuerpo" : "grupos musculares";
  if (!md || md.conDatos.length < MIN_EJES) {
    const lista = md?.conDatos?.length
      ? `<ul class="ar-lista">${md.conDatos.map((g) => { const c = md.valorYo(g.id); return `<li><b>${esc(g.nombre || g.id)}</b>: ${c.vacio ? "sin ejercicios para comparar todavía" : esc(c.texto)}${c.fuente ? ` <span class="small">· ${esc(c.fuente)}</span>` : ""}</li>`; }).join("")}</ul>`
      : "";
    const sinNada = vista === "volumen"
      ? "Anota series en ejercicios de distintos grupos musculares para verlos aquí."
      : "Anota series con peso en ejercicios de distintos grupos musculares para verlos aquí.";
    return cabeza + notasHTML + `<div class="panel ar-vacio"><p>Necesitas datos de al menos ${MIN_EJES} ${que}.</p>${lista || `<p class="small">${sinNada}</p>`}</div>` + pie;
  }

  const det = estado.eje ? md.detalleDe(estado.eje) : null;
  const verReg = det?.c?.registro
    ? ` <button class="enlace ar-ver" type="button" data-accion="ver-registro" data-fecha="${esc(det.c.registro.fecha)}" data-dia="${esc(det.c.registro.diaId || "")}" data-rutina="${esc(det.c.registro.rutinaId || "")}">Ver registro</button>`
    : "";
  const detalle = `<p class="small ar-det" aria-live="polite">${det ? `<b>${esc(det.nombre)}</b>: ${esc(det.c.detalle)}${verReg}` : "Toca un eje o una fila para ver de dónde sale el valor."}</p>`;
  let bajo = "";
  if (md.bajo) {
    const lista = (l) => l.map(({ g, x }) => `${esc(g.nombre || g.id)} ${esc(f1(x.porSemana))}`).join(" · ");
    const [r0, r1] = volumen.rango;
    if (md.bajo.muyPoco.length) bajo += `<p class="small ar-bajo">Menos de ${f1(volumen.minimo)} series (muy poco): ${lista(md.bajo.muyPoco)}</p>`;
    if (md.bajo.funciona.length) bajo += `<p class="small ar-medio">Entre ${f1(volumen.minimo)} y ${f1(r0)} (funciona, el rango de ${f1(r0)}–${f1(r1)} es lo recomendado para crecer): ${lista(md.bajo.funciona)}</p>`;
  }
  return cabeza + notasHTML +
    `<figure class="ar-fig">${graficoSVG(md)}</figure>${leyendaHTML(md)}${detalle}${bajo}
      ${chipsHTML(md, { abierto: estado.chipsAbiertos, simple, regiones })}
      ${tablaHTML(md, simple)}` + pie;
}
