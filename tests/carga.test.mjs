// Pruebas de v2/js/carga.js (H12.1): cómo se carga cada máquina (placas o
// discos) según la persona, y el peso base que eso suma.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  tipoCarga, equipoEfectivo, preguntaCarga, tipoBase, usaPesoBase, cargaTotal, conCargaTotal, pesoBaseActual, etiquetaBase
} from "../v2/js/carga.js";

const lib = new Map(JSON.parse(readFileSync(new URL("../v2/data/ejercicios.json", import.meta.url), "utf8")).ejercicios.map((e) => [e.id, e]));
const deEquipo = (equipo) => [...lib.values()].find((e) => e.equipo === equipo && e.tipoRegistro === "peso");
const PLACAS = deEquipo("maquina_selector");   // en la librería: placas
const DISCOS = lib.get("press-supino-maquina-discos"); // en la librería: discos
const BARRA = lib.get("press-banca-barra");
const reg = (extra = {}) => ({ id: "r", ejercicioId: "x", fecha: "2026-12-01", series: [{ kg: 40, reps: 10 }, { kg: null, reps: null }], ...extra });

test("los ejercicios de la prueba existen", () => {
  assert.ok(PLACAS && DISCOS && BARRA);
  assert.equal(DISCOS.equipo, "maquina_discos");
});

test("sin dato, el tipo de carga es el de la librería", () => {
  assert.equal(tipoCarga(PLACAS), "placas");
  assert.equal(tipoCarga(PLACAS, { pesoBaseKg: null }), "placas");
  assert.equal(tipoCarga(DISCOS), "discos");
  assert.equal(tipoCarga(DISCOS, { pesoBaseKg: 45, carga: "otra" }), "discos"); // valor raro = librería
  assert.equal(tipoCarga(BARRA), null);
  assert.equal(preguntaCarga(PLACAS), true);
  assert.equal(preguntaCarga(DISCOS), true);
  assert.equal(preguntaCarga(BARRA), false);
  assert.equal(usaPesoBase(PLACAS), false);
  assert.equal(usaPesoBase(DISCOS), true);
});

test("placas guardado en una máquina de discos de la librería: sin peso base", () => {
  const eq = { pesoBaseKg: 45, aplicarAAnteriores: true, carga: "placas" };
  assert.equal(tipoCarga(DISCOS, eq), "placas");
  assert.equal(equipoEfectivo(DISCOS, eq), "maquina_selector");
  assert.equal(tipoBase(DISCOS, eq), null);
  assert.equal(usaPesoBase(DISCOS, eq), false);
  assert.equal(pesoBaseActual(eq, DISCOS), 0);
  assert.equal(etiquetaBase(DISCOS, eq), "");
  // Un registro sin pesoBaseKg no suma nada, aunque aplicarAAnteriores sea true.
  const r = reg();
  assert.equal(cargaTotal(r, eq, DISCOS), r);
});

test("discos guardado en una máquina de placas de la librería: con peso base y carga total correcta", () => {
  const eq = { pesoBaseKg: 45, aplicarAAnteriores: false, carga: "discos" };
  assert.equal(tipoCarga(PLACAS, eq), "discos");
  assert.equal(equipoEfectivo(PLACAS, eq), "maquina_discos");
  assert.equal(tipoBase(PLACAS, eq), "maquina");
  assert.equal(usaPesoBase(PLACAS, eq), true);
  assert.equal(pesoBaseActual(eq, PLACAS), 45);
  assert.equal(etiquetaBase(PLACAS, eq), "+ 45 kg máquina");
  // Registro nuevo (guardó el peso base del momento): discos + máquina.
  assert.deepEqual(cargaTotal(reg({ pesoBaseKg: 45 }), eq, PLACAS).series, [{ kg: 85, reps: 10 }, { kg: null, reps: null }]);
  // Registro anterior sin pesoBaseKg: solo si dijo que eran solo de discos.
  assert.equal(cargaTotal(reg(), eq, PLACAS).series[0].kg, 40);
  assert.equal(cargaTotal(reg(), { ...eq, aplicarAAnteriores: true }, PLACAS).series[0].kg, 85);
});

test("un registro que guardó pesoBaseKg manda (también el de otro miembro, sin su equipo)", () => {
  assert.equal(cargaTotal(reg({ pesoBaseKg: 30 }), undefined, PLACAS).series[0].kg, 70);
  assert.equal(cargaTotal(reg({ pesoBaseKg: null }), undefined, PLACAS).series[0].kg, 40);
});

test("barra, conCargaTotal y tipos que no son de peso siguen igual", () => {
  const eq = { pesoBaseKg: 20, aplicarAAnteriores: true };
  assert.equal(tipoBase(BARRA, eq), "barra");
  assert.equal(cargaTotal(reg(), eq, BARRA).series[0].kg, 60);
  assert.equal(cargaTotal(reg(), eq).series[0].kg, 60); // sin ejercicio: como antes del H12.1
  const ejercicios = new Map([["b", BARRA], ["p", PLACAS]]);
  const out = conCargaTotal([reg({ ejercicioId: "b" }), reg({ ejercicioId: "p" })], ejercicios, (id) => (id === "b" ? eq : { carga: "placas" }));
  assert.deepEqual(out.map((r) => r.series[0].kg), [60, 40]);
  const corporal = [...lib.values()].find((e) => e.tipoRegistro === "peso_corporal");
  const r = reg({ pesoBaseKg: 20 });
  assert.equal(cargaTotal(r, eq, corporal), r);
});
