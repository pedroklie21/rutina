// Pruebas del H15 (F-46): exportar mis datos en CSV (Sheets y Excel en español).
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  campoCSV, numCSV, textoCSV, nombreArchivo, inicioEn, baseDeRegistro,
  filasEntrenamientos, csvEntrenamientos, contarSeries, csvMedidas, filasMedidas, hayMedidas,
  COLUMNAS_ENTRENAMIENTOS, COLUMNAS_MEDIDAS, BOM
} from "../v2/js/exportar.js";
import { seriesValidas, tipoDe } from "../v2/js/registro.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const rutina = leer("../v2/data/rutinas/bloque-2.json");
const programa = leer("../v2/data/programa.json");
const COL = Object.fromEntries(COLUMNAS_ENTRENAMIENTOS.map((c, i) => [c, i]));

/** Lector de CSV con ; (comillas y saltos de línea dentro de un campo). */
function leerCSV(texto) {
  const t = texto.startsWith(BOM) ? texto.slice(1) : texto;
  const filas = [];
  let fila = [], campo = "", comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ";") { fila.push(campo); campo = ""; }
    else if (c === "\r" && t[i + 1] === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; i++; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

const reg = (o) => ({ rutinaId: "bloque-2", origen: "v2", soloHoy: false, ...o });
const base = (extra = {}) => ({
  ejercicios: lib, rutinaActual: rutina, rutinaDe: () => null, equipoDe: () => undefined,
  programa, fechaInicio: "2026-11-16", historialRutinas: [{ rutinaId: "bloque-2", desde: "2026-11-16" }], ...extra
});
const filas = (registros, extra) => filasEntrenamientos({ ...base(extra), registros }).filas;
const col = (f, c) => f[COL[c]];

test("encabezados en el orden pedido", () => {
  assert.equal(COLUMNAS_ENTRENAMIENTOS.join(";"),
    "fecha;semana;fase;rutina;dia;bloque;ejercicio;ejercicio_id;solo_hoy;superserie;serie;tipo;caida;kg;reps;seg;peso_base_kg;kg_total;cuenta;origen");
  assert.equal(COLUMNAS_MEDIDAS.join(";"), "fecha;peso_kg;cintura_cm");
});

test("campos con ; comillas y saltos de línea van entre comillas", () => {
  assert.equal(campoCSV("Press; banca"), '"Press; banca"');
  assert.equal(campoCSV('Curl "martillo"'), '"Curl ""martillo"""');
  assert.equal(campoCSV("dos\nlíneas"), '"dos\nlíneas"');
  assert.equal(campoCSV("con\r\nretorno"), '"con\r\nretorno"');
  assert.equal(campoCSV("normal, con coma"), "normal, con coma");
  assert.equal(campoCSV(null), "");
  const t = textoCSV(["a", "b"], [['x;y', 'di "hola"\notra']]);
  assert.deepEqual(leerCSV(t), [["a", "b"], ["x;y", 'di "hola"\notra']]);
});

test("decimales con coma, BOM al inicio y \\r\\n", () => {
  assert.equal(numCSV(62.5), "62,5");
  assert.equal(numCSV(1.25), "1,25");
  assert.equal(numCSV(1000), "1000");
  assert.equal(numCSV(0), "0");
  assert.equal(numCSV(null), "");
  assert.equal(numCSV(NaN), "");
  const t = textoCSV(["a"], [["1"], ["2"]]);
  assert.ok(t.startsWith("﻿a\r\n"));
  assert.equal(t, "﻿a\r\n1\r\n2\r\n");
  assert.ok(!/[^\r]\n/.test(t), "todos los saltos son \\r\\n");
});

test("nombres de archivo con la fecha de la descarga", () => {
  assert.equal(nombreArchivo("entrenamientos", "2026-12-07"), "gymbrosio-entrenamientos-2026-12-07.csv");
  assert.equal(nombreArchivo("medidas", "2026-12-07"), "gymbrosio-peso-cintura-2026-12-07.csv");
});

test("calentamientos C1, C2 (no cuentan), al fallo y drop set con 2 caídas", () => {
  const f = filas([reg({
    id: "r1", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra", fase: "progresion", pesoBaseKg: 20,
    series: [
      { kg: 10, reps: 12, tipo: "calentamiento" }, { kg: 20, reps: 8, tipo: "calentamiento" },
      { kg: 40, reps: 8 }, { kg: 42.5, reps: 7, tipo: "fallo" },
      { kg: 40, reps: 8, tipo: "drop", caidas: [{ kg: 30, reps: 6 }, { kg: 20, reps: 5 }] }
    ]
  })]);
  assert.deepEqual(f.map((x) => col(x, "serie")), ["C1", "C2", "1", "2", "3", "3", "3"]);
  assert.deepEqual(f.map((x) => col(x, "tipo")), ["calentamiento", "calentamiento", "normal", "al fallo", "drop set", "drop set", "drop set"]);
  assert.deepEqual(f.map((x) => col(x, "caida")), ["", "", "", "", "", "1", "2"]);
  assert.deepEqual(f.map((x) => col(x, "cuenta")), ["no", "no", "sí", "sí", "sí", "no", "no"]);
  assert.deepEqual(f.map((x) => col(x, "kg")), ["10", "20", "40", "42,5", "40", "30", "20"]);
  assert.deepEqual(f.map((x) => col(x, "reps")), ["12", "8", "8", "7", "8", "6", "5"]);
  // Las que cuentan coinciden con la regla única de la app.
  const r = { series: [{ kg: 10, reps: 12, tipo: "calentamiento" }, { kg: 40, reps: 8 }] };
  assert.equal(seriesValidas(r.series, "peso").length, 1);
  assert.equal(filasEntrenamientos({ ...base(), registros: [reg({ id: "x", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra",
    series: [{ kg: 40, reps: 8, tipo: "drop", caidas: [{ kg: 30, reps: 6 }, { kg: 20, reps: 5 }] }] })] }).series, 1, "las caídas no suman series");
});

test("peso base: barra con pesoBaseKg guardado (base y total, también en calentamientos y caídas)", () => {
  const f = filas([reg({
    id: "r1", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra", pesoBaseKg: 20,
    series: [{ kg: 10, reps: 12, tipo: "calentamiento" }, { kg: 40, reps: 8, tipo: "drop", caidas: [{ kg: 22.5, reps: 6 }] }]
  })]);
  assert.deepEqual(f.map((x) => [col(x, "peso_base_kg"), col(x, "kg_total")]), [["20", "30"], ["20", "60"], ["20", "42,5"]]);
});

test("máquina de placas con cargaFija (pesoBaseKg: 0): sin base y total = kg", () => {
  assert.equal(lib.get("press-pecho-maquina").cargaFija, true);
  const f = filas([reg({
    id: "r1", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "zz", ejercicioId: "press-pecho-maquina", pesoBaseKg: 0,
    series: [{ kg: 55, reps: 10 }]
  })], { equipoDe: () => ({ pesoBaseKg: 30, aplicarAAnteriores: true, carga: "discos" }) });
  assert.equal(col(f[0], "peso_base_kg"), "");
  assert.equal(col(f[0], "kg_total"), "55");
});

test("mancuernas: kg es el de cada una, igual que en la app", () => {
  const f = filas([reg({ id: "r1", fecha: "2026-12-01", diaId: "b2-d4", bloqueId: "b2-d4-b2", ejercicioId: "remo-mancuernas-inclinado", series: [{ kg: 22.5, reps: 10 }] })]);
  assert.equal(col(f[0], "kg"), "22,5");
  assert.equal(col(f[0], "peso_base_kg"), "");
  assert.equal(col(f[0], "kg_total"), "22,5");
});

test("registro migrado de la v1.2 sin tipo ni pesoBaseKg (con y sin aplicarAAnteriores)", () => {
  const r = reg({ id: "v1", fecha: "2026-10-01", rutinaId: "rutina-5-dias", diaId: "d1", bloqueId: "d1-b1", ejercicioId: "press-banca-barra",
    origen: "v1-hoja", series: [{ kg: 40, reps: 8 }, { kg: 40, reps: 7 }] });
  const sin = filas([r], { equipoDe: () => ({ pesoBaseKg: 20, aplicarAAnteriores: false }) });
  assert.deepEqual(sin.map((x) => [col(x, "tipo"), col(x, "peso_base_kg"), col(x, "kg_total"), col(x, "cuenta"), col(x, "origen")]),
    [["normal", "", "40", "sí", "v1-hoja"], ["normal", "", "40", "sí", "v1-hoja"]]);
  const con = filas([r], { equipoDe: () => ({ pesoBaseKg: 20, aplicarAAnteriores: true }) });
  assert.deepEqual(con.map((x) => [col(x, "peso_base_kg"), col(x, "kg_total")]), [["20", "60"], ["20", "60"]]);
  // Rutina que ya no está en el teléfono: el id tal cual.
  assert.equal(col(sin[0], "rutina"), "rutina-5-dias");
  assert.equal(col(sin[0], "dia"), "d1");
  assert.equal(col(sin[0], "bloque"), "d1-b1");
  // Antes del inicio del programa y sin fase guardada: semana y fase vacías.
  assert.equal(col(sin[0], "semana"), "");
  assert.equal(col(sin[0], "fase"), "");
  // baseDeRegistro usa la misma regla que cargaTotal.
  assert.equal(baseDeRegistro(r, { pesoBaseKg: 20, aplicarAAnteriores: true }, lib.get("press-banca-barra")), 20);
  assert.equal(baseDeRegistro(r, { pesoBaseKg: 20, aplicarAAnteriores: null }, lib.get("press-banca-barra")), 0);
});

test("superserie A1/A2 y solo_hoy", () => {
  const f = filas([
    reg({ id: "b", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b7", ejercicioId: "extension-triceps-polea-cuerda", superserie: "b2-d1-b6", series: [{ kg: 30, reps: 12 }] }),
    reg({ id: "a", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b6", ejercicioId: "curl-polea", superserie: "b2-d1-b6", soloHoy: true, series: [{ kg: 25, reps: 12 }] }),
    reg({ id: "c", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b5", ejercicioId: "elevacion-lateral-polea", series: [{ kg: 5, reps: 15 }] })
  ]);
  assert.deepEqual(f.map((x) => [col(x, "ejercicio_id"), col(x, "superserie"), col(x, "solo_hoy")]), [
    ["elevacion-lateral-polea", "", ""], ["curl-polea", "A1", "sí"], ["extension-triceps-polea-cuerda", "A2", ""]
  ]);
});

test("semana, fase y nombres legibles", () => {
  const f = filas([
    reg({ id: "a", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra", fase: "progresion", series: [{ kg: 40, reps: 8 }] }),
    reg({ id: "b", fecha: "2026-11-17", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra", series: [{ kg: 40, reps: 8 }] })
  ]);
  assert.deepEqual(f.map((x) => [col(x, "fecha"), col(x, "semana"), col(x, "fase")]), [["2026-11-17", "1", "Adaptación"], ["2026-12-01", "3", "Progresión"]]);
  assert.equal(col(f[1], "rutina"), "Bloque 2");
  assert.equal(col(f[1], "dia"), "D1 Torso");
  assert.equal(col(f[1], "bloque"), rutina.dias[0].bloques[0].nombre);
  assert.equal(col(f[1], "ejercicio"), lib.get("press-banca-barra").nombre);
  // Ejercicio que ya no existe: el id tal cual (y sin kg_total porque no se sabe el tipo).
  const g = filas([reg({ id: "z", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "no-existe", series: [{ kg: 10, reps: 5 }] })]);
  assert.equal(col(g[0], "ejercicio"), "no-existe");
  assert.equal(col(g[0], "kg_total"), "");
});

test("inicioEn: la rutina vigente en esa fecha según el historial", () => {
  const h = [{ rutinaId: "rutina-5-dias", desde: "2026-09-01" }, { rutinaId: "bloque-2", desde: "2026-11-16" }];
  assert.equal(inicioEn("2026-10-10", "rutina-5-dias", { historialRutinas: h }), "2026-09-01");
  assert.equal(inicioEn("2026-11-20", "bloque-2", { historialRutinas: h }), "2026-11-16");
  assert.equal(inicioEn("2026-08-01", "rutina-5-dias", { historialRutinas: h, fechaInicio: "2026-11-16", rutinaActualId: "bloque-2" }), null);
  assert.equal(inicioEn("2026-11-20", "bloque-2", { historialRutinas: [{ rutinaId: "bloque-2", desde: null }], fechaInicio: "2026-11-16", rutinaActualId: "bloque-2" }), "2026-11-16");
  assert.equal(inicioEn("2026-11-20", "bloque-2", { historialRutinas: [], fechaInicio: "2026-11-16", rutinaActualId: "bloque-2" }), "2026-11-16");
});

test("tipos de registro: tiempo, peso corporal y lastrado (columnas que no aplican, vacías)", () => {
  const f = filas([
    reg({ id: "t", fecha: "2026-12-02", diaId: "b2-d2", bloqueId: "zz1", ejercicioId: "plancha", series: [{ seg: 40 }] }),
    reg({ id: "l", fecha: "2026-12-02", diaId: "b2-d2", bloqueId: "zz2", ejercicioId: "dominadas", series: [{ kg: 5, reps: 8 }] })
  ]);
  const p = f.find((x) => col(x, "ejercicio_id") === "plancha");
  assert.deepEqual([col(p, "kg"), col(p, "reps"), col(p, "seg"), col(p, "kg_total")], ["", "", "40", ""]);
  const d = f.find((x) => col(x, "ejercicio_id") === "dominadas");
  assert.equal(tipoDe(lib.get("dominadas")), "lastrado");
  assert.deepEqual([col(d, "kg"), col(d, "reps"), col(d, "seg"), col(d, "peso_base_kg"), col(d, "kg_total")], ["5", "8", "", "", ""]);
});

test("orden: por fecha, luego por bloque en el día, luego por serie; las series vacías se saltan sin correr el número", () => {
  const f = filas([
    reg({ id: "3", fecha: "2026-12-03", diaId: "b2-d1", bloqueId: "b2-d1-b2", ejercicioId: "remo-maquina-discos", series: [{ kg: 50, reps: 10 }] }),
    reg({ id: "2", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b3", ejercicioId: "press-hombros-maquina-discos", series: [{ kg: 20, reps: 10 }] }),
    reg({ id: "1", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra",
      series: [{ kg: 40, reps: 8 }, { kg: null, reps: null }, { kg: 40, reps: 6 }] }),
    reg({ id: "vacio", fecha: "2026-11-30", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra", series: [{ kg: null, reps: null, tipo: "fallo" }] })
  ]);
  assert.deepEqual(f.map((x) => `${col(x, "fecha")} ${col(x, "bloque")} ${col(x, "serie")}`), [
    `2026-12-01 ${rutina.dias[0].bloques[0].nombre} 1`,
    `2026-12-01 ${rutina.dias[0].bloques[0].nombre} 3`,
    `2026-12-01 ${rutina.dias[0].bloques[2].nombre} 1`,
    `2026-12-03 ${rutina.dias[0].bloques[1].nombre} 1`
  ]);
});

test("el CSV completo se vuelve a leer con ; y todas las filas tienen 20 columnas", () => {
  const registros = [
    reg({ id: "1", fecha: "2026-12-01", diaId: "b2-d1", bloqueId: "b2-d1-b1", ejercicioId: "press-banca-barra", pesoBaseKg: 20,
      series: [{ kg: 20, reps: 10, tipo: "calentamiento" }, { kg: 62.5, reps: 8 }, { kg: 60, reps: 8, tipo: "drop", caidas: [{ kg: 45, reps: 6 }, { kg: 30, reps: 5 }] }] }),
    reg({ id: "2", fecha: "2026-12-02", rutinaId: "rara", diaId: 'día; "raro"', bloqueId: "bloque\ncon salto", ejercicioId: "plancha", series: [{ seg: 30 }] })
  ];
  const { texto, filas: n, series } = csvEntrenamientos({ ...base(), registros });
  assert.ok(texto.startsWith(BOM));
  const leido = leerCSV(texto);
  assert.equal(leido.length, n + 1);
  assert.ok(leido.every((f) => f.length === 20));
  assert.deepEqual(leido[0], COLUMNAS_ENTRENAMIENTOS);
  const ultima = leido[leido.length - 1];
  assert.equal(ultima[COL.dia], 'día; "raro"');
  assert.equal(ultima[COL.bloque], "bloque\ncon salto");
  assert.equal(leido[2][COL.kg_total], "82,5");
  assert.equal(series, 4);
  assert.equal(contarSeries({ ...base(), registros }), 4);
});

test("peso y cintura: una fila por medida, ordenadas por fecha", () => {
  const medidas = [
    { id: "u_2026-12-03", fecha: "2026-12-03", pesoKg: 80.4, cinturaCm: null },
    { id: "u_2026-12-01", fecha: "2026-12-01", pesoKg: 81, cinturaCm: 90.5 },
    { id: "u_2026-12-02", fecha: "2026-12-02", pesoKg: null, cinturaCm: null }
  ];
  assert.deepEqual(filasMedidas(medidas), [["2026-12-01", "81", "90,5"], ["2026-12-03", "80,4", ""]]);
  const { texto, filas } = csvMedidas(medidas);
  assert.equal(filas, 2);
  assert.equal(texto, "﻿fecha;peso_kg;cintura_cm\r\n2026-12-01;81;90,5\r\n2026-12-03;80,4;\r\n");
  assert.equal(hayMedidas(medidas), true);
  assert.equal(hayMedidas([]), false);
  assert.equal(hayMedidas([{ fecha: "2026-12-02", pesoKg: null, cinturaCm: null }]), false);
});
