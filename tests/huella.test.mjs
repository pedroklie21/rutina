// Pruebas de v2/js/huella.js (H12.3): huella corta de ejercicios.json para
// Administración. Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { huellaEjercicios, hashTexto } from "../v2/js/huella.js";

const json = JSON.parse(readFileSync(new URL("../v2/data/ejercicios.json", import.meta.url), "utf8"));

test("la huella es corta y estable", () => {
  const h = huellaEjercicios(json);
  assert.match(h, /^[0-9a-f]{14}$/);
  assert.equal(huellaEjercicios(json), h);
  assert.equal(huellaEjercicios(json.ejercicios), h); // también con la lista sola
  assert.equal(hashTexto("abc"), hashTexto("abc"));
  assert.notEqual(hashTexto("abc"), hashTexto("abd"));
});

test("el orden de los ejercicios y de las claves no cambia la huella", () => {
  const h = huellaEjercicios(json);
  const alReves = { ...json, ejercicios: [...json.ejercicios].reverse() };
  assert.equal(huellaEjercicios(alReves), h);
  const clavesAlReves = { ejercicios: json.ejercicios.map((e) => Object.fromEntries(Object.entries(e).reverse())) };
  assert.equal(huellaEjercicios(clavesAlReves), h);
  // La versión o el total del archivo no cuentan: solo el contenido de los ejercicios.
  assert.equal(huellaEjercicios({ ...json, version: "otra" }), h);
});

test("cualquier cambio en un ejercicio cambia la huella (con los mismos ejercicios)", () => {
  const h = huellaEjercicios(json);
  const cambiar = (fn) => ({ ejercicios: json.ejercicios.map((e, i) => (i === 3 ? fn(structuredClone(e)) : e)) });
  assert.notEqual(huellaEjercicios(cambiar((e) => ({ ...e, nombre: e.nombre + " " }))), h);
  assert.notEqual(huellaEjercicios(cambiar((e) => ({ ...e, cargaFija: true, pareja: "x" }))), h);
  assert.notEqual(huellaEjercicios(cambiar((e) => ({ ...e, alias: [...(e.alias || []), "nuevo"] }))), h);
  assert.notEqual(huellaEjercicios({ ejercicios: json.ejercicios.slice(1) }), h);
  assert.notEqual(huellaEjercicios({ ejercicios: [] }), h);
});
