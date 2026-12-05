// Pruebas de v2/js/opciones.js (H12.1, H12.2): "Buscar por nombre" en la
// tarjeta abierta, el orden de "Ver más" con los ejercicios ya usados al final,
// "Ya está en…" en todas las listas y el aviso al elegir un repetido.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buscarPorNombre, ordenarVerMas, dondeSeVe, marcarBusqueda, marcarSecciones, avisoRepetido } from "../v2/js/opciones.js";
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

// ---------- H12.2 ----------
const ej = (id) => lib.get(id);
const SUP = "press-supino-maquina-discos";

test("H12.2: la búsqueda muestra también lo que está en Último hecho, con su etiqueta", () => {
  // Lo que pasó a Pedro: la supine press estaba en "Último hecho" y la búsqueda decía "no hay".
  const otros = [...lib.values()].filter((e) => e.id !== SUP && e.activo !== false);
  const hab = otros[0], rec = [hab, otros[1]];
  const sec = { hab, rec, ultimo: { e: ej(SUP), fecha: "2026-12-01" }, favs: [otros[2]] };
  const filas = marcarBusqueda(buscarPorNombre(lib, "supine"), dondeSeVe(sec));
  const f = filas.find((x) => x.e.id === SUP);
  assert.ok(f, "la supine press tiene que salir en los resultados");
  assert.equal(f.arriba, "En Último hecho");
  assert.equal(f.yaEn, null);
});

test("H12.2: etiquetas de dónde se ve: Tu elección, Recomendados, Último hecho, Favoritos; el resto sin etiqueta", () => {
  const [a, b, c, d, z] = ["a", "b", "c", "d", "z"].map((id) => ({ id, nombre: id }));
  const m = dondeSeVe({ hab: a, rec: [a, b], ultimo: { e: c, fecha: "x" }, favs: [d, a] });
  assert.equal(m.get("a"), "Tu elección"); // la habitual gana aunque también esté en Recomendados y Favoritos
  assert.equal(m.get("b"), "En Recomendados");
  assert.equal(m.get("c"), "En Último hecho");
  assert.equal(m.get("d"), "En Favoritos");
  assert.equal(m.has("z"), false);
  const filas = marcarBusqueda([z, b, c], m);
  assert.deepEqual(filas.map((x) => [x.e.id, x.arriba]), [["z", null], ["b", "En Recomendados"], ["c", "En Último hecho"]]);
  assert.equal(dondeSeVe().size, 0);
});

test("H12.2: en la búsqueda, los ya usados en otro bloque van al final con “Ya está en”; los de arriba no se mueven", () => {
  const [a, b, c] = ["a", "b", "c"].map((id) => ({ id, nombre: id }));
  const filas = marcarBusqueda([a, b, c], new Map([["b", "En Recomendados"]]), new Map([["a", "Press inclinado"]]));
  assert.deepEqual(filas.map((x) => x.e.id), ["b", "c", "a"]);
  assert.deepEqual(filas.map((x) => x.yaEn), [null, null, "Press inclinado"]);
  assert.deepEqual(filas.map((x) => x.arriba), ["En Recomendados", null, null]);
});

test("H12.2: “Ya está en” aparece en Recomendados, Último hecho y Favoritos sin cambiar el orden", () => {
  const [a, b, c, d, e] = ["a", "b", "c", "d", "e"].map((id) => ({ id, nombre: id }));
  const usadoEn = new Map([["a", "Press inclinado"], ["c", "Remo"], ["e", "Jalón"]]);
  const m = marcarSecciones({ rec: [a, b], ultimo: { e: c, fecha: "2026-12-01" }, favs: [e, d] }, usadoEn);
  assert.deepEqual(m.rec.map((x) => [x.e.id, x.yaEn]), [["a", "Press inclinado"], ["b", null]]);
  assert.equal(m.ultimo.e.id, "c");
  assert.equal(m.ultimo.fecha, "2026-12-01");
  assert.equal(m.ultimo.yaEn, "Remo");
  assert.deepEqual(m.favs.map((x) => [x.e.id, x.yaEn]), [["e", "Jalón"], ["d", null]]); // el repetido no va al final
  const sinUltimo = marcarSecciones({ rec: [], ultimo: null, favs: [] }, usadoEn);
  assert.equal(sinUltimo.ultimo, null);
});

test("H12.2: aviso al elegir un ejercicio que ya es la elección de otro bloque del día", () => {
  const usadoEn = new Map([[SUP, "Press inclinado"]]);
  assert.equal(avisoRepetido(SUP, usadoEn), "Ya lo haces hoy en Press inclinado. ¿Seguro?");
  assert.equal(avisoRepetido("otro", usadoEn), null);
  assert.equal(avisoRepetido(SUP), null);
});
