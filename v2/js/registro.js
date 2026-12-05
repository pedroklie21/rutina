// Registro de series y sugerencia para la próxima vez.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// Forma de las series según `tipoRegistro` del ejercicio (plan, sección 6):
//   peso, lastrado, asistido → {kg, reps}   (lastrado: kg extra, vacío = 0;
//                                            asistido: kg de ayuda, menos = mejor)
//   peso_corporal            → {reps}
//   tiempo                   → {seg}

const TIPOS = ["peso", "peso_corporal", "lastrado", "asistido", "tiempo"];
export const tipoDe = (e) => (TIPOS.includes(e?.tipoRegistro) ? e.tipoRegistro : "peso");

/** Campos de cada serie según el tipo. */
export function camposDe(tipo) {
  if (tipo === "peso_corporal") return ["reps"];
  if (tipo === "tiempo") return ["seg"];
  return ["kg", "reps"];
}

/** Número escrito por la persona ("22,5" → 22.5). Vacío o inválido → null. */
export function leerNumero(texto, campo) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return campo === "kg" ? Math.round(n * 100) / 100 : Math.round(n);
}

/** 22.5 → "22,5" */
export const fkg = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2026-11-03" → "3 nov" */
export function fechaCorta(s) {
  const p = String(s).split("-");
  return `${+p[2]} ${MESES[+p[1] - 1] || ""}`;
}

/** Id del documento: una persona + una fecha + un bloque. */
export const idRegistro = (uid, fecha, bloqueId) => `${uid}_${fecha}_${bloqueId}`;

// ---------- Tipos de serie (H13, F-40) ----------
// Cada serie puede llevar `tipo`: "calentamiento", "fallo" o "drop" (sin campo = normal).
// El drop set lleva además `caidas: [{kg, reps}]` (hasta 4). ESTA es la única regla
// de qué cuenta (todo el código pasa por aquí):
//   calentamiento → no cuenta para nada (volumen, 1RM, "mejoró", la vez pasada, la
//                   sugerencia, kg equivalentes, dudosos, Peso máximo, Progreso,
//                   constancia, músculos listos) ni ocupa una casilla objetivo;
//   fallo         → cuenta como una serie normal (solo se marca);
//   drop          → la serie principal cuenta como normal; las caídas van DENTRO de
//                   la serie, así que nada de lo que lee s.kg / s.reps las ve.
export const TIPOS_SERIE = ["calentamiento", "fallo", "drop"];
export const MAX_CAIDAS = 4;
/** "normal" | "calentamiento" | "fallo" | "drop" */
export const tipoSerie = (s) => (TIPOS_SERIE.includes(s?.tipo) ? s.tipo : "normal");
/** ¿La serie cuenta? (todo menos el calentamiento) */
export const cuentaSerie = (s) => tipoSerie(s) !== "calentamiento";
/** Las series que cuentan, tal como están (con sus campos), sin los calentamientos. */
export function seriesQueCuentan(series) {
  const lista = Array.isArray(series) ? series : [];
  return lista.every(cuentaSerie) ? lista : lista.filter(cuentaSerie);
}
/** El registro con solo las series que cuentan (el mismo objeto si no tiene calentamientos). */
export function conSeriesQueCuentan(r) {
  if (!r || !Array.isArray(r.series) || r.series.every(cuentaSerie)) return r;
  return { ...r, series: r.series.filter(cuentaSerie) };
}

/**
 * Series hechas (las que tienen reps o segundos), normalizadas al tipo.
 * kg vacío cuenta como 0. H13: sin los calentamientos (y sin las caídas).
 */
export function seriesValidas(series, tipo) {
  const lista = seriesQueCuentan(series); // H13: sin los calentamientos
  if (tipo === "tiempo") return lista.filter((s) => s && s.seg > 0).map((s) => ({ seg: s.seg }));
  const conReps = lista.filter((s) => s && s.reps > 0);
  if (tipo === "peso_corporal") return conReps.map((s) => ({ reps: s.reps }));
  return conReps.map((s) => ({ kg: s.kg > 0 ? s.kg : 0, reps: s.reps }));
}

/** ¿La serie está completa? (borde verde) */
export function serieCompleta(s, tipo) {
  return tipo === "tiempo" ? s?.seg > 0 : s?.reps > 0;
}

/**
 * Deja las series listas para guardar: solo los campos del tipo y hasta la
 * última serie con algo escrito. Si no queda nada, devuelve [].
 */
export function limpiarSeries(series, tipo) {
  const campos = camposDe(tipo);
  const out = (Array.isArray(series) ? series : []).map((s) => {
    const o = {};
    campos.forEach((c) => { o[c] = s?.[c] ?? null; });
    // H13: el tipo (si no es normal) y las caídas del drop set. Una serie normal queda como siempre.
    const t = tipoSerie(s);
    if (t !== "normal") o.tipo = t;
    if (t === "drop") { const cs = limpiarCaidas(s.caidas); if (cs.length) o.caidas = cs; }
    return o;
  });
  while (out.length && !out[out.length - 1].tipo && campos.every((c) => out[out.length - 1][c] == null)) out.pop();
  return out;
}

/** Caídas de un drop set: hasta 4, {kg, reps} con números o null, sin las vacías del final. */
export function limpiarCaidas(caidas) {
  const num = (v, entero) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? (entero ? Math.round(v) : Math.round(v * 100) / 100) : null);
  const out = (Array.isArray(caidas) ? caidas : []).slice(0, MAX_CAIDAS).map((c) => ({ kg: num(c?.kg, false), reps: num(c?.reps, true) }));
  while (out.length && out[out.length - 1].kg == null && out[out.length - 1].reps == null) out.pop();
  return out;
}

/** ¿Hay algo escrito? (algún valor en una serie o en una caída). Sin nada, no se guarda el registro. */
export function hayValores(series) {
  return (Array.isArray(series) ? series : []).some((s) => s && (s.kg != null || s.reps != null || s.seg != null ||
    (Array.isArray(s.caidas) && s.caidas.some((c) => c && (c.kg != null || c.reps != null)))));
}

/**
 * H13: casillas de la tarjeta en orden. Los calentamientos no ocupan casillas
 * objetivo: después de las series guardadas se agregan casillas vacías hasta
 * tener `total` series que cuentan.
 * @returns {Array<{j, k, c, tipo, s}>} j = índice en `series`; k = número de serie
 *   que cuenta (0, 1…) o null en un calentamiento; c = número de calentamiento (0, 1…) o null.
 */
export function filasRegistro(series, total) {
  const lista = Array.isArray(series) ? series : [];
  const filas = [];
  let k = 0, c = 0;
  lista.forEach((s, j) => {
    const tipo = tipoSerie(s);
    if (tipo === "calentamiento") filas.push({ j, k: null, c: c++, tipo, s: s || {} });
    else filas.push({ j, k: k++, c: null, tipo, s: s || {} });
  });
  for (let j = lista.length; k < total; j++) filas.push({ j, k: k++, c: null, tipo: "normal", s: {} });
  return filas;
}

/** Texto corto de lo hecho: "60 kg × 8/8/7", "+10 kg × 8/8", "12/10 reps", "40/35 s". */
export function textoSeries(series, tipo) {
  const v = seriesValidas(series, tipo);
  if (!v.length) return "";
  if (tipo === "tiempo") return v.map((s) => s.seg).join("/") + " s";
  if (tipo === "peso_corporal") return v.map((s) => s.reps).join("/") + " reps";
  const pesos = new Set(v.map((s) => s.kg));
  const pre = tipo === "lastrado" ? "+" : tipo === "asistido" ? "ayuda " : "";
  if (pesos.size === 1) {
    const kg = v[0].kg;
    if (kg === 0 && tipo !== "asistido") return v.map((s) => s.reps).join("/") + " reps";
    return `${pre}${fkg(kg)} kg × ${v.map((s) => s.reps).join("/")}`;
  }
  return pre + v.map((s) => `${fkg(s.kg)}×${s.reps}`).join(", ") + " kg";
}

/** Redondea al múltiplo más cercano del incremento (2,5 si no hay). */
export function redondear(kg, inc) {
  const paso = inc > 0 ? inc : 2.5;
  return Math.round(Math.round(kg / paso) * paso * 100) / 100;
}

/** 1RM estimado (Epley) de la mejor serie con peso. */
export const unoRM = (v) => Math.max(0, ...v.filter((s) => s.kg > 0).map((s) => s.kg * (1 + s.reps / 30)));

/** Texto para la primera vez con este ejercicio. */
export function textoPrimeraVez(tipo, repsMin) {
  const r = repsMin || 8;
  if (tipo === "asistido") return `Primera vez: elige una ayuda con la que hagas ${r} reps y te queden 2–3 en reserva.`;
  if (tipo === "lastrado") return `Primera vez: empieza sin lastre; si haces más de ${r} reps con 2–3 en reserva, agrega peso.`;
  if (tipo === "peso_corporal") return `Primera vez: haz ${r} reps con buena técnica y deja 2–3 en reserva.`;
  if (tipo === "tiempo") return "Primera vez: aguanta con buena técnica y anota los segundos de cada serie.";
  return `Primera vez: elige un peso con el que hagas ${r} reps y te queden 2–3 en reserva.`;
}

/**
 * Sugerencia a partir de la vez pasada (solo con las series que cuentan, H13).
 * @param {object} op
 * @param {Array} op.series       series de la vez pasada
 * @param {string} op.tipo        tipoRegistro del ejercicio
 * @param {{n, lo, hi}} op.rango  rango de hoy (series, repsMin, repsMax)
 * @param {{lo, hi}|null} op.rangoAntes rango del bloque de la vez pasada (null = desconocido)
 * @param {number} op.inc         incrementoKg del ejercicio
 * @param {number} [op.base]      (H9, F-29) peso de la barra o la máquina de HOY. Si se pasa,
 *   `series` ya trae la carga total (discos + peso base, ver carga.js): se calcula
 *   con el total y se muestran los DISCOS a cargar (total − base).
 * @param {string} [op.nombreBase] "la barra" o "la máquina" (para "solo la barra").
 * @param {(kgDiscos: number) => string} [op.lado] (H13, F-41) discos por lado ("20 + 10"; "" = nada):
 *   se agrega "(por lado: …)" después de los kg a cargar.
 * @returns {{texto: string, subir: {kg, reps}|null, kgDiscos: number|null}}
 *   subir = la sugerencia es progresar (subir el peso o el lastre, bajar la ayuda): kg (carga
 *   total, como `series`) y reps (las mínimas del rango) que usa el ✓ de "repetir";
 *   kgDiscos = kg a cargar que dice la sugerencia (solo peso), para "Por lado".
 */
export function sugerenciaDatos({ series, tipo, rango, rangoAntes, inc, base = 0, nombreBase = "la barra", lado = null }) {
  const R = (texto, subir = null, kgDiscos = null) => ({ texto, subir, kgDiscos });
  const v = seriesValidas(series, tipo);
  if (!v.length) return R("");
  const paso = inc > 0 ? inc : 2.5;
  const { n, lo, hi } = rango;
  const repsMeta = lo > 0 ? lo : null;
  const pl = (kg) => { const t = lado && kg > 0 ? lado(kg) : ""; return t ? ` (por lado: ${t})` : ""; };

  if (tipo === "tiempo") {
    const max = Math.max(...v.map((s) => s.seg));
    return R(`Suma 5 s por serie (meta: ${max + 5} s)`);
  }
  if (tipo === "peso_corporal") {
    if (lo && v.some((s) => s.reps < lo)) return R(`Intenta llegar a ${lo} reps en todas`);
    return R(`Suma 1 rep por serie (meta: ${Math.max(...v.map((s) => s.reps)) + 1})`);
  }

  const mismoRango = !!rangoAntes && rangoAntes.lo === lo && rangoAntes.hi === hi;
  const todasArriba = hi && v.length >= n && v.every((s) => s.reps >= hi);

  if (tipo === "asistido") {
    // La mejor serie es la de MENOS ayuda.
    const kg = Math.min(...v.map((s) => s.kg)), top = v.filter((s) => s.kg === kg);
    if (!mismoRango) return R(`Rango distinto: ajusta la ayuda para hacer ${lo} reps`);
    if (todasArriba) {
      const menos = Math.round((kg - paso) * 100) / 100;
      return menos > 0
        ? R(`Baja la ayuda a ${fkg(menos)} kg y vuelve a ${lo} reps`, { kg: menos, reps: repsMeta })
        : R(`Prueba sin ayuda y vuelve a ${lo} reps`, { kg: 0, reps: repsMeta });
    }
    if (lo && top.some((s) => s.reps < lo)) return R(`Mantén ${fkg(kg)} kg de ayuda hasta hacer ${lo} reps en todas`);
    return R(`Mantén ${fkg(kg)} kg de ayuda y suma 1 rep`);
  }

  // peso y lastrado: la mejor serie es la de MÁS peso.
  const kg = Math.max(...v.map((s) => s.kg)), top = v.filter((s) => s.kg === kg);
  if (!mismoRango) {
    if (tipo === "lastrado") return R(`Rango distinto: ajusta el lastre para hacer ${lo} reps`);
    const rm = unoRM(v);
    if (!rm) return R(`Rango distinto: busca un peso para hacer ${lo} reps`);
    const meta = redondear(rm / (1 + lo / 30) - base, paso) + base; // los discos van en saltos del incremento
    if (base > 0) {
      const d = Math.round((meta - base) * 100) / 100;
      return R(`Rango distinto: prueba ${d > 0 ? `${fkg(d)} kg en discos${pl(d)}` : `solo ${nombreBase}`} × ${lo}`, null, Math.max(0, d));
    }
    return R(`Rango distinto: prueba ${fkg(meta)} kg${pl(meta)} × ${lo}`, null, meta);
  }
  if (tipo === "lastrado") {
    if (todasArriba) return kg > 0
      ? R(`Sube el lastre a ${fkg(kg + paso)} kg y vuelve a ${lo} reps`, { kg: Math.round((kg + paso) * 100) / 100, reps: repsMeta })
      : R(`Agrega ${fkg(paso)} kg de lastre y vuelve a ${lo} reps`, { kg: paso, reps: repsMeta });
    if (lo && top.some((s) => s.reps < lo)) return R(kg > 0 ? `Mantén +${fkg(kg)} kg hasta hacer ${lo} reps en todas` : `Intenta llegar a ${lo} reps en todas`);
    return R(kg > 0 ? `Mantén +${fkg(kg)} kg y suma 1 rep` : "Suma 1 rep");
  }
  // Discos a cargar (H9): total − peso base. Sin peso base, el mismo número.
  const enDiscos = (total) => (base > 0 ? Math.max(0, Math.round((total - base) * 100) / 100) : total);
  const discos = (total) => {
    const d = enDiscos(total);
    if (!(base > 0)) return `${fkg(total)} kg${pl(total)}`;
    return d > 0 ? `${fkg(d)} kg en discos${pl(d)}` : `solo ${nombreBase} (sin discos)`;
  };
  if (todasArriba) {
    const nuevo = Math.round((kg + paso) * 100) / 100;
    return R(`Sube a ${discos(nuevo)} y vuelve a ${lo} reps`, { kg: nuevo, reps: repsMeta }, enDiscos(nuevo));
  }
  if (lo && top.some((s) => s.reps < lo)) return R(`Mantén ${discos(kg)} hasta hacer ${lo} reps en todas`, null, enDiscos(kg));
  return R(`Mantén ${discos(kg)} y suma 1 rep`, null, enDiscos(kg));
}

/** Texto de la sugerencia (ver sugerenciaDatos). */
export const sugerencia = (op) => sugerenciaDatos(op).texto;

/**
 * H13 (F-39): valores que copia el ✓ de "repetir" en una serie vacía.
 * Con una sugerencia de progresar (`subir`), el peso sugerido (en discos: total −
 * base de hoy) con las reps mínimas del rango; si no, lo de esa serie la vez pasada.
 * @param {object} op
 * @param {object} op.previo  la serie de la vez pasada (tal como se anotó)
 * @param {string} op.tipo
 * @param {{kg, reps}|null} [op.subir] de sugerenciaDatos
 * @param {number} [op.base]  peso base de hoy (si la sugerencia se calculó con la carga total)
 * @returns {object|null} campos de la serie ({kg, reps}, {reps} o {seg}); null si no hay qué copiar
 */
export function valoresRepetir({ previo, tipo, subir = null, base = 0 }) {
  if (!serieCompleta(previo, tipo)) return null;
  const campos = camposDe(tipo);
  if (subir && campos.includes("kg") && typeof subir.kg === "number") {
    const kg = Math.max(0, Math.round((subir.kg - (base > 0 ? base : 0)) * 100) / 100);
    return { kg, reps: subir.reps > 0 ? subir.reps : previo.reps };
  }
  const o = {};
  campos.forEach((c) => { o[c] = previo[c] ?? null; });
  return o;
}

/** Texto del ✓: "60 kg × 8", "12 reps", "40 s", "+10 kg × 8", "ayuda 20 kg × 8". */
export function textoValores(v, tipo) {
  if (!v) return "";
  if (tipo === "tiempo") return `${v.seg} s`;
  if (tipo === "peso_corporal") return `${v.reps} reps`;
  const pre = tipo === "lastrado" ? "+" : tipo === "asistido" ? "ayuda " : "";
  return `${pre}${fkg(v.kg > 0 ? v.kg : 0)} kg × ${v.reps}`;
}

/**
 * H13: peso propuesto de una caída del drop set: 20–25 % menos que el paso
 * anterior (sobre la carga total), redondeado hacia abajo al incremento. Devuelve
 * lo que se anota (discos si hay peso base).
 */
export function propuestaCaida(kgAnterior, base = 0, inc = 2.5) {
  const paso = inc > 0 ? inc : 2.5;
  const b = base > 0 ? base : 0;
  const total = (kgAnterior > 0 ? kgAnterior : 0) + b;
  const d = Math.floor((total * 0.8 - b) / paso + 1e-9) * paso;
  return Math.max(0, Math.round(d * 100) / 100);
}

// Equipo con el que se puede hacer drop set (con barra hay que quitar discos).
const EQUIPO_DROP = new Set(["maquina_selector", "maquina_discos", "polea", "mancuernas", "barra", "barra_z", "smith"]);
const EQUIPO_BARRA = new Set(["barra", "barra_z", "smith"]);

/**
 * H13: ¿se ofrece "Drop set"? Solo en tipoRegistro peso, en la ÚLTIMA casilla,
 * con máquina, polea, mancuernas o barra, y nunca en adaptación ni descarga.
 * @param {object} op
 * @param {string} op.equipo   equipo efectivo (equipoEfectivo de carga.js)
 * @param {string} op.tipo     tipoRegistro
 * @param {boolean} op.ultima  es la última casilla del bloque
 * @param {boolean} op.sinFallo la fase de la sesión es de adaptación o descarga (fasesSinFallo)
 */
export function dropPermitido({ equipo, tipo, ultima, sinFallo }) {
  return tipo === "peso" && !!ultima && !sinFallo && EQUIPO_DROP.has(equipo);
}

/** "Hay que quitar discos." en barra, barra Z o Smith; "" en el resto. */
export const avisoDrop = (equipo) => (EQUIPO_BARRA.has(equipo) ? "Hay que quitar discos." : "");

// Letra de la etiqueta y nombre de cada tipo (para el aria-label).
export const LETRA_TIPO = { calentamiento: "C", fallo: "F", drop: "D" };
export const NOMBRE_TIPO = { normal: "normal", calentamiento: "calentamiento", fallo: "al fallo", drop: "drop set" };

/**
 * H13: texto con los tipos para el Historial y el resumen al terminar. Sin
 * tipos es igual que textoSeries. Con tipos: "C 40 kg × 10 · 60 kg × 8/8 · D 60 kg × 8 → 45 × 6".
 */
export function textoConTipos(series, tipo) {
  const lista = (Array.isArray(series) ? series : []).filter((s) => serieCompleta(s, tipo));
  if (!lista.some((s) => tipoSerie(s) !== "normal")) return textoSeries(series, tipo);
  const sola = (s) => textoSeries([{ kg: s.kg, reps: s.reps, seg: s.seg }], tipo);
  const partes = [];
  let grupo = [];
  const cerrar = () => { if (grupo.length) { partes.push(textoSeries(grupo, tipo)); grupo = []; } };
  for (const s of lista) {
    const t = tipoSerie(s);
    if (t === "normal") { grupo.push(s); continue; }
    cerrar();
    if (t === "drop") {
      const cs = (Array.isArray(s.caidas) ? s.caidas : []).filter((c) => c?.reps > 0).map((c) => `${fkg(c.kg > 0 ? c.kg : 0)} × ${c.reps}`);
      partes.push(`D ${sola(s)}${cs.length ? ` → ${cs.join(" → ")}` : ""}`);
    } else partes.push(`${LETRA_TIPO[t]} ${sola(s)}`);
  }
  cerrar();
  return partes.join(" · ");
}

/** H13 (F-39): resumen de una tarjeta cerrada: "✓ 3 series · 60 kg × 8, 8, 7" (con tipos: "✓ 3 series · 60 kg × 8/8 · D 60 kg × 8 → 45 × 6"). */
export function resumenTarjeta(series, tipo) {
  const v = seriesValidas(series, tipo);
  if (!v.length) return "";
  const n = `✓ ${v.length} ${v.length === 1 ? "serie" : "series"}`;
  // Con tipos (C, F, D): como en el Historial ("C 40 kg × 10 · 60 kg × 8/8").
  if ((Array.isArray(series) ? series : []).some((s) => tipoSerie(s) !== "normal" && serieCompleta(s, tipo))) return `${n} · ${textoConTipos(series, tipo)}`;
  let det;
  if (tipo === "tiempo") det = v.map((s) => s.seg).join(", ") + " s";
  else if (tipo === "peso_corporal") det = v.map((s) => s.reps).join(", ") + " reps";
  else {
    const pre = tipo === "lastrado" ? "+" : tipo === "asistido" ? "ayuda " : "";
    const pesos = new Set(v.map((s) => s.kg));
    if (pesos.size === 1) {
      const kg = v[0].kg;
      det = kg === 0 && tipo !== "asistido" ? v.map((s) => s.reps).join(", ") + " reps" : `${pre}${fkg(kg)} kg × ${v.map((s) => s.reps).join(", ")}`;
    } else det = pre + v.map((s) => `${fkg(s.kg)} × ${s.reps}`).join(", ") + " kg";
  }
  return `${n} · ${det}`;
}

/**
 * Sugerencia en una semana de descarga (H8): un poco menos que la vez pasada.
 */
export function sugerenciaDescarga(tipo) {
  if (tipo === "asistido") return "Descarga: usa un poco más de ayuda que la vez pasada";
  if (tipo === "lastrado") return "Descarga: usa un poco menos de lastre que la vez pasada";
  if (tipo === "peso_corporal") return "Descarga: haz algunas reps menos que la vez pasada, lejos del fallo";
  if (tipo === "tiempo") return "Descarga: aguanta unos segundos menos que la vez pasada";
  return "Descarga: usa un peso un poco más bajo que la vez pasada";
}

/**
 * Último registro del mismo ejercicio antes de `fecha`, en cualquier día y
 * bloque, con al menos una serie hecha.
 * `descarga` (H8, opcional): Set de ids de fases de descarga. Si se pasa, se
 * salta las sesiones de descarga (si solo hay de descarga, usa la última).
 */
export function vezPasada(registros, ejercicioId, fecha, tipo, { descarga = null } = {}) {
  let mejor = null, mejorNormal = null;
  const masNuevo = (r, m) => !m || r.fecha > m.fecha || (r.fecha === m.fecha && (r._ms || 0) > (m._ms || 0));
  for (const r of registros) {
    if (r.ejercicioId !== ejercicioId || !(r.fecha < fecha)) continue;
    if (!seriesValidas(r.series, tipo).length) continue;
    if (masNuevo(r, mejor)) mejor = r;
    if (descarga?.size && !descarga.has(r.fase) && masNuevo(r, mejorNormal)) mejorNormal = r;
  }
  return mejorNormal || mejor;
}
