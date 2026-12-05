// HTML del peso de la barra o la máquina (H9, F-29) y de cómo se carga cada
// máquina (H12.1): la hoja "¿Cómo se carga esta máquina?" / "¿Cuánto pesa la
// barra sin discos?" y la lista de Ajustes → Mi equipo.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc, etiquetaEquipo, discoDe } from "../util.js";
import { fkg } from "../registro.js";
import { opcionesRapidas, etiquetaBase, preguntaCarga, cargaElegible, tipoCarga, equipoEfectivo, nombreBase } from "../carga.js";

/** Primer nombre de quien sugiere y lo que anotó: "Juan: discos, 45 kg" / "Juan: placas". */
function textoSugerencia(s) {
  if (s.carga === "placas") return `${s.nombre}: placas`;
  const kg = typeof s.kg === "number" ? `, ${fkg(s.kg)} kg` : "";
  return `${s.nombre}: discos${kg}`;
}

/**
 * @param {object} op
 * @param {object} op.e            ejercicio
 * @param {object|undefined} op.equipo  documento de equipo (si ya hay)
 * @param {"carga"|"peso"|"anteriores"} op.paso
 * @param {Array<{nombre, carga, kg}>} op.sugerencias  lo que anotaron otros del grupo
 * @param {number|null} op.valor   peso elegido (paso "anteriores")
 * @param {string} op.campo        borrador del campo libre
 */
export function hojaEquipoHTML({ e, equipo, paso, sugerencias, valor, campo }) {
  const maq = nombreBase(e) === "la máquina";
  const que = nombreBase(e);
  if (paso === "carga") {
    // H12.1: cada gimnasio tiene su versión de la máquina; la de la librería es solo el valor por defecto.
    const actual = tipoCarga(e, equipo);
    const sug = sugerencias.filter((s) => s.carga === "placas" || s.carga === "discos" || typeof s.kg === "number");
    const boton = (t, txt, sub) => `<button class="btn grande carga-op${actual === t ? " primary" : ""}" type="button"
        data-accion="eq-carga" data-carga="${t}" aria-pressed="${actual === t}">${txt}<span class="small">${sub}</span></button>`;
    return `<div class="ficha-c">
        <div class="eyebrow">${esc(e.nombre)}</div>
        <h3 id="eq-t" tabindex="-1">¿Cómo se carga esta máquina?</h3>
        <p class="conf-x">Cada gimnasio tiene su versión. Elige la que usas tú: puedes cambiarla cuando quieras.</p>
        ${sug.length ? `<div class="eq-sug">${sug.map((s) => `<button class="btn" type="button" data-accion="eq-sugerida"
            data-carga="${s.carga === "placas" ? "placas" : "discos"}" data-kg="${typeof s.kg === "number" ? s.kg : ""}">${esc(textoSugerencia(s))}</button>`).join("")}</div>` : ""}
        <div class="btns col" role="group" aria-label="Cómo se carga la máquina">
          ${boton("placas", "Placas con pasador", "Pesas apiladas: anotas el número de la pila")}
          ${boton("discos", "Discos", "Le cargas discos: la app suma el peso de la máquina")}
        </div>
        <div class="ficha-b">
          <button class="btn quiet" type="button" data-cerrar>Cerrar</button>
        </div>
      </div>`;
  }
  if (paso === "anteriores") {
    return `<div class="ficha-c">
        <div class="eyebrow">${esc(e.nombre)}</div>
        <h3 id="eq-t" tabindex="-1">¿Tus registros anteriores de este ejercicio eran solo de discos?</h3>
        <p class="conf-x">Si dices que sí, la app les suma ${esc(fkg(valor))} kg de ${maq ? "máquina" : "barra"} en tus cálculos (1RM, mejoras y sugerencia). Tus registros no se modifican.</p>
        <div class="btns col">
          <button class="btn primary grande" type="button" data-accion="eq-anteriores" data-si="1">Sí, eran solo los discos</button>
          <button class="btn grande" type="button" data-accion="eq-anteriores" data-si="0">No, ya incluían ${esc(que)}</button>
        </div>
      </div>`;
  }
  const actual = typeof equipo?.pesoBaseKg === "number" ? equipo.pesoBaseKg : null;
  const rapidos = opcionesRapidas(e);
  const sug = sugerencias.filter((s) => typeof s.kg === "number" && s.carga !== "placas");
  const eq = preguntaCarga(e) ? "maquina_discos" : e.equipo;
  return `<div class="ficha-c">
      <div class="eyebrow">${esc(e.nombre)} · ${esc(etiquetaEquipo(eq))}</div>
      <h3 id="eq-t" tabindex="-1">¿Cuánto pesa ${esc(que)} sin discos?</h3>
      <p class="conf-x">En la casilla sigues anotando solo los discos. La app suma este peso para el 1RM, las mejoras y la sugerencia.</p>
      ${sug.length ? `<div class="eq-sug">${sug.map((s) => `<button class="btn" type="button" data-accion="eq-valor" data-kg="${s.kg}">${esc(s.nombre)} anotó ${esc(fkg(s.kg))} kg</button>`).join("")}</div>` : ""}
      ${rapidos.length ? `<div class="eq-rap" role="group" aria-label="Pesos frecuentes">${rapidos.map((kg) =>
        `<button class="btn grande${actual === kg ? " primary" : ""}" type="button" data-accion="eq-valor" data-kg="${kg}">${kg} kg</button>`).join("")}</div>` : ""}
      <label class="small" for="eq-kg">${rapidos.length ? "Otro peso (kg)" : `Peso de ${esc(que)} sin discos (kg)`}</label>
      <div class="frow">
        <input class="field" id="eq-kg" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done"
          value="${esc(campo ?? (actual != null && !rapidos.includes(actual) ? fkg(actual) : ""))}" placeholder="${maq ? "45" : "20"}">
        <button class="btn primary" type="button" data-accion="eq-guardar">Guardar</button>
      </div>
      <div class="ficha-b">
        <button class="btn" type="button" data-accion="eq-nose">No sé</button>
        <button class="btn quiet" type="button" data-cerrar>Cerrar</button>
      </div>
      ${maq ? `<p class="small">Si no sabes, pregunta en el gimnasio o mira la placa de la máquina. Algunas máquinas no indican su peso: elige "No sé".</p>` : ""}
    </div>`;
}

/**
 * Estado de una fila de Mi equipo: "Placas", "Discos · + 45 kg máquina", "Discos · No sé", "+ 20 kg barra" o "Sin anotar".
 * H12.3: una máquina de placas con carga fija dice "Placas" aunque no haya dato.
 */
function estadoEquipo(e, equipo) {
  const t = tipoCarga(e, equipo);
  if (t === "placas" && !cargaElegible(e)) return "Placas";
  if (!equipo) return "Sin anotar";
  if (t === "placas") return "Placas";
  const peso = equipo.pesoBaseKg == null ? "No sé" : etiquetaBase(e, equipo);
  return t === "discos" ? `Discos · ${peso}` : peso;
}

/**
 * Ajustes → Mi equipo: cómo se carga cada máquina (H12.1) y peso de barra y
 * máquina por ejercicio. H12.3: en las máquinas con carga fija no se cambia la
 * carga: las de discos solo cambian el peso; las de placas no tienen botón.
 * @param {Array<{e, equipo}>} items  ejercicios con peso base o máquinas (con dato o de la rutina actual)
 */
export function miEquipoHTML(items) {
  if (!items.length) return `<p class="small">Cuando anotes un ejercicio con barra, Smith o máquina, aquí podrás cambiar cómo se carga y cuánto pesa sin discos.</p>`;
  return `<ul class="h-lista eq-lista">${items.map(({ e, equipo }) => {
    const maquina = cargaElegible(e);
    const sinBoton = preguntaCarga(e) && !maquina && tipoCarga(e, equipo) === "placas";
    return `<li>
      <span class="h-ej"><span class="h-nom"><i class="plate k-${discoDe(equipoEfectivo(e, equipo))}"></i> ${esc(e.nombre)}</span>
        <span class="h-ser">${esc(estadoEquipo(e, equipo))}</span></span>
      ${sinBoton ? "" : `<button class="btn" type="button" data-accion="peso-base" data-ej="${esc(e.id)}"
        aria-label="${maquina ? `Cambiar cómo se carga ${esc(e.nombre)}` : `Cambiar el peso sin discos de ${esc(e.nombre)}`}">Cambiar</button>`}
    </li>`;
  }).join("")}</ul>`;
}
