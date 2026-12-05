// Pruebas de v2/js/opciones.js (H12.1): "Buscar por nombre" en la tarjeta
// abierta y el orden de "Ver más" con los ejercicios ya usados al final.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buscarPorNombre, ordenarVerMas } from "../v2/js/opciones.js";
import { opcionesCambio } from "../v2/js/calidad.js";

const lib = new Map(JSON.parse(readFileSync(new URL("../v2/data/ejercicios.json", import.meta.url), "utf8")).ejercicios.map((e) => [e.id, e]));

test("“supine” encuentra el press de pecho acostado en máquina de discos (por alias)", () => {
  const r = buscarPorNombre(lib, "supine");
  assert.ok(r.some((e) => e.id === "press-supino-maquina-discos"));
  assert.equal(r.find((e) => e.id === "press-supino-maquina-discos").nombre, "Press de pecho acostado en máquina de discos");
});

test("“hammer” busca en los alias y sin distinguir mayúsculas", () => {
  const r = buscarPorNombre(lib, "HAMMER");
  assert.ok(r.length > 0);
  assert.ok(r.every((e) => [e.nombre, ...(e.alias || [])].some((n) => n.toLowerCase().includes("hammer"))));
  assert.ok(r.some((e) => e.id === "press-supino-maquina-discos")); // "Hammer supine press"
});

test("sin acentos: “maquina”, “máquina” y “MÁQUINA” dan lo mismo; máximo 30, ordenado por nombre", () => {
  const a = buscarPorNombre(lib, "maquina").map((e) => e.id);
  assert.deepEqual(buscarPorNombre(lib, "máquina").map((e) => e.id), a);
  assert.deepEqual(buscarPorNombre(lib, "  MÁQUINA ").map((e) => e.id), a);
  assert.equal(a.length, 30);
  const nombres = buscarPorNombre(lib, "maquina").map((e) => e.nombre);
  assert.deepEqual(nombres, [...nombres].sort((x, y) => x.localeCompare(y, "es")));
  assert.equal(buscarPorNombre(lib, "maquina", 5).length, 5);
});

test("vacío no devuelve nada y los inactivos no salen", () => {
  assert.deepEqual(buscarPorNombre(lib, ""), []);
  assert.deepEqual(buscarPorNombre(lib, "   "), []);
  const x = { ...lib.get("press-supino-maquina-discos"), activo: false };
  const m = new Map(lib).set(x.id, x);
  assert.ok(!buscarPorNombre(m, "supine").some((e) => e.id === x.id));
});

test("la hoja Cambiar ejercicio sigue buscando igual (sin el ejercicio actual)", () => {
  const { busqueda } = opcionesCambio({ registro: { ejercicioId: "press-supino-maquina-discos" }, bloque: null, ejercicios: lib, q: "supine" });
  assert.ok(!busqueda.some((e) => e.id === "press-supino-maquina-discos"));
});

test("Ver más: los que ya están en otro bloque del día van al final, con el bloque", () => {
  const lista = ["a", "b", "c", "d"].map((id) => ({ id, nombre: id }));
  const usadoEn = new Map([["b", "Press inclinado"], ["z", "Otro"]]);
  const r = ordenarVerMas(lista, usadoEn);
  assert.deepEqual(r.map((x) => x.e.id), ["a", "c", "d", "b"]);
  assert.deepEqual(r.map((x) => x.yaEn), [null, null, null, "Press inclinado"]);
  assert.deepEqual(ordenarVerMas(lista).map((x) => x.e.id), ["a", "b", "c", "d"]);
  assert.deepEqual(ordenarVerMas([]), []);
});
