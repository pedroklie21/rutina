// Pruebas de v2/js/carga.js (H12.1): cómo se carga cada máquina (placas o
// discos) según la persona, y el peso base que eso suma. H12.3: máquinas con
// carga fija (cargaFija), su pareja y los registros viejos.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  tipoCarga, equipoEfectivo, preguntaCarga, tipoBase, usaPesoBase, cargaTotal, conCargaTotal, pesoBaseActual, etiquetaBase,
  cargaElegible, cargaContraria, textoContraria, parejaDe, pesoBaseAlGuardar
} from "../v2/js/carga.js";
import { kgEquivalentes } from "../v2/js/fuerza.js";

const lib = new Map(JSON.parse(readFileSync(new URL("../v2/data/ejercicios.json", import.meta.url), "utf8")).ejercicios.map((e) => [e.id, e]));
const deEquipo = (equipo) => [...lib.values()].find((e) => e.equipo === equipo && e.tipoRegistro === "peso" && !e.cargaFija);
const PLACAS = deEquipo("maquina_selector");   // en la librería: placas (sin carga fija)
const DISCOS = deEquipo("maquina_discos");     // en la librería: discos (sin carga fija)
// H12.3: máquinas con carga fija
const PECHO_PLACAS = lib.get("press-pecho-maquina");
const PECHO_DISCOS = lib.get("press-pecho-maquina-discos");
const SUPINO = lib.get("press-supino-maquina-discos");
const fuerza = JSON.parse(readFileSync(new URL("../v2/data/fuerza.json", import.meta.url), "utf8"));
const BARRA = lib.get("press-banca-barra");
const reg = (extra = {}) => ({ id: "r", ejercicioId: "x", fecha: "2026-12-01", series: [{ kg: 40, reps: 10 }, { kg: null, reps: null }], ...extra });

test("los ejercicios de la prueba existen", () => {
  assert.ok(PLACAS && DISCOS && BARRA && PECHO_PLACAS && PECHO_DISCOS && SUPINO);
  assert.equal(DISCOS.equipo, "maquina_discos");
  assert.equal(PECHO_PLACAS.cargaFija, true);
  assert.equal(SUPINO.cargaFija, true);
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

// ---------- H12.3: máquinas con carga fija y su pareja ----------

test("cargaFija: tipoCarga ignora la respuesta guardada", () => {
  for (const eq of [undefined, { carga: "discos", pesoBaseKg: 40 }, { carga: "placas" }]) {
    assert.equal(tipoCarga(PECHO_PLACAS, eq), "placas");
    assert.equal(tipoCarga(PECHO_DISCOS, eq), "discos");
    assert.equal(tipoCarga(SUPINO, eq), "discos");
  }
  const contraria = { pesoBaseKg: 40, aplicarAAnteriores: true, carga: "discos" };
  assert.equal(equipoEfectivo(PECHO_PLACAS, contraria), "maquina_selector");
  assert.equal(usaPesoBase(PECHO_PLACAS, contraria), false);
  assert.equal(pesoBaseActual(contraria, PECHO_PLACAS), 0);
  assert.equal(etiquetaBase(PECHO_PLACAS, contraria), "");
  // La de discos sigue pidiendo y mostrando el peso de la máquina, aunque haya marcado placas.
  const placas = { pesoBaseKg: 50, aplicarAAnteriores: null, carga: "placas" };
  assert.equal(usaPesoBase(PECHO_DISCOS, placas), true);
  assert.equal(etiquetaBase(PECHO_DISCOS, placas), "+ 50 kg máquina");
  assert.equal(etiquetaBase(SUPINO, undefined), "+ ? kg máquina");
});

test("cargaElegible: solo las máquinas sin carga fija preguntan la carga", () => {
  assert.equal(cargaElegible(PLACAS), true);
  assert.equal(cargaElegible(DISCOS), true);
  assert.equal(cargaElegible(PECHO_PLACAS), false);
  assert.equal(cargaElegible(SUPINO), false);
  assert.equal(cargaElegible(BARRA), false);
  assert.equal(preguntaCarga(PECHO_PLACAS), true); // sigue siendo una máquina
});

test("cargaContraria: aviso solo si la respuesta guardada contradice la carga fija", () => {
  assert.equal(cargaContraria(PECHO_PLACAS, { carga: "discos" }), "discos");
  assert.equal(textoContraria(PECHO_PLACAS, { carga: "discos" }), "Antes marcaste esta máquina como de discos. Esta es la versión de placas.");
  assert.equal(textoContraria(PECHO_DISCOS, { carga: "placas" }), "Antes marcaste esta máquina como de placas. Esta es la versión de discos.");
  assert.equal(cargaContraria(PECHO_PLACAS, { carga: "placas" }), null);
  assert.equal(cargaContraria(PECHO_PLACAS, { pesoBaseKg: 40 }), null);
  assert.equal(cargaContraria(PECHO_PLACAS, undefined), null);
  assert.equal(cargaContraria(PLACAS, { carga: "discos" }), null); // sin carga fija: es una respuesta válida
  assert.equal(textoContraria(PLACAS, { carga: "discos" }), "");
});

test("parejaDe: el botón elige la otra versión", () => {
  assert.deepEqual(parejaDe(PECHO_PLACAS, lib), { id: "press-pecho-maquina-discos", version: "discos", texto: "Cambiar a máquina de discos" });
  assert.deepEqual(parejaDe(PECHO_DISCOS, lib), { id: "press-pecho-maquina", version: "placas", texto: "Cambiar a máquina de placas" });
  for (const [a, b] of [["press-inclinado-maquina", "press-inclinado-maquina-discos"], ["press-hombro-maquina", "press-hombros-maquina-discos"],
    ["remo-maquina-apoyo-pecho", "remo-maquina-discos"]]) {
    assert.equal(parejaDe(lib.get(a), lib).id, b);
    assert.equal(parejaDe(lib.get(b), lib).id, a);
  }
  assert.equal(parejaDe(SUPINO, lib), null);   // la supine press solo existe de discos
  assert.equal(parejaDe(PLACAS, lib), null);
  // La pareja inactiva o que no está en la librería: sin botón.
  assert.equal(parejaDe(PECHO_PLACAS, new Map(lib).set(PECHO_DISCOS.id, { ...PECHO_DISCOS, activo: false })), null);
  const sin = new Map(lib); sin.delete(PECHO_DISCOS.id);
  assert.equal(parejaDe(PECHO_PLACAS, sin), null);
});

test("cargaFija: los registros viejos dan el mismo total (historial, Progreso y kg equivalentes)", () => {
  // Antes del H12.3, alguien marcó como "discos" la versión de placas, con 40 kg de máquina
  // y "aplicar a anteriores". Sus registros guardados deben sumar lo mismo que antes.
  const eq = { pesoBaseKg: 40, aplicarAAnteriores: true, carga: "discos" };
  const conPeso = reg({ ejercicioId: PECHO_PLACAS.id, pesoBaseKg: 40 });
  const sinPeso = reg({ ejercicioId: PECHO_PLACAS.id });
  const noSe = reg({ ejercicioId: PECHO_PLACAS.id, pesoBaseKg: null });
  assert.equal(cargaTotal(conPeso, eq, PECHO_PLACAS).series[0].kg, 80);
  assert.equal(cargaTotal(sinPeso, eq, PECHO_PLACAS).series[0].kg, 80); // la regla de antes (aplicar a anteriores)
  assert.equal(cargaTotal(noSe, eq, PECHO_PLACAS).series[0].kg, 40);
  // El de otro miembro (sin su equipo) usa lo que guardó el registro.
  assert.equal(cargaTotal(conPeso, undefined, PECHO_PLACAS).series[0].kg, 80);
  // Lista (Historial/Progreso): igual que el ejercicio sin carga fija (la regla del H12.1).
  const comoAntes = { ...PECHO_PLACAS, cargaFija: undefined };
  const lista = [conPeso, sinPeso, noSe];
  const ahora = conCargaTotal(lista, new Map([[PECHO_PLACAS.id, PECHO_PLACAS]]), () => eq).map((r) => r.series);
  const antes = conCargaTotal(lista, new Map([[PECHO_PLACAS.id, comoAntes]]), () => eq).map((r) => r.series);
  assert.deepEqual(ahora, antes);
  // kg equivalentes (Kg, Ranking, Puntos): no cambian.
  for (const r of lista) {
    assert.equal(kgEquivalentes(r, PECHO_PLACAS, eq, fuerza), kgEquivalentes(r, comoAntes, eq, fuerza));
  }
  // Un registro nuevo con pesoBaseKg: 0 (placas, ver pesoBaseAlGuardar) no suma nada.
  assert.equal(cargaTotal(reg({ ejercicioId: PECHO_PLACAS.id, pesoBaseKg: 0 }), eq, PECHO_PLACAS).series[0].kg, 40);
  // Y en la de discos marcada como placas, un registro viejo sin pesoBaseKg sigue sin sumar (como antes).
  const placas = { pesoBaseKg: 50, aplicarAAnteriores: true, carga: "placas" };
  assert.equal(cargaTotal(reg({ ejercicioId: PECHO_DISCOS.id }), placas, PECHO_DISCOS).series[0].kg, 40);
  assert.equal(cargaTotal(reg({ ejercicioId: PECHO_DISCOS.id, pesoBaseKg: 50 }), placas, PECHO_DISCOS).series[0].kg, 90);
});

test("pesoBaseAlGuardar: la regla del H9 y los registros de las máquinas con carga fija", () => {
  const hoy = "2026-12-05";
  const r = (x = {}) => ({ ejercicioId: PECHO_PLACAS.id, fecha: hoy, ...x });
  const eq = { pesoBaseKg: 40, aplicarAAnteriores: true, carga: "discos" };
  // Placas con carga fija: hoy o nuevo → 0; de otro día conserva el que tenía; sin él, sigue sin él.
  assert.equal(pesoBaseAlGuardar({ e: PECHO_PLACAS, equipo: eq, antes: undefined, final: r(), hoy }), 0);
  assert.equal(pesoBaseAlGuardar({ e: PECHO_PLACAS, equipo: eq, antes: r({ pesoBaseKg: 40 }), final: r(), hoy }), 0);
  const viejo = r({ fecha: "2026-11-20", pesoBaseKg: 40 });
  assert.equal(pesoBaseAlGuardar({ e: PECHO_PLACAS, equipo: eq, antes: viejo, final: { ...viejo }, hoy }), 40);
  const viejoSin = r({ fecha: "2026-11-20" });
  assert.equal(pesoBaseAlGuardar({ e: PECHO_PLACAS, equipo: eq, antes: viejoSin, final: { ...viejoSin }, hoy }), undefined);
  // Pasar las series de hoy a la otra versión: lleva el peso de ESA máquina (o ninguno si no se conoce).
  const deDiscos = { ejercicioId: PECHO_DISCOS.id, fecha: hoy };
  assert.equal(pesoBaseAlGuardar({ e: PECHO_DISCOS, equipo: undefined, antes: r({ pesoBaseKg: 0 }), final: deDiscos, hoy }), undefined);
  assert.equal(pesoBaseAlGuardar({ e: PECHO_DISCOS, equipo: { pesoBaseKg: 55 }, antes: r({ pesoBaseKg: 0 }), final: deDiscos, hoy }), 55);
  assert.equal(pesoBaseAlGuardar({ e: PECHO_PLACAS, equipo: undefined, antes: { ...deDiscos, pesoBaseKg: 55 }, final: r(), hoy }), 0);
  // Sin carga fija: como en el H9 (placas → sin el campo).
  const p = (x = {}) => ({ ejercicioId: PLACAS.id, fecha: hoy, ...x });
  assert.equal(pesoBaseAlGuardar({ e: PLACAS, equipo: undefined, antes: undefined, final: p(), hoy }), undefined);
  assert.equal(pesoBaseAlGuardar({ e: PLACAS, equipo: { carga: "discos", pesoBaseKg: 30 }, antes: undefined, final: p(), hoy }), 30);
  assert.equal(pesoBaseAlGuardar({ e: PLACAS, equipo: { carga: "discos", pesoBaseKg: null }, antes: undefined, final: p(), hoy }), null);
  const pv = p({ fecha: "2026-11-20", pesoBaseKg: 25 });
  assert.equal(pesoBaseAlGuardar({ e: PLACAS, equipo: { carga: "discos", pesoBaseKg: 30 }, antes: pv, final: { ...pv }, hoy }), 25);
  assert.equal(pesoBaseAlGuardar({ e: BARRA, equipo: { pesoBaseKg: 20 }, antes: undefined, final: { ejercicioId: BARRA.id, fecha: hoy }, hoy }), 20);
  assert.equal(pesoBaseAlGuardar({ e: BARRA, equipo: undefined, antes: undefined, final: { ejercicioId: BARRA.id, fecha: hoy }, hoy }), undefined);
});
