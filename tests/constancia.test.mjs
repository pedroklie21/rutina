// Pruebas de v2/js/constancia.js (H11, F-14): semanas cumplidas y rachas.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { constanciaDe, rachaGrupo } from "../v2/js/constancia.js";

const lib = new Map([["press", { id: "press", tipoRegistro: "peso" }]]);
const reg = (fecha) => ({ ejercicioId: "press", fecha, series: [{ kg: 40, reps: 8 }] });
const vacio = (fecha) => ({ ejercicioId: "press", fecha, series: [{ kg: 40, reps: null }] });
const HOY = "2026-12-02"; // miércoles; semana en curso: 30 nov – 6 dic

// 3 días por semana en las semanas del 9, 16 y 23 nov; la del 2 nov solo 2.
const base = [
  "2026-11-02", "2026-11-04",
  "2026-11-09", "2026-11-11", "2026-11-13",
  "2026-11-16", "2026-11-18", "2026-11-20",
  "2026-11-23", "2026-11-25", "2026-11-27"
].map(reg);

test("la semana en curso sin cumplir no rompe la racha", () => {
  const c = constanciaDe({ registros: [...base, reg("2026-11-30")], ejercicios: lib, previstos: 3, hoy: HOY });
  assert.equal(c.racha, 3);
  assert.equal(c.semanas.length, 8);
  assert.equal(c.semanas[7].estado, "encurso");
  assert.equal(c.semanas[6].estado, "cumplida");
  assert.equal(c.semanas[3].estado, "no"); // 2 nov: 2 de 3
});

test("la semana en curso ya cumplida suma", () => {
  const c = constanciaDe({ registros: [...base, reg("2026-11-30"), reg("2026-12-01"), reg("2026-12-02")], ejercicios: lib, previstos: 3, hoy: HOY });
  assert.equal(c.racha, 4);
  assert.equal(c.semanas[7].estado, "cumplida");
});

test("fechas distintas con alguna serie válida (dos registros el mismo día cuentan una vez)", () => {
  const c = constanciaDe({ registros: [reg("2026-11-23"), reg("2026-11-23"), reg("2026-11-25"), vacio("2026-11-27")], ejercicios: lib, previstos: 3, hoy: HOY });
  assert.equal(c.semanas[6].dias, 2);
  assert.equal(c.racha, 0);
  assert.equal(constanciaDe({ registros: base, ejercicios: lib, previstos: 0, hoy: HOY }), null);
});

test("racha del grupo: se corta cuando falla uno", () => {
  const a = constanciaDe({ registros: base, ejercicios: lib, previstos: 3, hoy: HOY });
  // b cumple sus 2 días todas las semanas salvo la del 16 nov
  const b = constanciaDe({
    registros: ["2026-11-02", "2026-11-03", "2026-11-09", "2026-11-10", "2026-11-17", "2026-11-23", "2026-11-24"].map(reg),
    ejercicios: lib, previstos: 2, hoy: HOY
  });
  assert.equal(b.racha, 1);
  assert.equal(rachaGrupo([a, b], HOY), 1);       // solo la semana del 23 nov
  assert.equal(rachaGrupo([a], HOY), 3);
  assert.equal(rachaGrupo([a, null], HOY), null); // falta la rutina de alguien
});

// ---------- H16: mejor racha de la historia ----------
import { diasPorSemana, historialRacha, mejorRacha } from "../v2/js/constancia.js";

test("mejorRacha: la mejor está en el pasado aunque la actual sea menor", () => {
  // 3 semanas cumplidas (5, 12 y 19 oct), una sin cumplir (26 oct), 1 cumplida (2 nov) y la en curso.
  const regs = [
    ...["2026-10-05", "2026-10-07", "2026-10-09", "2026-10-12", "2026-10-14", "2026-10-16", "2026-10-19", "2026-10-21", "2026-10-23"].map(reg),
    reg("2026-10-26"),
    ...["2026-11-02", "2026-11-04", "2026-11-06"].map(reg)
  ];
  const d = diasPorSemana(regs, lib, "2026-11-10");
  assert.equal(mejorRacha(d, 3, "2026-11-10"), 3);
  const h = historialRacha(d, 3, "2026-11-10");
  assert.deepEqual(h.map((s) => s.racha), [1, 2, 3, 0, 1, 1]); // la semana en curso (9 nov) sin cumplir no corta
  assert.equal(h[h.length - 1].ini, "2026-11-09");
});

test("mejorRacha: sin registros 0; sin días previstos null", () => {
  assert.equal(mejorRacha(new Map(), 3, HOY), 0);
  assert.deepEqual(historialRacha(new Map(), 3, HOY), []);
  assert.equal(mejorRacha(new Map(), 0, HOY), null);
});
