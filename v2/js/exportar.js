// Exportar mis datos (H15, F-46): CSV de los entrenamientos y de peso y cintura,
// pensado para Google Sheets y Excel en español.
// Solo lógica: sin pantalla y sin Firebase (se puede probar con Node).
//
// Formato: separador punto y coma, decimales con coma (62,5), UTF-8 con BOM
// (Excel muestra bien los acentos), saltos de línea \r\n y comillas solo en los
// campos que tienen ; comillas o saltos de línea (las comillas internas, dobles).
// Todo sale de lo que la app ya tiene cargado: sin consultas nuevas (funciona sin señal).
// Las reglas de la app no se repiten aquí: se usan las mismas funciones
// (registro.js, carga.js, programa.js, superserie.js).
import {
  tipoDe, camposDe, tipoSerie, filasRegistro, NOMBRE_TIPO, hayValores, seriesValidas
} from "./registro.js";
import { cargaTotal } from "./carga.js";
import { faseDeSesion, fechaValida } from "./programa.js";
import { etiquetasSuperserie } from "./superserie.js";

export const BOM = "﻿";
export const SEP = ";";
export const FIN = "\r\n";
export const TIPO_CSV = "text/csv;charset=utf-8";

export const COLUMNAS_ENTRENAMIENTOS = [
  "fecha", "semana", "fase", "rutina", "dia", "bloque", "ejercicio", "ejercicio_id", "solo_hoy", "superserie",
  "serie", "tipo", "caida", "kg", "reps", "seg", "peso_base_kg", "kg_total", "cuenta", "origen"
];
export const COLUMNAS_MEDIDAS = ["fecha", "peso_kg", "cintura_cm"];

// ---------- Formato CSV ----------

/** Un campo listo para el CSV: entre comillas si tiene ; comillas o saltos de línea. */
export function campoCSV(v) {
  const t = v == null ? "" : String(v);
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Número con coma decimal (62.5 → "62,5"); vacío si no es un número. */
export function numCSV(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "";
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

/** Texto CSV completo: BOM + encabezados + filas, con \r\n al final de cada línea. */
export function textoCSV(encabezados, filas) {
  const linea = (f) => f.map(campoCSV).join(SEP);
  return BOM + [encabezados, ...filas].map(linea).join(FIN) + FIN;
}

/** "gymbrosio-entrenamientos-2026-12-07.csv" / "gymbrosio-peso-cintura-2026-12-07.csv" */
export function nombreArchivo(cual, hoy) {
  return `gymbrosio-${cual === "medidas" ? "peso-cintura" : "entrenamientos"}-${hoy}.csv`;
}

// ---------- Entrenamientos ----------

const tieneValor = (v) => v != null && v !== "";
const algoAnotado = (s, campos) => !!s && campos.some((c) => tieneValor(s[c]));

/**
 * Fecha de inicio del programa vigente en `fecha`: la última entrada de
 * historialRutinas con `desde` ≤ fecha. Si no hay y el registro es de la rutina
 * actual (o no dice rutina), la fecha de inicio actual (la que usa la app).
 */
export function inicioEn(fecha, rutinaId, { historialRutinas = [], fechaInicio = null, rutinaActualId = null } = {}) {
  const lista = Array.isArray(historialRutinas) ? historialRutinas : [];
  let mejor = null;
  lista.forEach((h, k) => {
    // La entrada actual (la última) sin fecha usa la fecha de inicio de la app.
    const desde = fechaValida(h?.desde) ? h.desde
      : k === lista.length - 1 && h?.rutinaId === rutinaActualId && fechaValida(fechaInicio) ? fechaInicio : null;
    if (desde && desde <= fecha && (!mejor || desde >= mejor)) mejor = desde;
  });
  if (mejor) return mejor;
  if ((!rutinaId || rutinaId === rutinaActualId) && fechaValida(fechaInicio)) return fechaInicio;
  return null;
}

/**
 * Peso base que la app suma a ESE registro (0 si no suma nada): se pregunta a
 * cargaTotal con una serie de prueba, así manda la misma regla (pesoBaseKg
 * guardado, aplicarAAnteriores, cargaFija, placas).
 */
export function baseDeRegistro(r, equipo, e) {
  if (!e || tipoDe(e) !== "peso") return 0;
  const t = cargaTotal({ ...r, series: [{ kg: 0, reps: 1 }] }, equipo, e);
  const kg = t?.series?.[0]?.kg;
  return typeof kg === "number" && kg > 0 ? kg : 0;
}

/**
 * Filas del CSV de entrenamientos (una por serie y una por cada caída), en orden.
 * @param {object} op
 * @param {Iterable} op.registros          registros PROPIOS
 * @param {Map} op.ejercicios              librería (id → ejercicio)
 * @param {object|null} op.rutinaActual    rutina actual (con id, nombre, dias)
 * @param {(id) => object|null} op.rutinaDe rutina cargada por id (o null)
 * @param {(ejId) => object|undefined} op.equipoDe documento de equipo propio
 * @param {object|null} op.programa        config/programa
 * @param {string|null} op.fechaInicio     fecha de inicio actual (o la propuesta de la app)
 * @param {Array} op.historialRutinas      usuarios/{uid}.historialRutinas
 * @returns {{filas: Array<Array<string>>, series: number}} series = filas sin las caídas
 */
export function filasEntrenamientos({
  registros, ejercicios, rutinaActual = null, rutinaDe = () => null, equipoDe = () => undefined,
  programa = null, fechaInicio = null, historialRutinas = []
}) {
  const lib = ejercicios || new Map();
  const nombresFase = new Map((Array.isArray(programa?.fases) ? programa.fases : []).filter((f) => f?.id).map((f) => [f.id, f.nombre || f.id]));
  const rutinaPorId = (id) => (!id || id === rutinaActual?.id ? rutinaActual : rutinaDe(id) || null);

  // 1. Registros con algo anotado, con su posición en el día (como el Historial).
  const porFecha = new Map();
  for (const r of registros || []) {
    if (!r?.fecha || !r.ejercicioId || !hayValores(r.series)) continue;
    const rut = rutinaPorId(r.rutinaId);
    const i = rut && r.diaId ? (rut.dias || []).findIndex((d) => d.id === r.diaId) : -1;
    const dia = i >= 0 ? rut.dias[i] : null;
    const j = dia ? (dia.bloques || []).findIndex((b) => b.id === r.bloqueId) : -1;
    const e = lib.get(r.ejercicioId);
    const item = {
      r, e, rut, dia, i, j, bloque: j >= 0 ? dia.bloques[j] : null,
      nombre: e?.nombre || r.ejercicioId, orden: (i >= 0 ? i : 99) * 100 + (j >= 0 ? j : 99)
    };
    if (!porFecha.has(r.fecha)) porFecha.set(r.fecha, []);
    porFecha.get(r.fecha).push(item);
  }

  const filas = [];
  let series = 0;
  const fechas = [...porFecha.keys()].sort();
  for (const fecha of fechas) {
    const lista = porFecha.get(fecha);
    lista.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es") || String(a.r.id || "").localeCompare(String(b.r.id || "")));
    // Superseries: A1/A2 con la misma función que el Historial (solo registros con series).
    const conSeries = lista.filter((x) => seriesValidas(x.r.series, tipoDe(x.e)).length).map((x) => x.r);
    const et = etiquetasSuperserie(conSeries, (r) => lista.find((x) => x.r === r).orden);

    for (const x of lista) {
      const { r, e } = x;
      const tipo = tipoDe(e);
      const campos = camposDe(tipo);
      const inicio = inicioEn(fecha, r.rutinaId, { historialRutinas, fechaInicio, rutinaActualId: rutinaActual?.id });
      const { n, fase } = programa && inicio ? faseDeSesion(programa, inicio, fecha) : { n: null, fase: null };
      const nombreFase = r.fase ? nombresFase.get(r.fase) || r.fase : fase?.nombre || "";
      const base = baseDeRegistro(r, equipoDe(r.ejercicioId), e);
      const esPeso = !!e && tipo === "peso";
      const comun = [
        fecha,
        Number.isInteger(n) && n >= 1 ? String(n) : "",
        nombreFase,
        x.rut ? x.rut.nombre || x.rut.id : r.rutinaId || "",
        x.dia ? `D${x.i + 1} ${x.dia.corto || x.dia.nombre}` : r.diaId || "",
        x.bloque ? x.bloque.nombre || x.bloque.id : r.bloqueId || "",
        x.nombre,
        r.ejercicioId,
        r.soloHoy ? "sí" : "",
        et.get(r) || ""
      ];
      const origen = r.origen || "v2"; // v2, v1-telefono, v1-hoja o v1-respaldo
      const valores = (o) => ["kg", "reps", "seg"].map((c) => (campos.includes(c) ? numCSV(o?.[c]) : ""));
      // Total = discos + peso base (kg vacío con reps cuenta como 0, igual que en la app).
      const pesos = (o) => {
        if (!esPeso) return ["", ""];
        const kg = typeof o?.kg === "number" ? o.kg : o?.reps > 0 ? 0 : null;
        const total = kg != null ? kg + base : null;
        return [base > 0 ? numCSV(base) : "", numCSV(total)];
      };

      for (const f of filasRegistro(r.series, 0)) {
        const s = f.s;
        const t = tipoSerie(s);
        const caidas = t === "drop" && Array.isArray(s.caidas) ? s.caidas : [];
        const hayCaidas = caidas.some((c) => algoAnotado(c, ["kg", "reps"]));
        // Serie vacía (o con un tipo marcado sin números): no hay nada que exportar.
        // La numeración sigue la de la tarjeta (filasRegistro), así que no se corre.
        if (!algoAnotado(s, campos) && !hayCaidas) continue;
        const etiqueta = f.c != null ? `C${f.c + 1}` : String(f.k + 1);
        const cuenta = seriesValidas([s], tipo).length > 0;
        series++;
        filas.push([...comun, etiqueta, NOMBRE_TIPO[t], "", ...valores(s), ...pesos(s), cuenta ? "sí" : "no", origen]);
        caidas.forEach((c, ci) => {
          if (!algoAnotado(c, ["kg", "reps"])) return;
          filas.push([...comun, etiqueta, NOMBRE_TIPO.drop, String(ci + 1), ...valores(c), ...pesos(c), "no", origen]);
        });
      }
    }
  }
  return { filas, series };
}

/** CSV de entrenamientos: {texto, filas (líneas sin el encabezado), series}. */
export function csvEntrenamientos(op) {
  const { filas, series } = filasEntrenamientos(op);
  return { texto: textoCSV(COLUMNAS_ENTRENAMIENTOS, filas), filas: filas.length, series };
}

/** Cuántas series se exportan (para el botón "· 412 series"; sin las caídas). */
export const contarSeries = (op) => filasEntrenamientos(op).series;

// ---------- Peso y cintura ----------

/** Filas de las medidas con peso o cintura, por fecha. */
export function filasMedidas(medidas) {
  return (Array.isArray(medidas) ? medidas : [])
    .filter((m) => m && fechaValida(m.fecha) && (typeof m.pesoKg === "number" || typeof m.cinturaCm === "number"))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
    .map((m) => [m.fecha, numCSV(m.pesoKg), numCSV(m.cinturaCm)]);
}

/** ¿Hay alguna medida para exportar? */
export const hayMedidas = (medidas) => filasMedidas(medidas).length > 0;

/** CSV de peso y cintura: {texto, filas}. */
export function csvMedidas(medidas) {
  const filas = filasMedidas(medidas);
  return { texto: textoCSV(COLUMNAS_MEDIDAS, filas), filas: filas.length };
}
