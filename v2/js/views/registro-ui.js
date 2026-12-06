// HTML del registro de series de una tarjeta y de la barra de sesión.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc } from "../util.js";
import {
  camposDe, fkg, fechaCorta, serieCompleta, seriesValidas, textoSeries, sugerenciaDatos, textoPrimeraVez, sugerenciaDescarga,
  filasRegistro, seriesQueCuentan, valoresRepetir, textoValores, propuestaCaida, LETRA_TIPO, NOMBRE_TIPO, MAX_CAIDAS
} from "../registro.js";

// Lo que se escribe en cada campo según el tipo de registro.
const PISTA = {
  peso: { kg: "kg", reps: "reps" },
  lastrado: { kg: "+kg", reps: "reps" },
  asistido: { kg: "ayuda", reps: "reps" },
  peso_corporal: { reps: "reps" },
  tiempo: { seg: "seg" }
};
const NOMBRE_CAMPO = {
  peso: { kg: "peso en kg", reps: "repeticiones" },
  lastrado: { kg: "lastre en kg (vacío = sin lastre)", reps: "repeticiones" },
  asistido: { kg: "ayuda en kg", reps: "repeticiones" },
  peso_corporal: { reps: "repeticiones" },
  tiempo: { seg: "segundos" }
};

const valorCampo = (v, campo) => (v == null ? "" : campo === "kg" ? fkg(v) : String(v));

/**
 * @param {object} op
 * @param {object} op.b         bloque de la rutina
 * @param {object} op.e         ejercicio que se hace en esta sesión
 * @param {string} op.tipo      tipoRegistro del ejercicio
 * @param {Array}  op.series    series anotadas en esta sesión
 * @param {object|null} op.previo   registro de la vez pasada (mismo ejercicio)
 * @param {{lo, hi}|null} op.rangoAntes rango del bloque de la vez pasada
 * @param {number} [op.objetivo]  casillas de la sesión (H8: menos en descarga; + las agregadas)
 * @param {{series, ultima}|null} [op.rpe] RPE objetivo de la fase (H8)
 * @param {boolean} [op.descarga] semana de descarga (H8)
 * @param {boolean} [op.masSerie] mostrar "+ serie" (H8, en descarga)
 * @param {object} [op.carga]     (H9, F-29) peso de barra o máquina: {base, nombreBase, etiqueta, seriesPrevio};
 *   H12.1: en una máquina de placas, {placas: true, etiqueta: "Placas · cambiar"} (sin peso base)
 *   base = peso base de hoy; seriesPrevio = series de la vez pasada con la carga total;
 *   etiqueta = texto del botón ("+ 20 kg barra"). Las casillas siguen siendo los discos.
 * @param {string} [op.unidad]    (H9) "mancuerna" o "kettlebell": la casilla dice "kg c/u" (se anota el peso de UNA)
 * @param {string} [op.nota]      (H9) aclaración bajo las casillas ("Anota el peso de una mancuerna")
 * @param {{texto, aprox, porQue}|null} [op.parecido] (H10, F-33) sin vez pasada: sugerencia desde
 *   un ejercicio parecido (de fuerza.js → sugerenciaParecida). Reemplaza el texto de "Primera vez".
 * @param {boolean} [op.porQueAbierto] (H10) la explicación de "¿Por qué?" está abierta
 * @param {{id, texto}|null} [op.pareja] (H12.3) la otra versión de la máquina (placas ↔ discos): botón
 *   "Cambiar a máquina de discos" junto al peso de la máquina (el CSS lo muestra solo con la tarjeta desplegada).
 * @param {{texto, pareja}|null} [op.avisoCarga] (H12.3) la persona había marcado la carga contraria
 *   de una máquina con carga fija: aviso con el botón de la pareja (si hay) y "Entendido".
 * @param {string} [op.seguro]    (H11.1) "¿Seguro? Tu máximo aquí es 35 kg c/u." si un peso es más de 1,5 veces
 *   el máximo anotado en ese ejercicio. No bloquea nada; se actualiza mientras se teclea.
 * H13:
 * @param {{corto, largo}|null} [op.discos] (F-41) discos por lado (barra o máquina de discos): corto(kg) para la
 *   sugerencia ("20 + 10") y largo(kg) para la línea "Por lado" ("20 + 2,5 (faltan 0,5 kg por lado)").
 * @param {number|null} [op.menu]  índice de la serie cuyo menú de tipo está abierto (F-40)
 * @param {boolean} [op.dropOk]    se puede marcar la última casilla como drop set
 * @param {string} [op.avisoDrop]  "Hay que quitar discos." (barra)
 * @param {boolean} [op.masCalentamiento] mostrar "+ calentamiento"
 * H14:
 * @param {{texto, aria}|null} [op.superserie] (F-56) botón discreto "Superserie con {B}" en la fila de "+ serie"
 *   (solo cuando la pareja con el bloque siguiente es compatible y no hay una activa)
 */
export function registroHTML({ b, e, tipo, series, previo, rangoAntes, objetivo, rpe = null, descarga = false, masSerie = false,
  carga = null, unidad = "", nota = "", parecido = null, porQueAbierto = false, seguro = "", pareja = null, avisoCarga = null,
  discos = null, menu = null, dropOk = false, avisoDrop = "", masCalentamiento = false, superserie = null }) {
  const campos = camposDe(tipo);
  const cu = unidad && tipo === "peso"; // "kg c/u" (H9)
  const total = objetivo || b.series || 1;
  const rango = { n: b.series || 1, lo: b.repsMin, hi: b.repsMax };
  const base = carga?.base > 0 ? carga.base : 0;

  let prev, porQue = "", sugD = { texto: "", subir: null };
  if (previo) {
    // H13: solo con las series que cuentan; con discos por lado si aplica.
    const lado = discos ? discos.corto : null;
    sugD = descarga ? { texto: sugerenciaDescarga(tipo), subir: null } : carga?.seriesPrevio
      ? sugerenciaDatos({ series: carga.seriesPrevio, tipo, rango, rangoAntes, inc: e.incrementoKg, base: carga.base, nombreBase: carga.nombreBase, lado })
      : sugerenciaDatos({ series: previo.series, tipo, rango, rangoAntes, inc: e.incrementoKg, lado });
    const sug = sugD.texto;
    prev = `La vez pasada (${esc(fechaCorta(previo.fecha))}): ${esc(textoSeries(previo.series, tipo))}${sug ? ` → <b>${esc(sug)}</b>` : ""}`;
  } else if (parecido?.texto) {
    // H10: con confianza baja, "¿Por qué?" abre una explicación corta (sin ventanas emergentes).
    prev = `<b>${esc(parecido.texto)}</b>`;
    if (parecido.aprox && parecido.porQue) {
      const idp = `pq-${esc(b.id)}`;
      prev += ` <button class="enlace porque" type="button" data-accion="por-que-fuerza" data-bloque-id="${esc(b.id)}"
          aria-expanded="${porQueAbierto}" aria-controls="${idp}">¿Por qué?</button>`;
      porQue = `<p class="small porque-txt" id="${idp}"${porQueAbierto ? "" : " hidden"}>${esc(parecido.porQue)}</p>`;
    }
  } else {
    prev = esc(textoPrimeraVez(tipo, b.repsMin));
  }

  // RPE (H8): si la última serie tiene otro objetivo, se marca junto a la última casilla.
  // H13: las casillas salen de filasRegistro (los calentamientos no ocupan casillas
  // objetivo); los textos de ayuda y el ✓ usan las series que cuentan de la vez pasada.
  const ultimaDistinta = rpe && rpe.ultima !== rpe.series;
  const filas = filasRegistro(series, total);
  const ultimaK = filas.reduce((m, f) => (f.k != null ? Math.max(m, f.k) : m), -1);
  const prevCuentan = previo ? seriesQueCuentan(previo.series) : [];
  const vacia = (s) => campos.every((c) => s?.[c] == null);
  let filaDrop = null, filaMenu = null;
  const celdas = filas.map((f) => {
    const { j, k, s } = f;
    const p = k != null ? prevCuentan[k] || {} : {};
    const esUltima = ultimaDistinta && k === total - 1;
    const quien = k != null ? `Serie ${k + 1}` : `Calentamiento ${f.c + 1}`;
    if (f.tipo === "drop") filaDrop = f;
    if (menu === j) filaMenu = { ...f, quien, ultima: k === ultimaK };
    const inputs = campos.map((c) => {
      const ph = p[c] != null ? valorCampo(p[c], c) : cu && c === "kg" ? "kg c/u" : PISTA[tipo][c];
      const nombre = cu && c === "kg" ? `peso de una ${unidad} en kg` : NOMBRE_CAMPO[tipo][c];
      return `<input type="text" inputmode="${c === "kg" ? "decimal" : "numeric"}" enterkeyhint="next" autocomplete="off"
          data-reg="${esc(b.id)}" data-j="${j}" data-campo="${c}" value="${esc(valorCampo(s[c], c))}" placeholder="${esc(ph)}"
          aria-label="${quien}: ${nombre}${esUltima ? ` (última serie, RPE ${esc(rpe.ultima)})` : ""}">`;
    }).join(`<i aria-hidden="true">×</i>`);
    const letra = f.tipo === "normal" ? `S${k + 1}` : LETRA_TIPO[f.tipo];
    const etiqueta = `<button class="sn${f.tipo !== "normal" ? ` t-${f.tipo}` : ""}" type="button" data-accion="tipo-serie" data-bloque-id="${esc(b.id)}" data-j="${j}"
        aria-haspopup="menu" aria-expanded="${menu === j}" aria-label="${quien}${f.tipo === "calentamiento" ? "" : `, ${NOMBRE_TIPO[f.tipo]}`}. Cambiar tipo">${letra}</button>`;
    // ✓ "repetir la vez pasada" (H13): serie vacía que cuenta y con valores la vez pasada.
    const v = k != null && vacia(s) ? valoresRepetir({ previo: p, tipo, subir: sugD.subir, base }) : null;
    const repetir = v ? `<button class="rep" type="button" data-accion="repetir" data-bloque-id="${esc(b.id)}" data-j="${j}"
        data-v="${esc(JSON.stringify(v))}" aria-label="Repetir ${quien.toLowerCase()}: ${esc(textoValores(v, tipo))}">✓</button>` : "";
    const celda = `<div class="set${campos.length === 1 ? " uno" : ""}${serieCompleta(s, tipo) ? " done" : ""}${esUltima ? " ult" : ""}${f.tipo === "calentamiento" ? " cal" : ""}">
        <span class="set-h">${etiqueta}${repetir}</span>${inputs}</div>`;
    return esUltima ? celda + `<p class="rpe-ult" aria-hidden="true">última serie RPE ${esc(rpe.ultima)}</p>` : celda;
  }).join("");

  // Menú del tipo de serie (H13): dentro de la tarjeta, sin ventanas emergentes.
  const menuHTML = filaMenu ? (() => {
    const ops = [["normal", "Normal"], ["calentamiento", "Calentamiento"], ["fallo", "Al fallo"]];
    if (dropOk && filaMenu.ultima && filaMenu.k != null) ops.push(["drop", "Drop set"]);
    return `<div class="menu-serie" role="menu" aria-label="Tipo de ${esc(filaMenu.quien.toLowerCase())}" data-menu="${esc(b.id)}">
        ${ops.map(([t, txt]) => `<button type="button" role="menuitemradio" aria-checked="${filaMenu.tipo === t}" data-accion="tipo-elegir"
          data-bloque-id="${esc(b.id)}" data-j="${filaMenu.j}" data-tipo="${t}">${txt}</button>`).join("")}
      </div>`;
  })() : "";

  // Drop set (H13): caídas debajo de la serie D y "+ caída" con el peso propuesto.
  let dropHTML = "";
  if (filaDrop) {
    const { j, s } = filaDrop;
    const caidas = Array.isArray(s.caidas) ? s.caidas : [];
    const filasC = caidas.map((c, i) => `<div class="caida"><span class="cn" aria-hidden="true">↓${i + 1}</span>
        <input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" data-reg="${esc(b.id)}" data-j="${j}" data-caida="${i}" data-campo="kg"
          value="${esc(valorCampo(c?.kg, "kg"))}" placeholder="kg" aria-label="Caída ${i + 1}: peso en kg">
        <i aria-hidden="true">×</i>
        <input type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" data-reg="${esc(b.id)}" data-j="${j}" data-caida="${i}" data-campo="reps"
          value="${esc(valorCampo(c?.reps, "reps"))}" placeholder="reps" aria-label="Caída ${i + 1}: repeticiones"></div>`).join("");
    const antes = [...caidas].reverse().find((c) => c?.kg > 0)?.kg ?? (s.kg > 0 ? s.kg : null);
    const prop = antes != null ? propuestaCaida(antes, base, e.incrementoKg) : null;
    const ladoProp = prop > 0 && discos ? discos.corto(prop) : "";
    const txtProp = prop != null ? ` · ${fkg(prop)} kg${ladoProp ? ` (por lado ${ladoProp})` : ""}` : "";
    dropHTML = `<div class="caidas" data-caidas="${esc(b.id)}">
        <p class="small caidas-t"><b class="t-drop">D</b> Drop set${avisoDrop ? ` · <span class="aviso-drop">${esc(avisoDrop)}</span>` : ""}</p>
        ${filasC}
        ${caidas.length >= MAX_CAIDAS ? "" : prop != null
          ? `<button class="btn quiet mas-caida" type="button" data-accion="mas-caida" data-bloque-id="${esc(b.id)}" data-j="${j}" data-kg="${prop}">+ caída${esc(txtProp)}</button>`
          : `<p class="small">Anota el peso de la serie D para agregar las caídas.</p>`}
      </div>`;
  }

  // "Por lado" (H13, F-41): la última serie con kg (al escribir se actualiza sin repintar).
  let lado = "";
  if (discos) {
    const ult = [...series].reverse().find((x) => x?.kg != null);
    if (ult) lado = discos.largo(ult.kg);
  }

  const hechas = seriesValidas(series, tipo).length;
  const rpeTxt = rpe ? `<span class="rpe" title="Esfuerzo objetivo">RPE ${esc(rpe.series)}</span>` : "";
  return `<div class="log">
      <div class="log-h">
        <p class="prev">${prev}</p>
        <span class="log-d">${rpeTxt}<span class="cnt${hechas >= total ? " full" : ""}" data-cnt="${esc(b.id)}">${hechas}/${total}</span></span>
      </div>
      ${porQue}
      ${avisoCarga ? `<div class="aviso-carga" role="status">
        <p>${esc(avisoCarga.texto)}</p>
        <div class="btns">
          ${avisoCarga.pareja ? botonPareja(b, avisoCarga.pareja) : ""}
          <button class="btn quiet" type="button" data-accion="carga-entendido" data-bloque-id="${esc(b.id)}" data-ej="${esc(e.id)}">Entendido</button>
        </div>
      </div>` : ""}
      ${carga?.etiqueta || cu || pareja ? `<div class="log-x${carga?.etiqueta || cu ? "" : " solo-pareja"}">
        ${cu ? `<span class="unidad">kg c/u</span>` : ""}
        ${carga?.etiqueta ? `<button class="base-btn${carga.placas ? " placas" : ""}" type="button" data-accion="peso-base" data-ej="${esc(e.id)}" aria-label="${carga.placas ? "Máquina de placas. Cambiar cómo se carga" : `Peso sin discos: ${esc(carga.etiqueta)}. Cambiar`}">${esc(carga.etiqueta)}</button>` : ""}
        ${pareja ? botonPareja(b, pareja) : ""}
      </div>` : ""}
      <div class="sets${campos.length === 1 ? " uno" : ""}">${celdas}</div>
      ${menuHTML}
      ${dropHTML}
      ${discos ? `<p class="small lado" data-lado="${esc(b.id)}" aria-live="polite"${lado ? "" : " hidden"}>${lado ? `Por lado: ${esc(lado)}` : ""}</p>` : ""}
      <p class="small log-seguro" data-seguro="${esc(b.id)}" role="status"${seguro ? "" : " hidden"}>${esc(seguro)}</p>
      ${nota ? `<p class="small log-nota">${esc(nota)}</p>` : ""}
      ${masSerie || masCalentamiento || superserie ? `<div class="mas-serie">
        ${masSerie ? `<button class="btn quiet" type="button" data-accion="mas-serie" data-bloque-id="${esc(b.id)}">+ serie</button>` : ""}
        ${masCalentamiento ? `<button class="btn quiet mas-cal" type="button" data-accion="mas-calentamiento" data-bloque-id="${esc(b.id)}">+ calentamiento</button>` : ""}
        ${superserie ? `<button class="btn quiet ss-btn" type="button" data-accion="superserie" data-bloque-id="${esc(b.id)}" aria-label="${esc(superserie.aria)}">${esc(superserie.texto)}</button>` : ""}
      </div>` : ""}
    </div>`;
}

/** H12.3: botón para pasar a la otra versión de la máquina (placas ↔ discos). */
function botonPareja(b, p) {
  return `<button class="btn pareja-btn" type="button" data-accion="pareja" data-bloque-id="${esc(b.id)}" data-ej="${esc(p.id)}">${esc(p.texto)}</button>`;
}

/** Texto y clase del estado de sincronización. */
export function estadoSync({ pendientes, enLinea }) {
  if (pendientes) return enLinea ? { txt: "Guardando…", cls: "" } : { txt: "Sin señal: se subirá después", cls: "warn" };
  return enLinea ? { txt: "Guardado", cls: "ok" } : { txt: "Sin señal", cls: "" };
}

/** Barra con la fecha de la sesión y el estado de sincronización. */
export function sesionHTML({ fecha, hoy, sync }) {
  return `<div class="sesion">
      <label class="ses-fecha">Sesión
        <input type="date" id="fecha-sesion" value="${esc(fecha)}" max="${esc(hoy)}" required>
      </label>
      ${fecha !== hoy ? `<span class="chip warn">Otro día</span>` : ""}
      <span class="sync ${sync.cls}" data-sync>${esc(sync.txt)}</span>
    </div>`;
}
