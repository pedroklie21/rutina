// Pruebas de las regiones del cuerpo (H11.1): vista simple del gráfico de araña.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  regionesDe, nivelesDisponibles, porRegion, kgRegion, puntosRegion, volumenRegion, progresoRegion,
  fuerzaPorGrupo, puntosPorGrupo, rankingGrupo
} from "../v2/js/fuerza-grupos.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const datos = leer("../v2/data/musculos.json");
const fuerza = leer("../v2/data/fuerza.json");
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const musculos = new Map(datos.musculos.map((m) => [m.id, m]));
const HOY = "2026-12-01";
const reg = (ejercicioId, fecha, series, extra = {}) => ({ ejercicioId, fecha, series, ...extra });
const cerca = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("regiones de config/musculos: 6, en su orden, con todos los grupos", () => {
  const r = regionesDe(datos.regiones, datos.grupos);
  assert.deepEqual(r.map((x) => x.id), ["pecho", "espalda", "hombros", "brazos", "piernas", "core"]);
  assert.deepEqual(r.find((x) => x.id === "hombros").grupos, ["hombro_frontal", "hombro_lateral", "hombro_posterior"]);
  assert.equal(r.flatMap((x) => x.grupos).length, datos.grupos.length);
  assert.deepEqual(nivelesDisponibles(datos.regiones), ["simple", "detallada"]);
});

test("sin regiones solo hay vista detallada (y no falla)", () => {
  assert.deepEqual(regionesDe(undefined, datos.grupos), []);
  assert.deepEqual(regionesDe([], datos.grupos), []);
  assert.deepEqual(nivelesDisponibles(undefined), ["detallada"]);
  assert.deepEqual(nivelesDisponibles([]), ["detallada"]);
  assert.equal(porRegion(new Map([["pecho", {}]]), [], kgRegion).size, 0);
});

test("un grupo con una región desconocida forma su propia región", () => {
  const r = regionesDe([{ id: "pecho", nombre: "Pecho" }], [{ id: "pecho", region: "pecho" }, { id: "cuello", nombre: "Cuello", region: "x" }]);
  assert.deepEqual(r, [{ id: "pecho", nombre: "Pecho", grupos: ["pecho"] }, { id: "cuello", nombre: "Cuello", grupos: ["cuello"] }]);
});

test("Kg de una región = el mayor de sus grupos (1RM y peso máximo por separado)", () => {
  const registros = [
    reg("press-frances-barra-z", "2026-11-20", [{ kg: 30, reps: 10 }]),       // tríceps
    reg("curl-barra", "2026-11-21", [{ kg: 40, reps: 8 }]),                   // bíceps
    reg("press-banca-barra", "2026-11-22", [{ kg: 60, reps: 8 }])             // pecho (otra región)
  ];
  const f = fuerzaPorGrupo({ registros, ejercicios: lib, musculos, fuerza, hoy: HOY });
  const regiones = regionesDe(datos.regiones, datos.grupos);
  const m = porRegion(f, regiones, kgRegion);
  const brazos = m.get("brazos");
  const tri = f.get("triceps"), bi = f.get("biceps");
  assert.ok(tri && bi);
  const mayor = tri.kgEstimado > bi.kgEstimado ? tri : bi;
  cerca(brazos.kgEstimado, mayor.kgEstimado);
  assert.equal(brazos.ejercicioId, mayor.ejercicioId);
  assert.equal(brazos.maximo.kg, Math.max(tri.maximo.kg, bi.maximo.kg));
  assert.equal(m.has("piernas"), false);
  cerca(m.get("pecho").kgEstimado, f.get("pecho").kgEstimado);
  // el ranking de la región se calcula sobre su Kg
  const rk = rankingGrupo(new Map([["a", new Map([["brazos", brazos.kgEstimado]])], ["b", new Map([["brazos", brazos.kgEstimado / 2]])]]));
  assert.equal(rk.get("b").get("brazos"), 50);
});

test("Puntos de una región = promedio de los grupos con datos", () => {
  const registros = [
    reg("press-frances-barra-z", "2026-11-20", [{ kg: 30, reps: 10 }]),
    reg("curl-barra", "2026-11-21", [{ kg: 40, reps: 8 }])
  ];
  const p = puntosPorGrupo({ registros, ejercicios: lib, musculos, fuerza, hoy: HOY, peso: 80, sexo: "hombre" }).porGrupo;
  const regiones = regionesDe(datos.regiones, datos.grupos);
  const m = porRegion(p, regiones, (l) => puntosRegion(l, fuerza.puntos.niveles));
  const grupos = ["biceps", "triceps"].filter((g) => p.has(g));
  assert.equal(grupos.length, 2);
  cerca(m.get("brazos").puntos, (p.get("biceps").puntos + p.get("triceps").puntos) / 2);
  assert.equal(m.get("brazos").grupos, 2); // antebrazo sin datos: no cuenta
});

test("Volumen de región = promedio por grupo de los entrenados; Progreso = promedio de sus ejercicios", () => {
  const vol = new Map([["cuadriceps", { porSemana: 12, total: 48, directas: 48, indirectas: 0 }], ["isquios", { porSemana: 6, total: 24, directas: 20, indirectas: 8 }]]);
  const regiones = regionesDe(datos.regiones, datos.grupos);
  cerca(porRegion(vol, regiones, volumenRegion).get("piernas").porSemana, 9);
  const prog = new Map([
    ["cuadriceps", { pct: 10, ejercicios: [{ id: "a", pct: 10 }] }],
    ["isquios", { pct: 1, ejercicios: [{ id: "b", pct: 0 }, { id: "c", pct: 2 }] }],
    ["gemelos", { pct: null, ejercicios: [] }]
  ]);
  cerca(porRegion(prog, regiones, progresoRegion).get("piernas").pct, 4); // (10 + 0 + 2) / 3
  assert.equal(porRegion(new Map([["gemelos", { pct: null, ejercicios: [] }]]), regiones, progresoRegion).get("piernas").pct, null);
});
