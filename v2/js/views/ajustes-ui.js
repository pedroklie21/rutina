// HTML de la pantalla de Ajustes (H9, F-38): sección propia, fuera de
// Progreso, con botón para volver. Secciones en este orden:
// Mi rutina · Mi perfil · Mi equipo · Descanso · Grupo · App (H12) · Cuenta · Datos (H15: + descargar en CSV).
// Una sección sin contenido (p. ej. "App" en la app nativa) no sale, ni su acceso.
// Funciones puras: reciben los datos (o el HTML de cada parte) y devuelven texto HTML.
import { esc, EQUIPO_AJUSTES } from "../util.js";
import { fkg } from "../registro.js";
import { f1, edadDe } from "../cuerpo.js";
import { fechaTabla } from "../progreso.js";
import { miEquipoHTML } from "./equipo-ui.js";

export const SECCIONES = [
  { id: "aj-rutina", txt: "Mi rutina" },
  { id: "aj-perfil", txt: "Mi perfil" },
  { id: "aj-equipo", txt: "Mi equipo" },
  { id: "aj-descanso", txt: "Descanso" },
  { id: "aj-grupo", txt: "Grupo" },
  { id: "aj-app", txt: "App" },
  { id: "aj-cuenta", txt: "Cuenta" },
  { id: "aj-datos", txt: "Datos" }
];

/** Cabecera: "← Volver" y el título. */
function cabeza() {
  return `<section class="dayhead aj-h">
      <button class="btn quiet aj-volver" type="button" data-accion="cerrar-ajustes"><span aria-hidden="true">←</span> Volver</button>
      <h2 id="aj-t" tabindex="-1">Ajustes</h2>
    </section>`;
}

/**
 * Pantalla completa.
 * @param {object} op
 * @param {Object<string, string>} op.partes  HTML por id de sección (SECCIONES)
 * @param {string|null} op.migracion  HTML de "Traer mis datos de la v1.2" (si está abierta, se muestra solo eso)
 */
export function ajustesPantallaHTML({ partes, migracion = null }) {
  if (migracion) return `<div class="pfija">${cabeza()}${migracion}</div>`;
  const indice = `<nav class="aj-ind" aria-label="Secciones de Ajustes"><div class="chips">${SECCIONES.filter((s) => partes[s.id]).map((s) =>
    `<button class="chip-f" type="button" data-accion="ir-seccion" data-sec="${s.id}">${esc(s.txt)}</button>`).join("")}</div></nav>`;
  const cuerpo = SECCIONES.map((s) => partes[s.id]
    ? `<div class="aj-sec" id="${s.id}" tabindex="-1"><h3 class="sect">${esc(s.txt)}</h3>${partes[s.id]}</div>` : "").join("");
  return `<div class="pfija">${cabeza()}${indice}${cuerpo}</div>`;
}

/**
 * Mi perfil (F-30): año de nacimiento, sexo, estatura y (H10, F-57) peso
 * actual. Privado. El peso es el mismo dato que Progreso → Yo → Cuerpo.
 * @param {object} op
 * @param {object} op.privado   perfil privado guardado
 * @param {object} op.campos    borrador {anio, sexo, estatura, peso} (lo tecleado sin guardar)
 * @param {string} op.hoy
 * @param {number|null} op.pesoSemana  promedio de peso de esta semana (de Cuerpo)
 * @param {{fecha, pesoKg}|null} [op.ultimo]   último peso anotado
 * @param {{fecha, pesoKg}|null} [op.inicial]  primer peso anotado (peso inicial)
 */
export function perfilHTML({ privado, campos, hoy, pesoSemana, ultimo = null, inicial = null }) {
  const anio = campos.anio ?? (privado.anioNacimiento ?? "");
  const sexo = campos.sexo ?? (privado.sexo || "");
  const est = campos.estatura ?? (privado.estaturaCm != null ? f1(privado.estaturaCm) : "");
  const peso = campos.peso ?? (ultimo ? f1(ultimo.pesoKg) : "");
  const pesoInfo = [
    ultimo ? `anotado el ${fechaTabla(ultimo.fecha, hoy)}` : "sin datos todavía",
    pesoSemana != null ? `promedio de esta semana: ${f1(pesoSemana)} kg` : null,
    inicial && ultimo && inicial.fecha !== ultimo.fecha ? `peso inicial: ${f1(inicial.pesoKg)} kg (${fechaTabla(inicial.fecha, hoy)})` : null
  ].filter(Boolean).join(" · ");
  const edad = edadDe(privado.anioNacimiento, hoy);
  const op = (v, t) => `<option value="${v}"${sexo === v ? " selected" : ""}>${t}</option>`;
  return `<section class="panel ajuste">
      <h3>Mi perfil</h3>
      <p class="small">Privado. Sirve para calcular tus puntos de fuerza y, más adelante, tus calorías.</p>
      <div class="pf-grid">
        <label class="cu-campo"><span class="lbl">Año de nacimiento</span>
          <input class="field" id="pf-anio" type="text" inputmode="numeric" maxlength="4" autocomplete="bday-year" value="${esc(anio)}" placeholder="1990"></label>
        <label class="cu-campo"><span class="lbl">Sexo (opcional)</span>
          <select class="field" id="pf-sexo">${op("", "Sin indicar")}${op("hombre", "Hombre")}${op("mujer", "Mujer")}${op("nd", "Prefiero no decir")}</select></label>
        <label class="cu-campo"><span class="lbl">Estatura (cm)</span>
          <input class="field" id="pf-estatura" type="text" inputmode="decimal" autocomplete="off" value="${esc(est)}" placeholder="172"></label>
        <label class="cu-campo"><span class="lbl">Peso actual (kg)</span>
          <input class="field" id="pf-peso" type="text" inputmode="decimal" autocomplete="off" value="${esc(peso)}" placeholder="78,5" aria-describedby="pf-peso-info"></label>
      </div>
      <p class="small" id="pf-peso-info">Peso: ${esc(pesoInfo)}. Al guardar un peso nuevo, queda anotado hoy en Progreso → Yo → Cuerpo.</p>
      <p class="small mono">${edad != null ? `Edad: ${edad} años` : "Edad: —"}</p>
      <div class="btns"><button class="btn primary" type="button" data-accion="guardar-perfil">Guardar perfil</button></div>
    </section>`;
}

/**
 * Mi equipo: peso de barra y máquina (F-29) y equipo de mi gimnasio (F-22).
 * @param {object} op
 * @param {Array} op.items   para miEquipoHTML()
 * @param {Set} op.equipoNo  equipos no disponibles
 * @param {{lista: number[], defecto: number[], borrador: string}} [op.discos] (H13, F-41) discos del gimnasio
 */
export function miEquipoSeccionHTML({ items, equipoNo, discos = null }) {
  const casillas = EQUIPO_AJUSTES.map((q) => `<label class="eq">
      <input type="checkbox" data-equipo="${esc(q.id)}"${equipoNo.has(q.id) ? "" : " checked"}>
      <span>${esc(q.txt)}</span>
    </label>`).join("");
  return `<section class="panel ajuste">
      <h3>Barra y máquinas</h3>
      <p class="small">Cómo se carga cada máquina en tu gimnasio y cuánto pesan la barra o la máquina sin discos. En la casilla anotas solo los discos (o el número de la pila); la app suma este peso para el 1RM, las mejoras y la sugerencia.</p>
      ${miEquipoHTML(items)}
    </section>
    ${discos ? discosHTML(discos) : ""}
    <section class="panel ajuste">
      <h3>Equipo de mi gimnasio</h3>
      <p class="small">Desmarca lo que no hay en tu gimnasio: esos ejercicios se ocultan de las alternativas y en Recomendados se ven atenuados. Tu elección habitual nunca se oculta. El peso corporal siempre está disponible.</p>
      <fieldset class="equipos"><legend class="sr">Equipo disponible en tu gimnasio</legend>${casillas}</fieldset>
    </section>`;
}

/**
 * H13 (F-41): "Discos de mi gimnasio": chips para quitar o volver a poner cada
 * medida (las de por defecto y las agregadas) y un campo para agregar otra.
 */
function discosHTML({ lista, defecto, borrador }) {
  const todos = [...new Set([...defecto, ...lista])].sort((a, b) => b - a);
  const chips = todos.map((kg) => {
    const on = lista.includes(kg);
    return `<button class="chip-f disco${on ? " on" : ""}" type="button" data-accion="disco" data-kg="${kg}" aria-pressed="${on}"
      aria-label="Disco de ${fkg(kg)} kg${on ? "" : " (quitado)"}">${fkg(kg)}</button>`;
  }).join("");
  return `<section class="panel ajuste">
      <h3>Discos de mi gimnasio</h3>
      <p class="small">Para la línea “Por lado” en la barra y en las máquinas de discos. Toca una medida para quitarla o volver a ponerla.</p>
      <div class="chips discos" role="group" aria-label="Discos disponibles (kg)">${chips}</div>
      <div class="frow">
        <input class="field" id="disco-nuevo" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done"
          value="${esc(borrador || "")}" placeholder="Otro disco (kg)" aria-label="Agregar un disco en kg (0,25 a 50)">
        <button class="btn" type="button" data-accion="disco-agregar">Agregar</button>
      </div>
    </section>`;
}

/** Casilla "Compartir mi progreso corporal con el grupo" (dentro de la sección Grupo). */
export function compartirCuerpoHTML({ on, conGrupo }) {
  return `<div class="aj-cuerpo">
      <label class="eq toggle"><input type="checkbox" id="aj-cuerpo"${on ? " checked" : ""}${conGrupo ? "" : " disabled"}>
        <span>Compartir mi progreso corporal con el grupo</span></label>
      <p class="small">${conGrupo
        ? "El grupo verá solo el cambio (por ejemplo, “−1,2 kg y −2 cm en 4 semanas”), nunca tu peso ni tu cintura."
        : "Disponible cuando estés en un grupo. El grupo vería solo el cambio, nunca tu peso ni tu cintura."}</p>
    </div>`;
}

/**
 * "Compartir mis puntos de fuerza con el grupo" (H11, apagado por defecto). Los
 * puntos dejan adivinar el peso corporal: solo los ve el grupo si se activa.
 * H11.1: se muestra siempre; si no se puede usar, sale desactivado con el
 * motivo (sin grupo / sin datos de puntos / sin peso). Si ya estaba activado,
 * se puede apagar igual.
 */
export function compartirFuerzaHTML({ on, conGrupo, hayPuntos = true, hayPeso = true }) {
  const motivo = !conGrupo ? "Necesitas estar en un grupo."
    : !hayPuntos ? "Los puntos todavía no están disponibles."
    : !hayPeso ? "Anota tu peso en Mi perfil." : "";
  const off = !!motivo && !on;
  return `<div class="aj-cuerpo">
      <label class="eq toggle"><input type="checkbox" id="aj-fuerza"${on ? " checked" : ""}${off ? " disabled" : ""}${motivo ? ` aria-describedby="aj-fuerza-m"` : ""}>
        <span>Compartir mis puntos de fuerza con el grupo</span></label>
      ${motivo ? `<p class="small aj-motivo" id="aj-fuerza-m">${esc(motivo)}</p>` : ""}
      <p class="small">El grupo verá tus puntos por grupo muscular y tu nivel. Como los puntos dependen de tu peso corporal, solo se comparten si lo activas.</p>
    </div>`;
}

/**
 * Cuenta: nombre visible, foto y correo, cerrar sesión, v1.2, Administración, versión y créditos (H17).
 */
export function cuentaHTML({ nombreCampo, nombreGoogle, nombre, usuario, esAdmin, version, avatar }) {
  return `<section class="panel ajuste">
      <h3>Tu nombre</h3>
      <p class="small">Es el nombre que se muestra en la app. Si lo dejas vacío, se usa el de tu cuenta de Google${nombreGoogle ? ` (${esc(nombreGoogle)})` : ""}.</p>
      <div class="frow">
        <input class="field" id="nombre-visible" type="text" maxlength="40" autocomplete="nickname" enterkeyhint="done"
          value="${esc(nombreCampo)}" placeholder="${esc(nombreGoogle || "Tu nombre")}" aria-label="Nombre visible">
        <button class="btn primary" type="button" data-accion="guardar-nombre">Guardar</button>
      </div>
    </section>
    <section class="panel ajuste">
      <h3>Cuenta</h3>
      <div class="cuenta">
        ${avatar}
        <span class="cuenta-nombre">${esc(nombre)}${usuario.email ? `<span class="small">${esc(usuario.email)}</span>` : ""}</span>
      </div>
      <div class="btns col">
        <button class="btn grande" type="button" data-accion="salir">Cerrar sesión</button>
        <a class="btn grande" href="../">Ir a la v1.2</a>
        ${esAdmin ? `<a class="btn grande" href="admin.html">Administración</a>` : ""}
      </div>
      <p class="small mono">Versión ${esc(version)}</p>
      <p class="small creditos">Animaciones 3D: personaje de MakeHuman (CC0)</p>
    </section>`;
}

/**
 * Datos: descargar mis datos en CSV (H15, F-46) y traer los datos de la v1.2 (H6).
 * @param {boolean} migrado
 * @param {{series: number, medidas: boolean}} [descarga] cuántas series hay y si hay medidas
 */
export function datosHTML(migrado, descarga = { series: 0, medidas: false }) {
  const n = descarga?.series || 0;
  const botones = [
    n > 0 ? `<button class="btn grande" type="button" data-accion="exportar-entrenamientos">Entrenamientos (CSV) <span class="small">· ${n} ${n === 1 ? "serie" : "series"}</span></button>` : "",
    descarga?.medidas ? `<button class="btn grande" type="button" data-accion="exportar-medidas">Peso y cintura (CSV)</button>` : ""
  ].join("");
  return `<section class="panel ajuste">
      <h3>Descargar mis datos</h3>
      <p class="small">Una copia de lo que anotaste, para abrir en Google Sheets o Excel. Solo tus datos.</p>
      ${botones ? `<div class="btns col">${botones}</div>` : `<p class="small">Todavía no anotaste series.</p>`}
    </section>
    <section class="panel ajuste">
      <h3>Datos de la v1.2</h3>
      <p class="small">${migrado
        ? "Ya trajiste tus datos. Si seguiste anotando en la v1.2, puedes traer lo nuevo: no se duplica nada."
        : "Trae tus registros y elecciones de la v1.2 (de este teléfono, de la hoja del grupo o de un respaldo). La v1.2 no cambia."}</p>
      <div class="btns col"><button class="btn grande" type="button" data-accion="abrir-migracion">Traer mis datos de la v1.2</button></div>
    </section>`;
}
