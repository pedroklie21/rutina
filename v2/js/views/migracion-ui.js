// Pantalla "Traer mis datos de la v1.2" (H6), dentro de Progreso → Ajustes.
// Tiene su propio estado; rutina.js le pasa los clics y los cambios que
// empiezan con "mig-" y la repinta con `repintar()`.
//
// Flujo: elegir una fuente (este teléfono, hoja del grupo o respaldo .json)
// → vista previa con conteos (lee del servidor lo que ya hay en la v2)
// → "Traer" (pide confirmación) → resumen.
// La v1.2 nunca se toca: las claves rutina-* solo se leen (migracion.js).
import { esc } from "../util.js";
import { fechaCorta } from "../registro.js";
import { confirmar } from "../confirmar.js";
import { aviso } from "../aviso.js";
import { leerParaMigrar, leerRutina, escribirMigracion } from "../db.js";
import {
  RUTINA_V1, ORIGENES, leerV1, entradasTelefono, leerRespaldo, entradasHoja, nombresHoja, filtrarPorNombre,
  leerLinkHoja, urlHoja, traducir, planear, eleccionesATraer, resumenEntradas, cargarTabla
} from "../migracion.js";

const ESPERA_HOJA = 20000;

/** "3 oct 2026" */
const fechaLarga = (f) => `${fechaCorta(f)} ${String(f).slice(0, 4)}`;
const rangoTxt = (r) => (r ? (r.desde === r.hasta ? fechaLarga(r.desde) : `del ${fechaLarga(r.desde)} al ${fechaLarga(r.hasta)}`) : "");
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * @param {object} op
 * @param {{uid: string}} op.usuario
 * @param {() => object} op.contenido      contenido cargado (rutina, ejercicios…)
 * @param {() => string|null} op.grupoEfectivo  grupo confirmado o null
 * @param {() => void} op.repintar
 * @param {() => void} op.alCerrar          volver a Ajustes
 */
export function crearMigracion({ usuario, contenido, grupoEfectivo, repintar, alCerrar }) {
  let v1 = leerV1();
  let fuente = null;            // "telefono" | "hoja" | "respaldo"
  let hoja = null;              // {cargando, error, entradas, nombres, clave}
  let campoLink = "", campoCodigo = "";
  let respaldo = null;          // {archivo, datos, error}
  let previa = null;            // {cargando, error, ...}
  let escribiendo = null;       // {hechos, total}
  let resumen = null;
  let turno = 0;                // descarta vistas previas viejas

  /** Al abrir la pantalla: se vuelve a leer la v1.2 (solo lectura). */
  function abrir(fuenteInicial = null) {
    if (escribiendo) return;
    v1 = leerV1();
    resumen = null;
    previa = null;
    fuente = null;
    turno++;
    if (fuenteInicial) elegirFuente(fuenteInicial, false);
  }

  /** Al volver la señal: si la vista previa falló, se vuelve a calcular. */
  function reintentar() {
    if (escribiendo || !previa?.error) return;
    calcularPrevia();
    repintar();
  }

  // ---------- Fuentes ----------
  const telefono = () => resumenEntradas(entradasTelefono(v1.log));

  function elegirFuente(f, pintarYa = true) {
    if (escribiendo || f === fuente) return;
    fuente = f;
    previa = null;
    resumen = null;
    turno++;
    if (f === "telefono") calcularPrevia();
    else if (f === "hoja" && hoja?.clave) calcularPrevia();
    else if (f === "respaldo" && respaldo?.datos) calcularPrevia();
    if (pintarYa) repintar();
  }

  async function leerHoja() {
    if (hoja?.cargando) return;
    const datos = v1.group && !campoLink.trim() ? v1.group : leerLinkHoja(campoLink, campoCodigo);
    if (datos.error) {
      hoja = { error: datos.error };
      return repintar();
    }
    if (!navigator.onLine) {
      hoja = { error: "Sin señal: necesitas conexión para leer la hoja." };
      return repintar();
    }
    hoja = { cargando: true };
    previa = null;
    repintar();
    const ctl = new AbortController();
    const tope = setTimeout(() => ctl.abort(), ESPERA_HOJA);
    try {
      const r = await fetch(urlHoja(datos.url, datos.code), { signal: ctl.signal });
      const j = await r.json();
      if (!j?.ok) {
        hoja = { error: j?.error === "codigo" ? "Código de grupo incorrecto." : "La hoja respondió con un error." + (j?.error ? ` (${j.error})` : "") };
        return;
      }
      const entradas = entradasHoja(j.rows);
      const nombres = nombresHoja(entradas, v1.profile?.uid);
      const pre = nombres.find((x) => x.preseleccion);
      hoja = { entradas, nombres, clave: pre?.clave || (nombres.length === 1 ? nombres[0].clave : null) };
      if (hoja.clave) calcularPrevia();
    } catch {
      hoja = { error: navigator.onLine ? "No se pudo conectar con la hoja. Revisa el link." : "Sin señal: necesitas conexión para leer la hoja." };
    } finally {
      clearTimeout(tope);
      repintar();
    }
  }

  function elegirNombre(clave) {
    if (!hoja?.entradas || hoja.clave === clave) return;
    hoja = { ...hoja, clave };
    calcularPrevia();
    repintar();
  }

  function leerArchivo(input) {
    const f = input.files?.[0];
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      const datos = leerRespaldo(String(fr.result || ""));
      respaldo = datos ? { archivo: f.name, datos } : { archivo: f.name, error: "Ese archivo no es un respaldo de la v1.2." };
      previa = null;
      if (datos && fuente === "respaldo") calcularPrevia();
      repintar();
    };
    fr.onerror = () => { respaldo = { archivo: f.name, error: "No se pudo leer el archivo." }; repintar(); };
    fr.readAsText(f);
  }

  /** Entradas y elecciones de la fuente elegida. */
  function datosFuente() {
    if (fuente === "telefono") return { entradas: entradasTelefono(v1.log), choices: v1.choices, origen: ORIGENES.telefono };
    if (fuente === "hoja" && hoja?.clave) return { entradas: filtrarPorNombre(hoja.entradas, hoja.clave), choices: null, origen: ORIGENES.hoja };
    if (fuente === "respaldo" && respaldo?.datos) return { entradas: respaldo.datos.entradas, choices: respaldo.datos.choices, origen: ORIGENES.respaldo };
    return null;
  }

  // ---------- Vista previa ----------
  async function calcularPrevia() {
    const f = datosFuente();
    if (!f) return;
    const mio = ++turno;
    if (!navigator.onLine) {
      previa = { error: "Sin señal: necesitas conexión para revisar y traer tus datos." };
      return;
    }
    previa = { cargando: true };
    try {
      const c = contenido();
      const [tabla, rutina, actual] = await Promise.all([
        cargarTabla(),
        c?.rutina?.id === RUTINA_V1 ? c.rutina : leerRutina(RUTINA_V1),
        leerParaMigrar(usuario.uid, RUTINA_V1)
      ]);
      if (mio !== turno) return;
      if (!rutina) throw Object.assign(new Error("rutina"), { code: "sin-rutina" });
      const t = traducir(f.entradas, { tabla, rutina, uid: usuario.uid, grupoId: grupoEfectivo(), origen: f.origen });
      const plan = planear(t.registros, actual.existentes);
      const elecciones = f.choices ? eleccionesATraer(f.choices, tabla, actual.elecciones) : {};
      previa = { ...t, plan, elecciones, origen: f.origen };
    } catch (e) {
      if (mio !== turno) return;
      const sinSenal = e?.code === "unavailable" || !navigator.onLine;
      previa = {
        error: sinSenal ? "Sin señal: necesitas conexión para revisar y traer tus datos."
          : e?.code === "sin-rutina" ? "La rutina de la v1.2 no está cargada en la v2. Avisa al administrador."
            : "No se pudo revisar lo que ya tienes en la v2." + (e?.code ? ` (${e.code})` : "")
      };
    }
    repintar();
  }

  // ---------- Traer ----------
  async function traer() {
    if (escribiendo || !previa?.plan) return;
    if (!navigator.onLine) return aviso("Sin señal: necesitas conexión para traer tus datos.");
    const ids = [...previa.plan.nuevos, ...previa.plan.actualizar];
    const nEl = Object.keys(previa.elecciones).length;
    if (!ids.length && !nEl) return;
    const partes = [];
    if (ids.length) partes.push(plural(ids.length, "registro", "registros"));
    if (nEl) partes.push(plural(nEl, "elección", "elecciones"));
    const ok = await confirmar({
      titulo: `¿Traer ${partes.join(" y ")}?`,
      texto: "Se guardan en tu cuenta. Lo que anotaste en la v2 no se toca y la v1.2 queda igual.",
      si: "Traer", no: "Cancelar"
    });
    if (!ok || escribiendo) return;
    const p = previa;
    const registros = new Map(ids.map((id) => [id, p.registros.get(id)]));
    escribiendo = { hechos: 0, total: ids.length };
    repintar();
    try {
      await escribirMigracion(usuario.uid, { rutinaId: RUTINA_V1, registros, elecciones: p.elecciones, origen: p.origen },
        (hechos, total) => { escribiendo = { hechos, total }; repintar(); });
      resumen = {
        nuevos: p.plan.nuevos.length, actualizados: p.plan.actualizar.length, yaEnV2: p.plan.yaEnV2.length,
        yaTraidos: p.plan.yaTraidos.length, noReconocidas: p.noReconocidas.length, elecciones: nEl
      };
      previa = null;
      aviso("Listo: tus datos de la v1.2 ya están en la v2.");
    } catch (e) {
      const hechos = e?.hechos || 0;
      aviso(`No se pudo terminar${hechos ? ` (se guardaron ${hechos} de ${ids.length})` : ""}. Inténtalo otra vez: no se duplica nada.` +
        (e?.code ? ` (${e.code})` : ""), { ms: 9000 });
      calcularPrevia();
    } finally {
      escribiendo = null;
      repintar();
    }
  }

  // ---------- HTML ----------
  function fuenteHTML(id, titulo, detalle, deshabilitada = false) {
    const on = fuente === id;
    return `<button class="mig-fuente" type="button" role="radio" aria-checked="${on}" data-accion="mig-fuente" data-fuente="${id}"
        ${deshabilitada ? "disabled" : ""}>
        <span class="radio k-a" aria-hidden="true"></span>
        <span class="body"><span class="name">${esc(titulo)}</span><span class="small">${esc(detalle)}</span></span>
      </button>`;
  }

  function hojaHTML() {
    if (fuente !== "hoja") return "";
    const conectada = !!v1.group;
    let html = `<div class="mig-sub">`;
    if (conectada) html += `<p class="small">Este teléfono tiene la hoja del grupo conectada en la v1.2.</p>`;
    html += `<details class="mig-otra"${!conectada || campoLink || campoCodigo ? " open" : ""}>
        <summary>${conectada ? "Usar otra hoja" : "Link y código de la hoja"}</summary>
        <label class="mig-campo"><span class="small">Link de la hoja o link de invitación de la v1.2</span>
          <input class="field" id="mig-link" type="url" inputmode="url" autocomplete="off" value="${esc(campoLink)}" placeholder="https://script.google.com/…/exec"></label>
        <label class="mig-campo"><span class="small">Código del grupo</span>
          <input class="field" id="mig-codigo" type="text" autocomplete="off" value="${esc(campoCodigo)}"></label>
      </details>
      <button class="btn primary" type="button" data-accion="mig-leer-hoja" ${hoja?.cargando ? "disabled" : ""}>${hoja?.cargando ? "Leyendo la hoja…" : "Leer la hoja"}</button>`;
    if (hoja?.error) html += `<p class="error" role="alert">${esc(hoja.error)}</p>`;
    if (hoja?.nombres) {
      html += hoja.nombres.length
        ? `<fieldset class="mig-nombres"><legend>¿Cuál de estos eres?</legend>
            ${hoja.nombres.map((x) => `<label class="eq"><input type="radio" name="mig-nombre" value="${esc(x.clave)}"${x.clave === hoja.clave ? " checked" : ""}>
              <span>${esc(x.nombre)} <span class="small">· ${plural(x.n, "registro", "registros")}</span></span></label>`).join("")}
          </fieldset>`
        : `<p class="small">La hoja no tiene registros.</p>`;
    }
    return html + `</div>`;
  }

  function respaldoHTML() {
    if (fuente !== "respaldo") return "";
    return `<div class="mig-sub">
        <label class="mig-campo"><span class="small">Elige el archivo que descargaste en la v1.2 (Progreso → Ajustes → Descargar respaldo)</span>
          <input class="field" id="mig-archivo" type="file" accept=".json,application/json"></label>
        ${respaldo?.error ? `<p class="error" role="alert">${esc(respaldo.error)}</p>` : ""}
        ${respaldo?.datos ? `<p class="small">Archivo: ${esc(respaldo.archivo)}${respaldo.datos.profile?.name ? ` · ${esc(respaldo.datos.profile.name)}` : ""}</p>` : ""}
      </div>`;
  }

  function diaV1(day, slot) {
    const n = String(day || "").replace(/\D/g, "");
    return n ? `Día ${n} · ejercicio ${(+slot || 0) + 1}` : String(day || "?");
  }

  function previaHTML() {
    if (!previa) return "";
    if (previa.cargando) return `<p class="small" role="status">Revisando lo que ya tienes en la v2…</p>`;
    if (previa.error) return `<p class="error" role="alert">${esc(previa.error)}</p>`;
    const { plan, noReconocidas, rango, elecciones, vacias } = previa;
    const nEl = Object.keys(elecciones).length;
    const aEscribir = plan.nuevos.length + plan.actualizar.length;
    const fila = (n, txt, cls = "") => `<li class="${cls}"><b>${n}</b><span>${esc(txt)}</span></li>`;
    const lista = noReconocidas.length
      ? `<details class="mig-norec"><summary>Ver los no reconocidos</summary><ul>
          ${noReconocidas.slice(0, 100).map((x) => `<li>${esc(fechaCorta(x.fecha))} · ${esc(diaV1(x.day, x.slot))} · ${esc(x.opt || "sin nombre")}</li>`).join("")}
          ${noReconocidas.length > 100 ? `<li>… y ${noReconocidas.length - 100} más</li>` : ""}
        </ul></details>` : "";
    return `<section class="mig-previa" aria-label="Vista previa">
        <h4 class="sec">Vista previa</h4>
        ${rango ? `<p class="small">Registros ${esc(rangoTxt(rango))}</p>` : ""}
        <ul class="mig-conteos">
          ${fila(plan.nuevos.length, "registros nuevos", plan.nuevos.length ? "ok" : "")}
          ${fila(plan.actualizar.length, "a actualizar (los traídos antes, con cambios en la v1.2)")}
          ${fila(plan.yaEnV2.length, "ya estaban en la v2 (no se tocan)")}
          ${plan.yaTraidos.length ? fila(plan.yaTraidos.length, "ya traídos antes, sin cambios") : ""}
          ${fila(noReconocidas.length, "no reconocidos (no se traen)", noReconocidas.length ? "warn" : "")}
          ${previa.origen === ORIGENES.hoja ? "" : fila(nEl, "elecciones habituales a traer (solo donde no tienes una)")}
        </ul>
        ${lista}
        ${vacias ? `<p class="small">${plural(vacias, "entrada vacía", "entradas vacías")} (sin series) no se cuenta.</p>` : ""}
        ${aEscribir || nEl
          ? `<button class="btn primary grande" type="button" data-accion="mig-traer">Traer</button>`
          : `<p class="small">No hay nada nuevo para traer desde esta fuente.</p>`}
      </section>`;
  }

  function html() {
    const tel = telefono();
    const cabeza = `<div class="mig-cab">
        <button class="btn quiet" type="button" data-accion="mig-cerrar">← Ajustes</button>
      </div>
      <h3 id="mig-t" tabindex="-1">Traer mis datos de la v1.2</h3>
      <p class="small">Copia tus registros de la v1.2 a tu cuenta. Puedes repetirlo: nunca se duplica nada ni se pisa lo que anotaste en la v2. La v1.2 no cambia.</p>`;
    if (escribiendo) {
      return `<section class="panel ajuste mig">${cabeza}
          <p class="mig-prog" role="status">Guardando… ${escribiendo.hechos}/${escribiendo.total}</p>
          <p class="small">No cierres la app hasta que termine.</p></section>`;
    }
    if (resumen) {
      const r = resumen;
      return `<section class="panel ajuste mig">${cabeza}
          <h4 class="sec">Listo</h4>
          <ul class="mig-conteos">
            <li class="ok"><b>${r.nuevos}</b><span>registros nuevos</span></li>
            <li><b>${r.actualizados}</b><span>actualizados</span></li>
            <li><b>${r.yaEnV2}</b><span>ya estaban en la v2 (no se tocaron)</span></li>
            ${r.yaTraidos ? `<li><b>${r.yaTraidos}</b><span>ya traídos antes</span></li>` : ""}
            <li class="${r.noReconocidas ? "warn" : ""}"><b>${r.noReconocidas}</b><span>no reconocidos</span></li>
            <li><b>${r.elecciones}</b><span>elecciones habituales</span></li>
          </ul>
          <p class="small">Tus registros ya se ven en Progreso y en "la vez pasada". Si sigues anotando en la v1.2, vuelve aquí para traer lo nuevo.</p>
          <div class="btns col"><button class="btn grande" type="button" data-accion="mig-cerrar">Volver a Ajustes</button></div>
        </section>`;
    }
    return `<section class="panel ajuste mig">${cabeza}
        ${navigator.onLine ? "" : `<p class="error" role="alert">Sin señal: necesitas conexión para traer tus datos.</p>`}
        <h4 class="sec">¿De dónde?</h4>
        <div class="mig-fuentes" role="radiogroup" aria-label="Fuente de los datos">
          ${fuenteHTML("telefono", "Este teléfono",
            tel.n ? `${plural(tel.n, "registro", "registros")} ${rangoTxt(tel.rango)}` : "No hay datos de la v1.2 en este teléfono", !tel.n)}
          ${fuenteHTML("hoja", "Hoja del grupo", "Si usaste la v1.2 en otro teléfono o navegador")}
          ${fuenteHTML("respaldo", "Archivo de respaldo", "El .json que descargaste en la v1.2")}
        </div>
        ${hojaHTML()}${respaldoHTML()}
        ${previaHTML()}
      </section>`;
  }

  // ---------- Eventos (los pasa rutina.js) ----------
  function clic(t) {
    const a = t.dataset.accion;
    if (a === "mig-fuente") elegirFuente(t.dataset.fuente);
    else if (a === "mig-leer-hoja") leerHoja();
    else if (a === "mig-traer") traer();
    else if (a === "mig-cerrar") { if (!escribiendo) alCerrar(); }
  }

  function entrada(t) {
    if (t.id === "mig-link") campoLink = t.value;
    else if (t.id === "mig-codigo") campoCodigo = t.value;
  }

  function cambio(t) {
    if (t.id === "mig-archivo") leerArchivo(t);
    else if (t.name === "mig-nombre") elegirNombre(t.value);
  }

  return { abrir, reintentar, html, clic, entrada, cambio, ocupado: () => !!escribiendo };
}
