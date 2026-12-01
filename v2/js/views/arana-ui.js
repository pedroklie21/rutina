// Progreso → Fuerza (H11, F-17): gráfico de araña por grupo muscular.
// Funciones puras: reciben los datos (de fuerza-grupos.js) y devuelven HTML.
// SVG propio, sin librerías. Los grupos salen de config/musculos (en su orden)
// y los nombres de los ejercicios de la librería: aquí no hay texto de la rutina.
// Todo son estimaciones: se muestran así, sin prometer exactitud.
import { esc } from "../util.js";
import { fkg } from "../registro.js";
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
const VOL_MIN = 10, VOL_MAX = 20;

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

/**
 * Arma lo que se dibuja: ejes, polígonos, filas de la tabla y escala.
 * @param {object} op
 * @param {string} op.vista        "kg" | "progreso" | "volumen" | "ranking" | "puntos"
 * @param {string} op.kgModo       "estimado" | "real" | "ambos"
 * @param {boolean} op.comparar    superponer a los demás miembros
 * @param {Array<{id, nombre}>} op.grupos  config/musculos.grupos (orden de los ejes)
 * @param {Set<string>} op.ocultos grupos quitados con los chips
 * @param {Array} op.miembros      [{uid, nombre, esYo, fuerza, progreso, volumen, puntos}] (el propio primero)
 *   fuerza: Map de fuerzaPorGrupo; progreso: Map de progresoPorGrupo (con la base elegida);
 *   volumen: Map de volumenPorGrupo; puntos: Map grupo → {puntos, nivel, aprox, ejercicioId, kgEq, puntosEjercicio} o null
 * @param {(id: string) => {nombre, unidad, ancla}} op.ej  nombre del ejercicio, unidad anotada ("kg" / "kg c/u")
 *   y nombre del ancla de su familia (null si es el ancla)
 * @param {number} [op.multiplicador] (id) → 1 o 2
 */
export function modeloArana({ vista, kgModo = "estimado", comparar = false, grupos, ocultos = new Set(), miembros, ej, multiplicador = () => 1 }) {
  const yo = miembros.find((m) => m.esYo) || miembros[0];
  const modo = comparar && kgModo === "ambos" ? "estimado" : kgModo;
  const rk = vista === "ranking" ? rankingGrupo(new Map(miembros.map((m) => [m.uid, new Map([...(m.fuerza || new Map())].map(([g, x]) => [g, x.kgEstimado]))]))) : null;

  /** {v, aprox, texto, fuente, detalle} de un miembro en un grupo (o null). */
  const valor = (m, g, sub = modo) => {
    if (vista === "kg") {
      const x = m.fuerza?.get(g);
      if (!x) return null;
      const e = ej(x.ejercicioId);
      if (sub === "real") {
        if (!(x.kgReal > 0)) return null;
        const s = x.serieReal;
        const ambas = multiplicador(x.ejercicioId) === 2 ? ", contando las dos" : "";
        return { v: x.kgReal, aprox: false, texto: `${ent(x.kgReal)} kg`, fuente: e.nombre,
          detalle: `${e.nombre} · ${fkg(s.kg)} ${e.unidad} × ${s.reps} → ${fkg(x.kgReal)} kg (serie más pesada${ambas})` };
      }
      const s = x.serie;
      const que = e.ancla ? `1RM estimado en ${minus(e.ancla)}` : "1RM estimado";
      return { v: x.kgEstimado, aprox: x.aprox, texto: `${x.aprox ? "≈ " : ""}${ent(x.kgEstimado)} kg`, fuente: e.nombre,
        detalle: `${e.nombre} · ${s ? `${fkg(s.kg)} ${e.unidad} × ${s.reps}` : ""} → ≈ ${ent(x.kgEstimado)} kg (${que})${x.aprox ? " · con datos de adaptación o descarga" : ""}` };
    }
    if (vista === "progreso") {
      const x = m.progreso?.get(g);
      if (!x) return null;
      const e = ej(x.ejercicioId);
      return { v: x.pct, aprox: x.aprox, texto: `${x.aprox ? "≈ " : ""}${pct(x.pct)}`, fuente: e.nombre,
        detalle: `≈ ${ent(x.base)} kg → ≈ ${ent(x.reciente)} kg de 1RM estimado (${pct(x.pct)}) · ahora con ${minus(e.nombre)}` };
    }
    if (vista === "volumen") {
      const x = m.volumen?.get(g);
      if (!x) return null;
      return { v: x.porSemana, aprox: false, texto: `${f1(x.porSemana)}`, fuente: "",
        detalle: `${f1(x.porSemana)} series directas por semana (promedio de 4 semanas; ${x.total} en total)` };
    }
    if (vista === "ranking") {
      const v = rk?.get(m.uid)?.get(g);
      if (v == null) return null;
      const x = m.fuerza.get(g);
      let lider = null;
      for (const o of miembros) { const y = o.fuerza?.get(g); if (y && (!lider || y.kgEstimado > lider.kg)) lider = { kg: y.kgEstimado, nombre: o.esYo ? "tú" : o.nombre }; }
      return { v, aprox: x.aprox, texto: ent(v), fuente: ej(x.ejercicioId).nombre,
        detalle: `≈ ${ent(x.kgEstimado)} kg con ${minus(ej(x.ejercicioId).nombre)}; el más alto del grupo: ≈ ${ent(lider.kg)} kg (${lider.nombre})` };
    }
    // puntos
    const x = m.puntos?.get(g);
    if (!x) return null;
    const nivel = x.nivel?.nombre ? ` · ${x.nivel.nombre}` : "";
    if (!x.ejercicioId) return { v: x.puntos, aprox: false, texto: ent(x.puntos), fuente: "", detalle: `${ent(x.puntos)} puntos${nivel}` };
    const e = ej(x.ejercicioId);
    return { v: x.puntos, aprox: x.aprox, texto: `${x.aprox ? "≈ " : ""}${ent(x.puntos)}`, fuente: e.nombre,
      detalle: `${e.nombre} · ≈ ${ent(x.kgEq)} kg (1RM estimado) → ${ent(x.puntosEjercicio)} puntos · grupo: ${ent(x.puntos)}${nivel}` };
  };

  // Ejes = los grupos (en su orden) con datos propios en esta vista.
  const conDatos = grupos.filter((g) => valor(yo, g.id, modo === "ambos" ? "estimado" : modo));
  const visibles = conDatos.filter((g) => !ocultos.has(g.id));
  const ejes = visibles.length >= MIN_EJES ? visibles : conDatos; // nunca menos de 3 si se puede

  // Polígonos.
  let series;
  if (vista === "kg" && modo === "ambos") {
    series = [
      { clave: "est", nombre: "Estimado", ...ESTILOS[0], valor: (g) => valor(yo, g, "estimado") },
      { clave: "real", nombre: "Real", color: ESTILOS[0].color, dash: PUNTEADA, linea: "línea punteada", valor: (g) => valor(yo, g, "real") }
    ];
  } else {
    const lista = comparar ? miembros : [yo];
    series = lista.map((m, i) => ({ clave: m.uid, nombre: m.esYo ? "Tú" : m.nombre, ...ESTILOS[i % ESTILOS.length], valor: (g) => valor(m, g) }));
  }
  const filas = ejes.map((g) => ({ id: g.id, nombre: g.nombre || g.id, celdas: series.map((s) => s.valor(g.id)) }));

  // Escala.
  const vals = filas.flatMap((f) => f.celdas.filter(Boolean).map((c) => c.v));
  const maxV = vals.length ? Math.max(...vals) : 0, minV = vals.length ? Math.min(...vals) : 0;
  let escala;
  if (vista === "ranking") escala = { min: 0, max: 100, anillos: [25, 50, 75, 100] };
  else if (vista === "progreso") {
    // El 0 % nunca queda en el centro: así se ve qué grupos bajaron.
    const max = redondo(Math.max(5, maxV)), min = minV < 0 ? -redondo(-minV) : -max / 4;
    escala = { min, max, anillos: [...new Set([min, 0, max / 2, max])], etiquetas: [0, max / 2, max, ...(minV < 0 ? [min] : [])], cero: true };
  } else if (vista === "volumen") {
    const max = redondo(Math.max(VOL_MAX + 4, maxV));
    escala = { min: 0, max, anillos: [VOL_MIN, VOL_MAX, max], zona: [VOL_MIN, VOL_MAX] };
  } else if (vista === "puntos") {
    const max = redondo(Math.max(160, maxV));
    escala = { min: 0, max, anillos: [50, 100, 150, ...(max > 170 ? [max] : [])] };
  } else {
    const max = redondo(Math.max(10, maxV));
    escala = { min: 0, max, anillos: [max / 4, max / 2, (3 * max) / 4, max], etiquetas: [max / 2, max] };
  }

  const debajo10 = vista === "volumen"
    ? conDatos.map((g) => ({ g, x: yo.volumen.get(g.id) })).filter(({ x }) => x.porSemana < VOL_MIN)
    : [];
  return { vista, modo, ejes, conDatos, series, filas, escala, debajo10, valorYo: (g) => valor(yo, g, modo === "ambos" ? "estimado" : modo) };
}

/** Siguiente número "redondo" (1, 2, 2,5, 5 × 10^n) mayor o igual que v. */
function redondo(v) {
  if (!(v > 0)) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v - 1e-9) return k * p;
  return 10 * p;
}

const etiquetaAnillo = (vista, v) => (vista === "progreso" ? pct(v) : vista === "volumen" ? ent(v) : ent(v));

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
  // zona 10–20 del volumen
  if (md.escala.zona) {
    const [a, b] = md.escala.zona;
    s += `<path d="M${anillo(rad(b)).split(" ").join(" L")} Z M${anillo(rad(a)).split(" ").reverse().join(" L")} Z" fill="var(--plate-a)" fill-opacity=".16" fill-rule="evenodd"/>`;
  }
  for (const v of md.escala.anillos) {
    const cero = md.escala.cero && v === 0;
    s += `<polygon points="${anillo(rad(v))}" fill="none" stroke="${cero ? "var(--ink)" : "var(--line)"}" stroke-width="${cero ? 1.4 : 1}"${cero ? ' stroke-dasharray="3 3"' : ""}/>`;
  }
  md.ejes.forEach((_, i) => { s += `<line x1="${cx}" y1="${cy}" x2="${xy(pt(i, R)).split(",")[0]}" y2="${xy(pt(i, R)).split(",")[1]}" stroke="var(--line)" stroke-width="1"/>`; });
  // valores de los anillos (sobre el primer eje, hacia arriba)
  for (const v of md.escala.etiquetas || md.escala.anillos) {
    const [x, y] = pt(0, rad(v));
    s += `<text x="${(x + 4).toFixed(1)}" y="${(y - 3).toFixed(1)}" font-size="9.5" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${esc(etiquetaAnillo(md.vista, v))}</text>`;
  }
  // polígonos (los demás debajo, el propio encima)
  [...md.series].reverse().forEach((se, k) => {
    const propio = k === md.series.length - 1;
    const pts = md.ejes.map((g, i) => { const c = se.valor(g.id); return pt(i, c ? rad(c.v) : rad(min)); });
    s += `<polygon points="${pts.map(xy).join(" ")}" fill="${se.color}" fill-opacity="${propio ? 0.14 : 0.04}" stroke="${se.color}" stroke-width="${propio ? 2.4 : 2}" stroke-linejoin="round"${se.dash ? ` stroke-dasharray="${se.dash}" stroke-linecap="round"` : ""}/>`;
    md.ejes.forEach((g, i) => { if (se.valor(g.id)) s += `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="${propio ? 3.2 : 2.6}" fill="${propio ? se.color : "var(--surface)"}" stroke="${se.color}" stroke-width="1.6"/>`; });
  });
  // ejes tocables: etiqueta (en una o dos líneas) y zona de toque
  md.ejes.forEach((g, i) => {
    const [x, y] = pt(i, R + 14);
    const c = Math.cos(ang(i));
    const anchor = Math.abs(c) < 0.3 ? "middle" : c > 0 ? "start" : "end";
    const palabras = String(g.nombre || g.id).split(" ");
    const lineas = palabras.length > 1 && g.nombre.length > 9 ? [palabras[0], palabras.slice(1).join(" ")] : [g.nombre || g.id];
    const sen = Math.sin(ang(i));
    const y0 = y + (sen > 0.3 ? 8 : sen < -0.3 ? -4 - 12 * (lineas.length - 1) : 4 - 6 * (lineas.length - 1));
    const [hx, hy] = pt(i, R);
    s += `<g class="ar-eje" data-eje="${esc(g.id)}"><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="16" fill="transparent"/>` +
      `<text x="${x.toFixed(1)}" y="${y0.toFixed(1)}" text-anchor="${anchor}" font-size="11.5" font-family="IBM Plex Sans, sans-serif" fill="var(--ink)">` +
      lineas.map((l, k) => `<tspan x="${x.toFixed(1)}" dy="${k ? 12 : 0}">${esc(l)}</tspan>`).join("") + `</text></g>`;
  });
  const resumen = md.filas.map((f) => `${f.nombre}: ${f.celdas[0]?.texto ?? "sin datos"}`).join("; ");
  return `<svg class="ar-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Gráfico de araña. ${resumen}`)}">${s}</svg>`;
}

function leyendaHTML(md) {
  if (md.series.length < 2) return "";
  return `<ul class="ar-ley">${md.series.map((se) =>
    `<li><svg viewBox="0 0 30 10" width="30" height="10" aria-hidden="true"><line x1="1" y1="5" x2="29" y2="5" stroke="${se.color}" stroke-width="2.4"${se.dash ? ` stroke-dasharray="${se.dash}" stroke-linecap="round"` : ""}/></svg>${esc(se.nombre)}<span class="sr"> (${esc(se.linea || "")})</span></li>`).join("")}</ul>`;
}

const tituloValor = { kg: "Kg", progreso: "Cambio", volumen: "Series/sem.", ranking: "Ranking", puntos: "Puntos" };

function tablaHTML(md) {
  const varias = md.series.length > 1;
  const cab = varias ? md.series.map((s) => `<th scope="col">${esc(s.nombre)}</th>`).join("") : `<th scope="col">${tituloValor[md.vista]}</th><th scope="col">De</th>`;
  const filas = md.filas.map((f) => {
    const celdas = varias
      ? f.celdas.map((c) => `<td class="nw">${c ? esc(c.texto) : "—"}</td>`).join("")
      : `<td class="nw">${f.celdas[0] ? esc(f.celdas[0].texto) : "—"}</td><td>${esc(f.celdas[0]?.fuente || "")}</td>`;
    return `<tr><th scope="row"><button class="enlace" type="button" data-eje="${esc(f.id)}">${esc(f.nombre)}</button></th>${celdas}</tr>`;
  }).join("");
  return `<table class="det-tabla ar-tabla"><caption class="sr">Valores del gráfico</caption>
      <thead><tr><th scope="col">Grupo</th>${cab}</tr></thead><tbody>${filas}</tbody></table>`;
}

/** Explicación de una línea debajo del selector. */
function explicacion(vista, { modo, base, semanas, sinSexo }) {
  if (vista === "kg") {
    if (modo === "real") return `La serie más pesada que anotaste (con la barra o la máquina) en el mismo ejercicio del que sale el estimado, en las últimas ${semanas} semanas.`;
    if (modo === "ambos") return `Línea llena: 1RM estimado. Punteada: la serie más pesada real del mismo ejercicio. Últimas ${semanas} semanas.`;
    return `Tu 1RM estimado (kg equivalentes) en el mejor ejercicio de cada grupo, en las últimas ${semanas} semanas.`;
  }
  if (vista === "progreso") return base === "8sem"
    ? "Cambio de tu 1RM estimado: últimas 4 semanas frente a las 4 anteriores (semanas 5 a 8 hacia atrás). La línea punteada es el 0 %."
    : "Cambio de tu 1RM estimado: últimas 4 semanas frente a tus primeras 4 semanas con datos de cada grupo. La línea punteada es el 0 %.";
  if (vista === "volumen") return `Series directas por semana (promedio de las últimas 4 semanas completas). La zona sombreada es la guía: de ${VOL_MIN} a ${VOL_MAX}.`;
  if (vista === "ranking") return "Tu 1RM estimado frente al más alto del grupo en cada eje (100 = el más alto).";
  return `100 = nivel intermedio para tu peso corporal${sinSexo ? "" : " y tu sexo"}. Anillos en 50, 100 y 150.`;
}

/** Vistas que se ofrecen: Ranking solo con grupo, Puntos solo con el bloque puntos; sin config/fuerza, solo Volumen. */
export function vistasDisponibles({ conGrupo, hayFuerza, hayPuntos }) {
  return VISTAS.filter((v) => (hayFuerza || v.id === "volumen") && (v.id !== "ranking" || conGrupo) && (v.id !== "puntos" || hayPuntos));
}

/** La vista elegida si se ofrece; si no, la primera disponible. */
export function vistaEfectiva(vista, op) {
  const vs = vistasDisponibles(op);
  return vs.some((v) => v.id === vista) ? vista : vs[0].id;
}

/**
 * HTML de la vista Fuerza.
 * @param {object} op
 * @param {object} op.estado     {vista, kgModo, base, comparar, eje}
 * @param {boolean} op.conGrupo  la persona tiene grupo (Ranking y "Comparar")
 * @param {object|null} op.md    de modeloArana() (null en Puntos sin peso o sin datos de puntos)
 * @param {Array} op.grupos      config/musculos.grupos
 * @param {Set} op.ocultos
 * @param {number} op.semanas    semanas de la ventana de fuerza
 * @param {boolean} op.hayFuerza existe config/fuerza
 * @param {boolean} op.hayPuntos existe el bloque puntos
 * @param {object} [op.puntos]   {sinPeso, sinSexo, pesoViejo, peso: {kg, semana}, noComparten: number}
 */
export function fuerzaHTML({ estado, conGrupo, md, ocultos, semanas, hayFuerza, hayPuntos, puntos = {} }) {
  const vistas = vistasDisponibles({ conGrupo, hayFuerza, hayPuntos });
  const vista = vistaEfectiva(estado.vista, { conGrupo, hayFuerza, hayPuntos });
  const comparar = conGrupo && !!estado.comparar;
  const sel = `<div class="chips ar-vistas" role="group" aria-label="Qué mostrar">${vistas.map((v) =>
    `<button class="chip-f" type="button" data-av="${v.id}" aria-pressed="${v.id === vista}">${esc(v.txt)}</button>`).join("")}</div>`;
  const seg = (attr, ops, actual, etiqueta) => `<div class="seg ar-seg" role="group" aria-label="${esc(etiqueta)}">${ops.map(([k, t]) =>
    `<button class="segb" type="button" ${attr}="${k}" aria-pressed="${k === actual}">${esc(t)}</button>`).join("")}</div>`;
  let sub = "";
  if (vista === "kg") {
    const ops = [["estimado", "Estimado"], ["real", "Real"], ...(comparar ? [] : [["ambos", "Ambos"]])];
    sub = seg("data-akg", ops, comparar && estado.kgModo === "ambos" ? "estimado" : estado.kgModo, "Kg estimados o reales");
  } else if (vista === "progreso") {
    sub = seg("data-abase", [["inicio", "Desde el inicio"], ["8sem", "Últimas 8 semanas"]], estado.base, "Comparar con");
  }
  const comp = conGrupo
    ? `<label class="eq toggle ar-comp"><input type="checkbox" id="ar-comp"${comparar ? " checked" : ""}> <span>Comparar con el grupo</span></label>`
    : "";
  const modo = comparar && estado.kgModo === "ambos" ? "estimado" : estado.kgModo;
  const cabeza = `<section class="arana" aria-labelledby="ar-t">
      <h3 class="sect" id="ar-t">Fuerza por grupo muscular</h3>
      ${sel}
      <p class="small ar-exp">${esc(explicacion(vista, { modo, base: estado.base, semanas, sinSexo: puntos.sinSexo }))}</p>
      ${sub}${comp}`;
  const pie = `<p class="small ar-aviso">${AVISO}</p></section>`;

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

  if (!md || md.conDatos.length < MIN_EJES) {
    const lista = md?.conDatos?.length
      ? `<ul class="ar-lista">${md.conDatos.map((g) => { const c = md.valorYo(g.id); return `<li><b>${esc(g.nombre || g.id)}</b>: ${esc(c.texto)}${c.fuente ? ` <span class="small">· ${esc(c.fuente)}</span>` : ""}</li>`; }).join("")}</ul>`
      : "";
    const sinNada = vista === "puntos" || vista === "kg" || vista === "progreso" || vista === "ranking"
      ? "Anota series con peso en ejercicios de distintos grupos musculares para verlos aquí."
      : "Anota series en ejercicios de distintos grupos musculares para verlos aquí.";
    return cabeza + notasHTML + `<div class="panel ar-vacio"><p>Necesitas datos de al menos ${MIN_EJES} grupos musculares.</p>${lista || `<p class="small">${sinNada}</p>`}</div>` + pie;
  }

  const visibles = md.conDatos.filter((g) => !ocultos.has(g.id)).length;
  const chips = `<div class="chips ar-chips" role="group" aria-label="Grupos del gráfico">${md.conDatos.map((g) => {
    const on = md.ejes.some((e) => e.id === g.id);
    const bloq = on && visibles <= MIN_EJES;
    return `<button class="chip-f" type="button" data-achip="${esc(g.id)}" aria-pressed="${on}"${bloq ? " disabled" : ""}>${esc(g.nombre || g.id)}</button>`;
  }).join("")}</div>`;
  const eje = md.ejes.find((g) => g.id === estado.eje);
  const det = eje ? md.valorYo(eje.id) : null;
  const detalle = `<p class="small ar-det" aria-live="polite">${det ? `<b>${esc(eje.nombre)}</b>: ${esc(det.detalle)}` : "Toca un eje o una fila para ver de dónde sale el valor."}</p>`;
  const debajo = md.debajo10.length
    ? `<p class="small ar-bajo">Por debajo de ${VOL_MIN} series directas: ${md.debajo10.map(({ g, x }) => `${esc(g.nombre || g.id)} ${esc(f1(x.porSemana))}`).join(" · ")}</p>`
    : "";
  return cabeza + notasHTML +
    `<figure class="ar-fig">${graficoSVG(md)}</figure>${leyendaHTML(md)}${detalle}${debajo}
      <p class="small ar-chips-t">Grupos en el gráfico (mínimo ${MIN_EJES}):</p>${chips}
      ${tablaHTML(md)}` + pie;
}
