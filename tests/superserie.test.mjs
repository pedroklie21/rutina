// Pruebas del H14 (F-56): superserie con el bloque siguiente, solo por hoy.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  superseriesDe, paresDelDia, compatibles, ordenAlternado, trasCompletar, nombreCorto, letraSuperserie,
  etiquetasSuperserie, campoSuperserie
} from "../v2/js/superserie.js";
import { filasRegistro } from "../v2/js/registro.js";
import { faseDe, esDescarga, casillasObjetivo } from "../v2/js/programa.js";
import { resumenSesion, textoDetallado } from "../v2/js/resumen.js";
import { historialDe } from "../v2/js/historial.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const rutina = leer("../v2/data/rutinas/bloque-2.json");
const programa = leer("../v2/data/programa.json");
const dia = (n) => rutina.dias[n];
const bloque = (id) => rutina.dias.flatMap((d) => d.bloques).find((b) => b.id === id);
/** Datos de un bloque como los arma la vista: ejercicio por defecto y casillas de la fase. */
const dato = (b, fase = null, ejId = null) => ({ ejercicio: lib.get(ejId || b.opciones[0]), repsMin: b.repsMin, casillas: casillasObjetivo(b, fase) });
const par = (idA, fase = null, extra = {}) => {
  const a = bloque(idA);
  const d = rutina.dias.find((x) => x.bloques.includes(a));
  const b = d.bloques[d.bloques.indexOf(a) + 1] || null;
  return compatibles({ a: dato(a, fase), b: b ? dato(b, fase) : null, descarga: esDescarga(fase), ...extra });
};
const buscar = (nombreBloque, n) => dia(n).bloques.find((b) => b.nombre === nombreBloque).id;

test("Bloque 2 con los ejercicios por defecto: 18 parejas posibles", () => {
  let n = 0;
  for (const d of rutina.dias) {
    for (let i = 0; i < d.bloques.length - 1; i++) if (par(d.bloques[i].id).ok) n++;
  }
  assert.equal(n, 18);
});

test("entran Curl + Extensión (Torso) y Hombro posterior + Flexión de tronco (Pierna 1)", () => {
  assert.deepEqual(par(buscar("Curl", 0)), { ok: true });
  assert.deepEqual(par(buscar("Hombro posterior", 1)), { ok: true });
});

test("quedan fuera los pesados, el mismo músculo y dos compuestos", () => {
  const ph = par(buscar("Press horizontal", 0));
  assert.equal(ph.ok, false);
  assert.match(ph.motivo, /pocas reps/);
  assert.equal(par(buscar("Remo con apoyo", 3)).motivo, "mismo músculo principal");
  assert.equal(par(buscar("Curl con bíceps estirado", 3)).motivo, "mismo músculo principal");
  // Press vertical + Tirón vertical: los dos compuestos (y 8 reps), músculos distintos.
  assert.equal(par(buscar("Press vertical", 0)).motivo, "los dos son compuestos");
});

test("el último bloque no puede ser A1", () => {
  const ultimo = dia(0).bloques[dia(0).bloques.length - 1].id;
  assert.equal(par(ultimo).ok, false);
  assert.equal(par(ultimo).motivo, "ya no es el bloque siguiente");
});

test("descarga no; adaptación sí (fases de programa.json)", () => {
  const adaptacion = faseDe(programa, 1), progresion = faseDe(programa, 4), descarga = faseDe(programa, 8);
  assert.equal(esDescarga(adaptacion), false);
  assert.equal(esDescarga(descarga), true);
  const curl = buscar("Curl", 0);
  assert.equal(par(curl, adaptacion).ok, true);
  assert.equal(par(curl, progresion).ok, true);
  const d = par(curl, descarga);
  assert.equal(d.ok, false);
  // En descarga, Curl (2 series) queda con 1 casilla: lo dice antes que la descarga.
  assert.equal(d.motivo, "menos de 2 series");
  // Un bloque de 4 series en descarga sigue con 2 casillas: entonces el motivo es la descarga.
  assert.equal(par(buscar("Gemelos de pie", 1), descarga).motivo, "semana de descarga");
});

test("menos de 2 casillas en la sesión (no las series de la rutina) y un bloque ya emparejado", () => {
  const a = bloque(buscar("Curl", 0)), b = bloque(buscar("Extensión", 0));
  assert.equal(compatibles({ a: { ...dato(a), casillas: 1 }, b: dato(b) }).motivo, "menos de 2 series");
  assert.equal(compatibles({ a: dato(a), b: dato(b), ocupado: true }).motivo, "ya está en otra superserie");
  // Se usan los ejercicios elegidos HOY: Extensión cambiada a un curl = mismo músculo.
  assert.equal(compatibles({ a: dato(a), b: dato(b, null, "curl-martillo-cruzado") }).motivo, "mismo músculo principal");
});

test("superseriesDe: solo la fecha de la sesión (como soloHoy)", () => {
  const ss = { fecha: "2026-12-06", pares: ["b2-d1-b6", 3, ""] };
  assert.deepEqual(superseriesDe(ss, "2026-12-06"), ["b2-d1-b6"]);
  assert.deepEqual(superseriesDe(ss, "2026-12-07"), []);
  assert.deepEqual(superseriesDe(null, "2026-12-06"), []);
});

test("paresDelDia: sin solapes, sin otro día, sin el último bloque; en el orden del día", () => {
  const ids = dia(0).bloques.map((b) => b.id);
  const m = paresDelDia(["b2-d1-b6", "b2-d1-b5", "b2-d1-b4", "b2-d2-b1", "b2-d1-b7"], ids);
  // b5 choca con b6 (b6 ya está como A1 de b6+b7); b4+b5 sí entra.
  assert.deepEqual([...m], [["b2-d1-b4", "b2-d1-b5"], ["b2-d1-b6", "b2-d1-b7"]]);
  // Un bloque está como mucho en una superserie: b4+b5 y luego b5+b6 → solo la primera.
  assert.deepEqual([...paresDelDia(["b2-d1-b4", "b2-d1-b5"], ids)], [["b2-d1-b4", "b2-d1-b5"]]);
});

test("orden alternado con las mismas series", () => {
  const f = filasRegistro([], 3);
  const o = ordenAlternado(f, f);
  assert.deepEqual(o.map((p) => `${p.lado ? "A2" : "A1"}S${p.k + 1}:${p.descanso ?? "-"}`),
    ["A1S1:-", "A2S1:mayor", "A1S2:-", "A2S2:mayor", "A1S3:-", "A2S3:mayor"]);
});

test("orden alternado con series distintas: las que sobran al final con su descanso", () => {
  const o = ordenAlternado(filasRegistro([], 2), filasRegistro([], 4));
  assert.deepEqual(o.map((p) => `${p.lado ? "A2" : "A1"}S${p.k + 1}:${p.descanso ?? "-"}`),
    ["A1S1:-", "A2S1:mayor", "A1S2:-", "A2S2:mayor", "A2S3:propio", "A2S4:propio"]);
  const o2 = ordenAlternado(filasRegistro([], 3), filasRegistro([], 2));
  assert.equal(o2[o2.length - 1].lado, 0);
  assert.equal(o2[o2.length - 1].descanso, "propio");
});

test("orden alternado con calentamientos: no se alternan y los índices j siguen bien", () => {
  const cal = { kg: 20, reps: 10, tipo: "calentamiento" };
  const a1 = filasRegistro([cal, cal, { kg: 25, reps: 12 }], 2); // j: 0, 1 calentamientos; S1 = j 2; S2 = j 3
  const o = ordenAlternado(a1, filasRegistro([], 2));
  assert.equal(o.length, 4);
  assert.deepEqual(o.map((p) => [p.lado, p.j, p.k]), [[0, 2, 0], [1, 0, 0], [0, 3, 1], [1, 1, 1]]);
});

test("trasCompletar: A1 → A2 sin descanso; A2 → descanso mayor y vuelve a A1 S(k+1); al final, nada", () => {
  const o = ordenAlternado(filasRegistro([], 2), filasRegistro([], 2));
  const hechas = new Set();
  const hecha = (p) => hechas.has(`${p.lado}${p.k}`);
  hechas.add("00");
  let r = trasCompletar(o, 0, 0, hecha);
  assert.equal(r.descanso, null);
  assert.deepEqual([r.siguiente.lado, r.siguiente.k], [1, 0]);
  hechas.add("10");
  r = trasCompletar(o, 1, 0, hecha);
  assert.equal(r.descanso, "mayor");
  assert.deepEqual([r.siguiente.lado, r.siguiente.k], [0, 1]);
  hechas.add("01"); hechas.add("11");
  r = trasCompletar(o, 1, 1, hecha);
  assert.equal(r.siguiente, null);
  // Fuera de orden: si A2 S1 quedó sin hacer, se vuelve a ella.
  hechas.delete("10");
  assert.deepEqual([trasCompletar(o, 1, 1, hecha).siguiente.lado, trasCompletar(o, 1, 1, hecha).siguiente.k], [1, 0]);
});

test("nombreCorto", () => {
  assert.equal(nombreCorto("Extensión de tríceps en polea con cuerda"), "Extensión de tríceps");
  assert.equal(nombreCorto("Crunch en máquina"), "Crunch");
  assert.equal(nombreCorto("Pájaros en máquina (reverse pec deck)"), "Pájaros");
  assert.equal(nombreCorto("Curl femoral de pie a una pierna"), "Curl femoral de pie");
  assert.equal(nombreCorto("Press Pallof"), "Press Pallof");
  assert.equal(letraSuperserie(0), "A");
  assert.equal(letraSuperserie(1), "B");
});

test("campoSuperserie: en la sesión lo dice la pareja activa; otro día conserva el suyo", () => {
  assert.equal(campoSuperserie({ fechaRegistro: "2026-12-06", fechaSesion: "2026-12-06", activa: "b2-d1-b6", antes: undefined }), "b2-d1-b6");
  assert.equal(campoSuperserie({ fechaRegistro: "2026-12-06", fechaSesion: "2026-12-06", activa: null, antes: "b2-d1-b6" }), undefined);
  assert.equal(campoSuperserie({ fechaRegistro: "2026-12-01", fechaSesion: "2026-12-06", activa: null, antes: "b2-d1-b6" }), "b2-d1-b6");
  assert.equal(campoSuperserie({ fechaRegistro: "2026-12-01", fechaSesion: "2026-12-06", activa: null, antes: undefined }), undefined);
});

// Registros de una sesión con una superserie (Curl + Extensión) y un ejercicio suelto.
const F = "2026-12-06";
const reg = (bloqueId, ejercicioId, series, ms, extra = {}) =>
  ({ id: `u_${F}_${bloqueId}`, uid: "u", fecha: F, rutinaId: "bloque-2", diaId: "b2-d1", bloqueId, ejercicioId, series, _ms: ms, ...extra });
const sesion = [
  reg("b2-d1-b5", "elevacion-lateral-polea", [{ kg: 5, reps: 12 }], 1000),
  reg("b2-d1-b6", "curl-polea", [{ kg: 25, reps: 12 }, { kg: 25, reps: 11 }, { kg: 25, reps: 10 }], 2000, { superserie: "b2-d1-b6" }),
  reg("b2-d1-b7", "extension-triceps-polea-cuerda", [{ kg: 30, reps: 12 }, { kg: 30, reps: 12 }, { kg: 30, reps: 11 }], 2100, { superserie: "b2-d1-b6" })
];

test("etiquetasSuperserie: A1/A2 solo con los dos registros; varias superseries → A, B", () => {
  const et = etiquetasSuperserie(sesion);
  assert.equal(et.get(sesion[1]), "A1");
  assert.equal(et.get(sesion[2]), "A2");
  assert.equal(et.get(sesion[0]), undefined);
  assert.equal(etiquetasSuperserie([sesion[1]]).size, 0); // falta A2
  const otra = [reg("b2-d1-b3", "x", [], 1, { superserie: "b2-d1-b3" }), reg("b2-d1-b4", "y", [], 2, { superserie: "b2-d1-b3" })];
  const e2 = etiquetasSuperserie([...sesion, ...otra], (r) => Number(r.bloqueId.slice(-1)));
  assert.equal(e2.get(otra[0]), "A1");
  assert.equal(e2.get(sesion[1]), "B1");
  assert.equal(e2.get(sesion[2]), "B2");
});

test("Terminar sesión: A1/A2 en la lista y en una sola línea en el resumen detallado; nada cambia en los conteos", () => {
  const res = resumenSesion({ registros: sesion, ejercicios: lib, fecha: F });
  assert.deepEqual(res.ejercicios.map((e) => e.superserie), ["", "A1", "A2"]);
  assert.equal(res.nSeries, 7);
  const sin = resumenSesion({ registros: sesion.map(({ superserie, ...r }) => r), ejercicios: lib, fecha: F });
  assert.equal(sin.nSeries, res.nSeries);
  const txt = textoDetallado(res, { titulo: "Torso" }).split("\n");
  assert.equal(txt.length, 3);
  assert.equal(txt[2], `• A1 ${lib.get("curl-polea").nombre} · 25 kg × 12/11/10 · A2 ${lib.get("extension-triceps-polea-cuerda").nombre} · 30 kg × 12/12/11`);
  assert.match(txt[1], /^• Elevación lateral/);
});

test("Historial: A1/A2 en las filas de esa fecha", () => {
  const h = historialDe({ registros: sesion, ejercicios: lib, actual: { ...rutina, id: "bloque-2" }, rutinaDe: () => null });
  assert.equal(h.length, 1);
  assert.deepEqual(h[0].ejercicios.map((e) => e.superserie), ["", "A1", "A2"]);
  assert.ok(h[0].ejercicios.every((e) => !("r" in e)));
});
