// Pruebas de v2/js/insignias.js (H16, F-44). Se corren con Node, sin npm:
//   node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { insigniasDe, insigniasNuevas, resumenInsignias } from "../v2/js/insignias.js";

const lib = new Map([
  ["banca", { id: "banca", nombre: "Press de banca", tipoRegistro: "peso", equipo: "maquina_selector", lateralidad: "bilateral" }],
  ["mancuernas", { id: "mancuernas", nombre: "Press con mancuernas", tipoRegistro: "peso", equipo: "mancuernas", lateralidad: "bilateral" }]
]);
// 3 días por semana (previstos = 3), bloque de 4 semanas.
const rutina = { id: "r1", nombre: "Bloque 1", semanas: 4, dias: [{ id: "a" }, { id: "b" }, { id: "c" }], semanaTipo: ["a", null, "b", null, "c", null, null] };
const rutina2 = { id: "r2", nombre: "Bloque 2", semanas: 4, dias: [{ id: "a" }, { id: "b" }], semanaTipo: ["a", null, null, "b", null, null, null] };

const sumar = (f, n) => { const [a, m, d] = f.split("-").map(Number); const x = new Date(a, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
/** Lunes, miércoles y viernes de `n` semanas desde el lunes `ini`. */
const lmv = (ini, n) => Array.from({ length: n }, (_, k) => [0, 2, 4].map((d) => sumar(ini, 7 * k + d))).flat();
const reg = (fecha, kg = 50, reps = 10, i = fecha, ej = "banca") => ({ id: `r-${i}`, ejercicioId: ej, fecha, series: [{ kg, reps }] });
const de = (res, id) => res.lista.find((x) => x.id === id);

test("sin la rutina actual no se calcula (Grupo: no se muestra)", () => {
  assert.equal(insigniasDe({ registros: [], ejercicios: lib, rutina: null, hoy: "2026-12-06" }), null);
});

test("usuario sin registros: ninguna ganada, la próxima de cada grupo y su progreso", () => {
  const res = insigniasDe({ registros: [], ejercicios: lib, rutina, historialRutinas: [{ rutinaId: "r1", desde: "2026-11-30" }], hoy: "2026-12-06" });
  assert.equal(res.ganadas, 0);
  assert.equal(res.proximas.get("sesiones"), "sesiones-1");
  assert.equal(res.proximas.get("racha"), "racha-4");
  assert.equal(res.proximas.get("records"), "records-1");
  assert.equal(res.proximas.get("kg"), "kg-10");
  assert.equal(res.proximas.get("bloque"), "bloque-r1");
  assert.equal(de(res, "sesiones-10").progreso, "0 de 10 sesiones");
  assert.equal(de(res, "racha-4").progreso, "Racha actual: 0 de 4 semanas");
  assert.equal(de(res, "kg-10").progreso, "≈0 de 10 t");
  assert.equal(de(res, "bloque-r1").progreso, "Semana 1 de 4 · 0 de 3 semanas cumplidas");
});

test("sesiones: fecha de la sesión que cruzó el umbral (fechas distintas, sin calentamientos)", () => {
  const fechas = lmv("2026-09-07", 4); // 12 sesiones
  const regs = fechas.map((f) => reg(f));
  regs.push({ id: "c", ejercicioId: "banca", fecha: "2026-09-08", series: [{ kg: 20, reps: 10, tipo: "calentamiento" }] }); // no cuenta
  regs.push(reg(fechas[0], 50, 10, "dup", "mancuernas")); // misma fecha: una sesión
  const res = insigniasDe({ registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(de(res, "sesiones-1").fecha, "2026-09-07");
  assert.equal(de(res, "sesiones-1").nombre, "Primera sesión");
  assert.equal(de(res, "sesiones-10").fecha, fechas[9]);
  assert.equal(de(res, "sesiones-25").fecha, null);
  assert.equal(de(res, "sesiones-25").progreso, "12 de 25 sesiones");
  assert.equal(res.proximas.get("sesiones"), "sesiones-25");
});

test("racha: la mejor de la historia, aunque la actual sea menor; fecha = sesión que completó la semana", () => {
  // 5 semanas cumplidas (7 sep – 11 oct), una semana sin cumplir, después 2 cumplidas.
  const fechas = [...lmv("2026-09-07", 5), "2026-10-12", ...lmv("2026-10-19", 2)];
  const res = insigniasDe({ registros: fechas.map((f) => reg(f)), ejercicios: lib, rutina, hoy: "2026-10-31" });
  const r4 = de(res, "racha-4");
  assert.equal(r4.ganada, true);
  assert.equal(r4.fecha, "2026-10-02"); // viernes de la 4.ª semana: la 3.ª sesión de esa semana
  assert.equal(de(res, "racha-8").ganada, false);
  assert.equal(de(res, "racha-8").progreso, "Racha actual: 2 de 8 semanas · tu mejor: 5");
});

test("récords: primer récord y 10 récords con su fecha", () => {
  const fechas = lmv("2026-09-07", 4);
  const regs = fechas.map((f, i) => reg(f, 40 + i)); // cada sesión sube 1 kg: 11 récords
  const res = insigniasDe({ registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(de(res, "records-1").fecha, fechas[1]); // la primera sesión no es récord
  assert.equal(de(res, "records-10").fecha, fechas[10]);
  assert.equal(de(res, "records-50").progreso, "11 de 50 récords");
});

test("récords: los registros dudosos no cuentan", () => {
  const regs = [reg("2026-11-02", 50, 10, 1), reg("2026-11-04", 500, 10, 2), reg("2026-11-06", 55, 10, 3)];
  const sin = insigniasDe({ registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06", dudosos: new Set(["r-2"]) });
  assert.equal(de(sin, "records-1").fecha, "2026-11-06");
  const con = insigniasDe({ registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(de(con, "records-1").fecha, "2026-11-04");
});

test("kg: toneladas acumuladas, con la carga total y kg c/u × 2, y su equivalencia", () => {
  // 1.000 kg por sesión (50 × 10 × 2 en mancuernas bilateral).
  const fechas = lmv("2026-09-07", 4);
  const regs = fechas.map((f) => reg(f, 50, 10, f, "mancuernas"));
  const res = insigniasDe({ registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(de(res, "kg-10").fecha, fechas[9]);
  assert.equal(de(res, "kg-10").equivalencia.texto, "como 1,3 tiranosaurios 🦖");
  assert.equal(de(res, "kg-50").progreso, "≈12 de 50 t");
  // Con la carga total (máquina de 50 kg): 100 × 10 por sesión → 10 t en la 10.ª
  const maq = fechas.map((f) => ({ ...reg(f, 50, 10), pesoBaseKg: 50 }));
  const total = (r) => ({ ...r, series: r.series.map((s) => ({ ...s, kg: s.kg + (r.pesoBaseKg || 0) })) });
  assert.equal(de(insigniasDe({ registros: maq, ejercicios: lib, rutina, hoy: "2026-12-06", total }), "kg-10").fecha, fechas[9]);
  assert.equal(de(insigniasDe({ registros: maq, ejercicios: lib, rutina, hoy: "2026-12-06" }), "kg-10").fecha, null);
});

test("bloque completo: con el 75 % de sus semanas cumplidas, en la última semana", () => {
  // Bloque de 4 semanas desde el lunes 7 sep: umbral = 3 semanas. Semanas 1, 2 y 4 cumplidas.
  const fechas = [...lmv("2026-09-07", 2), "2026-09-21", ...lmv("2026-09-28", 1)];
  const res = insigniasDe({ registros: fechas.map((f) => reg(f)), ejercicios: lib, rutina, historialRutinas: [{ rutinaId: "r1", desde: "2026-09-07" }], hoy: "2026-12-06" });
  const b = de(res, "bloque-r1");
  assert.equal(b.ganada, true);
  assert.equal(b.fecha, "2026-10-02"); // la sesión que completó la 4.ª semana (la 3.ª cumplida)
  assert.equal(b.nombre, "Bloque completo: Bloque 1");
});

test("bloque completo: sin el 75 % no se gana, y queda el progreso", () => {
  const fechas = [...lmv("2026-09-07", 2), "2026-09-21", "2026-09-28"]; // solo 2 de 4 cumplidas
  const res = insigniasDe({ registros: fechas.map((f) => reg(f)), ejercicios: lib, rutina, historialRutinas: [{ rutinaId: "r1", desde: "2026-09-07" }], hoy: "2026-12-06" });
  const b = de(res, "bloque-r1");
  assert.equal(b.ganada, false);
  assert.equal(b.progreso, "Terminó con 2 de 4 semanas cumplidas (hacían falta 3)");
});

test("bloque completo: una vez por rutina, también con una rutina anterior", () => {
  // r1 completa (4 semanas desde el 7 sep); después r2 (2 días por semana); vuelve a r1 y la completa de nuevo.
  const r1 = lmv("2026-09-07", 4);
  const r2 = ["2026-10-05", "2026-10-08"];
  const r1b = lmv("2026-10-12", 4);
  const res = insigniasDe({
    registros: [...r1, ...r2, ...r1b].map((f) => reg(f)), ejercicios: lib, rutina, rutinas: new Map([["r2", rutina2]]),
    historialRutinas: [{ rutinaId: "r1", desde: "2026-09-07" }, { rutinaId: "r2", desde: "2026-10-05" }, { rutinaId: "r1", desde: "2026-10-12" }],
    hoy: "2026-12-06"
  });
  const bloques = res.lista.filter((x) => x.grupo === "bloque");
  assert.deepEqual(bloques.map((x) => [x.id, x.fecha]), [["bloque-r1", "2026-09-28"]]); // r2 no llegó a su última semana
});

test("insigniasNuevas: las que se ganan con los registros de hoy; resumenInsignias para el Grupo", () => {
  const fechas = lmv("2026-09-07", 4).slice(0, 10);
  const hoy = fechas[9];
  const regs = fechas.map((f) => reg(f));
  const con = insigniasDe({ registros: regs, ejercicios: lib, rutina, hoy });
  const sin = insigniasDe({ registros: regs.filter((r) => r.fecha !== hoy), ejercicios: lib, rutina, hoy });
  assert.deepEqual(insigniasNuevas(con, sin).map((x) => x.nombre), ["10 sesiones"]);
  const otra = insigniasDe({ registros: regs.slice(0, 5), ejercicios: lib, rutina, hoy });
  assert.deepEqual(insigniasNuevas(otra, otra), []);
  const r = resumenInsignias(con);
  assert.equal(r.n, con.ganadas);
  assert.equal(r.ultima.nombre, "10 sesiones");
  assert.equal(r.ultima.fecha, hoy);
});
