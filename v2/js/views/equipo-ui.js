// HTML del peso de la barra o la máquina (H9, F-29): la hoja "¿Cuánto pesa
// la barra sin discos?" y la lista de Ajustes → Mi equipo.
// Funciones puras: reciben los datos y devuelven texto HTML.
import { esc, etiquetaEquipo, discoDe } from "../util.js";
import { fkg } from "../registro.js";
import { tipoBase, opcionesRapidas, etiquetaBase } from "../carga.js";

/**
 * @param {object} op
 * @param {object} op.e            ejercicio
 * @param {object|undefined} op.equipo  documento de equipo (si ya hay)
 * @param {"peso"|"anteriores"} op.paso
 * @param {Array<{nombre, kg}>} op.sugerencias  lo que anotaron otros del grupo
 * @param {number|null} op.valor   peso elegido (paso "anteriores")
 * @param {string} op.campo        borrador del campo libre
 */
export function hojaEquipoHTML({ e, equipo, paso, sugerencias, valor, campo }) {
  const maq = tipoBase(e) === "maquina";
  const que = maq ? "la máquina" : "la barra";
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
  const sug = sugerencias.filter((s) => typeof s.kg === "number");
  return `<div class="ficha-c">
      <div class="eyebrow">${esc(e.nombre)} · ${esc(etiquetaEquipo(e.equipo))}</div>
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
 * Ajustes → Mi equipo: peso de barra y máquina por ejercicio.
 * @param {Array<{e, equipo}>} items  ejercicios con peso base (con dato o de la rutina actual)
 */
export function miEquipoHTML(items) {
  if (!items.length) return `<p class="small">Cuando anotes un ejercicio con barra, Smith o máquina de discos, aquí podrás cambiar cuánto pesa sin discos.</p>`;
  return `<ul class="h-lista eq-lista">${items.map(({ e, equipo }) => `<li>
      <span class="h-ej"><span class="h-nom"><i class="plate k-${discoDe(e.equipo)}"></i> ${esc(e.nombre)}</span>
        <span class="h-ser">${equipo ? (equipo.pesoBaseKg == null ? "No sé" : esc(etiquetaBase(e, equipo))) : "Sin anotar"}</span></span>
      <button class="btn" type="button" data-accion="peso-base" data-ej="${esc(e.id)}" aria-label="Cambiar el peso sin discos de ${esc(e.nombre)}">Cambiar</button>
    </li>`).join("")}</ul>`;
}
