// Pruebas de v2/js/calidad.js (H11.1): registros dudosos, "¿Seguro?" y
// opciones para cambiar el ejercicio de un registro.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registrosDudosos, sinDudosos, maximoAnotado, avisoSeguro, opcionesCambio, serieDudosa, buscarPorNombre, aliasQueCoincide } from "../v2/js/calidad.js";
import { fuerzaPorGrupo } from "../v2/js/fuerza-grupos.js";
import { calibrar } from "../v2/js/fuerza.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const fuerza = leer("../v2/data/fuerza.json");
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const musculos = new Map(leer("../v2/data/musculos.json").musculos.map((m) => [m.id, m]));
const HOY = "2026-12-01";

// El caso de Pedro: 70 kg "c/u" × 10 en press inclinado con mancuernas (mal
// migrado) frente a su press de banca con barra (50 kg + 20 kg de barra) × 8 y
// su press en máquina.
const casoPedro = (extra = {}) => [
  { id: "inc", uid: "p", ejercicioId: "press-inclinado-mancuernas", fecha: "2026-11-12", series: [{ kg: 70, reps: 10 }], ...extra },
  { id: "banca", uid: "p", ejercicioId: "press-banca-barra", fecha: "2026-11-20", series: [{ kg: 50, reps: 8 }], pesoBaseKg: 20 },
  { id: "maq", uid: "p", ejercicioId: "press-pecho-maquina", fecha: "2026-11-27", series: [{ kg: 60, reps: 10 }] }
];

test("dudoso: 70 kg c/u × 10 en press inclinado frente a la banca y la máquina", () => {
  const d = registrosDudosos({ registros: casoPedro(), ejercicios: lib, fuerza });
  assert.deepEqual([...d], ["inc"]);
  assert.deepEqual(serieDudosa(casoPedro()[0], lib.get("press-inclinado-mancuernas")), { kg: 70, reps: 10 });
});

test("el dudoso no entra en Kg ni en la calibración; con confirmado: true sí", () => {
  const registros = casoPedro();
  const d = registrosDudosos({ registros, ejercicios: lib, fuerza });
  const limpios = sinDudosos(registros, d);
  const op = { ejercicios: lib, musculos, fuerza, hoy: HOY };
  const kg = fuerzaPorGrupo({ ...op, registros: limpios }).get("pecho");
  assert.notEqual(kg.ejercicioId, "press-inclinado-mancuernas");
  assert.notEqual(kg.maximo.ejercicioId, "press-inclinado-mancuernas");
  assert.equal(calibrar({ propios: limpios, uid: "p", ejercicios: lib, fuerza, hoy: HOY }).has("press-inclinado-mancuernas"), false);

  const conf = casoPedro({ confirmado: true });
  const d2 = registrosDudosos({ registros: conf, ejercicios: lib, fuerza });
  assert.equal(d2.size, 0);
  const kg2 = fuerzaPorGrupo({ ...op, registros: sinDudosos(conf, d2) }).get("pecho");
  assert.equal(kg2.ejercicioId, "press-inclinado-mancuernas");
  assert.equal(kg2.maximo.ejercicioId, "press-inclinado-mancuernas"); // 70 × 2 = 140 kg
  assert.equal(calibrar({ propios: conf, uid: "p", ejercicios: lib, fuerza, hoy: HOY }).has("press-inclinado-mancuernas"), true);
});

test("dudoso: hacen falta 2 otros registros de la familia, de la misma persona y a ≤ 90 días", () => {
  const [inc, banca, maq] = casoPedro();
  assert.equal(registrosDudosos({ registros: [inc, banca], ejercicios: lib, fuerza }).size, 0);
  // de otra persona: no cuentan
  assert.equal(registrosDudosos({ registros: [inc, banca, { ...maq, uid: "otro" }], ejercicios: lib, fuerza }).size, 0);
  // a más de 90 días: no cuentan
  assert.equal(registrosDudosos({ registros: [inc, banca, { ...maq, fecha: "2027-03-01" }], ejercicios: lib, fuerza }).size, 0);
  // un aumento normal no es dudoso
  const normal = [{ ...inc, series: [{ kg: 24, reps: 10 }] }, banca, maq];
  assert.equal(registrosDudosos({ registros: normal, ejercicios: lib, fuerza }).size, 0);
});

test("¿Seguro?: más de 1,5 veces el máximo anotado en ese ejercicio", () => {
  const regs = [
    { id: "a", ejercicioId: "press-banca-mancuernas", series: [{ kg: 30, reps: 10 }, { kg: 35, reps: 8 }] },
    { id: "b", ejercicioId: "press-banca-mancuernas", series: [{ kg: 70, reps: 10 }] }, // el que se está anotando
    { id: "c", ejercicioId: "press-banca-barra", series: [{ kg: 100, reps: 5 }] }
  ];
  const max = maximoAnotado(regs, "press-banca-mancuernas", "b");
  assert.equal(max, 35);
  assert.equal(avisoSeguro(70, max), true);
  assert.equal(avisoSeguro(52.5, max), false);
  assert.equal(maximoAnotado(regs, "remo-con-barra", null), null);
  assert.equal(avisoSeguro(70, null), false); // sin registros previos no hay aviso
  assert.equal(maximoAnotado(regs, "press-banca-mancuernas", "b", new Set(["a"])), null);
});

test("opciones para cambiar el ejercicio: bloque, parecidos y búsqueda sin acentos", () => {
  const registro = { ejercicioId: "press-inclinado-mancuernas" };
  const bloque = { opciones: ["press-banca-barra", "press-inclinado-mancuernas", "press-pecho-maquina"] };
  const o = opcionesCambio({ registro, bloque, ejercicios: lib, q: "" });
  assert.deepEqual(o.bloque.map((e) => e.id), ["press-banca-barra", "press-pecho-maquina"]);
  assert.ok(o.parecidos.length > 0);
  const todos = [...o.bloque, ...o.parecidos].map((e) => e.id);
  assert.equal(todos.includes("press-inclinado-mancuernas"), false);
  assert.equal(new Set(todos).size, todos.length);
  const b = opcionesCambio({ registro, bloque, ejercicios: lib, q: "MAQUINA" });
  assert.ok(b.busqueda.length > 0 && b.busqueda.every((e) => /máquina|maquina/i.test([e.nombre, ...(e.alias || [])].join(" "))));
  assert.ok(b.busqueda.length <= 30);
  // sin bloque: parecidos al ejercicio actual
  assert.ok(opcionesCambio({ registro, bloque: null, ejercicios: lib }).parecidos.length > 0);
});

// ---------- H12.3: el alias que coincidió en la búsqueda ----------
test("buscarPorNombre devuelve el alias que coincidió (solo si no coincidió el nombre)", () => {
  const r = buscarPorNombre(lib, "supine");
  assert.ok(r.some((e) => e.id === "press-supino-maquina-discos"));
  assert.equal(r.alias.get("press-supino-maquina-discos"), "Supine press"); // el primero que coincide
  assert.equal(buscarPorNombre(lib, "SÚPINE").alias.get("press-supino-maquina-discos"), "Supine press");
  // Por el nombre: sin alias.
  const n = buscarPorNombre(lib, "acostado en máquina");
  assert.ok(n.some((e) => e.id === "press-supino-maquina-discos"));
  assert.equal(n.alias.has("press-supino-maquina-discos"), false);
  // Sigue siendo una lista de ejercicios, como antes.
  assert.ok(Array.isArray(r) && r.every((e) => typeof e.nombre === "string"));
  assert.deepEqual(buscarPorNombre(lib, ""), []);
  assert.equal(buscarPorNombre(lib, "").alias.size, 0);
  assert.deepEqual(Object.keys(r), r.map((_, i) => String(i))); // `alias` no se ve al recorrer la lista
});

test("aliasQueCoincide", () => {
  const e = lib.get("press-supino-maquina-discos");
  assert.equal(aliasQueCoincide(e, "hammer"), "Hammer supine press");
  assert.equal(aliasQueCoincide(e, "press de pecho"), null); // coincide el nombre
  assert.equal(aliasQueCoincide(e, "xyz"), null);
  assert.equal(aliasQueCoincide(e, ""), null);
  assert.equal(aliasQueCoincide({ id: "a", nombre: "A" }, "b"), null);
});

test("la hoja Cambiar ejercicio recibe el alias en busqueda.alias", () => {
  const { busqueda } = opcionesCambio({ registro: { ejercicioId: "press-banca-barra" }, bloque: null, ejercicios: lib, q: "supine" });
  assert.equal(busqueda.alias.get("press-supino-maquina-discos"), "Supine press");
});
