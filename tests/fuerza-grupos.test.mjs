// Pruebas de v2/js/fuerza-grupos.js (H11): gráfico de araña y puntos de fuerza.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  fuerzaPorGrupo, progresoPorGrupo, volumenPorGrupo, rankingGrupo, puntosEjercicio, puntosPorGrupo,
  pesoCorporal, nivelDe, puntosValidos, puntosParaCompartir, grupoDeEjercicio
} from "../v2/js/fuerza-grupos.js";
import { fasesSinFallo } from "../v2/js/fuerza.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const fuerza = leer("../v2/data/fuerza.json");
const programa = leer("../v2/data/programa.json");
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const musculos = new Map(leer("../v2/data/musculos.json").musculos.map((m) => [m.id, m]));
const sinFallo = fasesSinFallo(programa);
const reg = (ejercicioId, fecha, series, extra = {}) => ({ ejercicioId, fecha, series, ...extra });
const base = { ejercicios: lib, musculos, fuerza, sinFallo };
const cerca = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const HOY = "2026-12-01";

test("los datos traen el bloque puntos", () => {
  assert.ok(puntosValidos(fuerza));
  assert.equal(grupoDeEjercicio(lib.get("press-banca-barra"), musculos), "pecho");
});

test("puntos: banca 80 kg de 1RM con 80 kg (hombre) = 100; con 100 kg = 86", () => {
  const p = fuerza.puntos;
  assert.equal(Math.round(puntosEjercicio(80, 80, "hombre", p, "press-horizontal")), 100);
  assert.equal(Math.round(puntosEjercicio(80, 100, "hombre", p, "press-horizontal")), 86);
});

test("puntos sin sexo: promedio de las referencias de hombre y mujer", () => {
  const p = fuerza.puntos, e = p.exponente, ref = p.referencias["press-horizontal"];
  const den = ((ref.hombre * 80) / 80 ** e + (ref.mujer * 60) / 60 ** e) / 2;
  const esperado = (100 * (80 / 80 ** e)) / den;
  cerca(puntosEjercicio(80, 80, null, p, "press-horizontal"), esperado);
  cerca(puntosEjercicio(80, 80, "nd", p, "press-horizontal"), esperado);
  const h = puntosEjercicio(80, 80, "hombre", p, "press-horizontal"), m = puntosEjercicio(80, 80, "mujer", p, "press-horizontal");
  assert.ok(esperado > h && esperado < m);
});

test("niveles según puntos.niveles", () => {
  assert.equal(nivelDe(0, fuerza.puntos.niveles).id, "principiante");
  assert.equal(nivelDe(100, fuerza.puntos.niveles).id, "intermedio");
  assert.equal(nivelDe(149.9, fuerza.puntos.niveles).id, "intermedio");
  assert.equal(nivelDe(250, fuerza.puntos.niveles).nombre, "Élite");
});

test("kgReal sale del mismo ejercicio que kgEstimado", () => {
  const registros = [
    // banca con barra: e1RM (60+20) × (1 + 8/30) = 101,3 kg (estimado alto)
    reg("press-banca-barra", "2026-11-25", [{ kg: 60, reps: 8 }, { kg: 50, reps: 10 }], { pesoBaseKg: 20, fase: "progresion" }),
    // banca con mancuernas: serie más pesada 40 kg c/u × 2 = 80 kg real, pero menos estimado
    reg("press-banca-mancuernas", "2026-11-26", [{ kg: 30, reps: 5 }], { fase: "progresion" }),
    // máquina de pecho con mucho peso real (relativa alta): no debe dar el real
    reg("press-pecho-maquina", "2026-11-27", [{ kg: 70, reps: 6 }], { fase: "progresion" })
  ];
  const m = fuerzaPorGrupo({ ...base, registros, hoy: HOY });
  const pecho = m.get("pecho");
  assert.equal(pecho.ejercicioId, "press-banca-barra");
  cerca(pecho.kgEstimado, 80 * (1 + 8 / 30));
  assert.equal(pecho.kgReal, 80);             // 60 kg de discos + 20 kg de barra
  assert.equal(pecho.serieReal.kg, 60);       // se muestra como se anotó
  assert.equal(pecho.aprox, false);
});

test("ventana de fuerza: sin fases sin fallo; si solo hay de esas, se usan con ≈", () => {
  const registros = [
    reg("press-banca-barra", "2026-11-25", [{ kg: 80, reps: 8 }], { fase: "adaptacion" }),
    reg("press-banca-barra", "2026-11-28", [{ kg: 60, reps: 8 }], { fase: "progresion" }),
    reg("sentadilla-trasera-barra", "2026-11-20", [{ kg: 100, reps: 5 }], { fase: "adaptacion" }),
    reg("sentadilla-trasera-barra", "2026-09-01", [{ kg: 200, reps: 5 }], { fase: "progresion" }) // fuera de la ventana
  ];
  const m = fuerzaPorGrupo({ ...base, registros, hoy: HOY });
  cerca(m.get("pecho").kgEstimado, 60 * (1 + 8 / 30));
  assert.equal(m.get("pecho").aprox, false);
  cerca(m.get("cuadriceps").kgEstimado, 100 * (1 + 5 / 30));
  assert.equal(m.get("cuadriceps").aprox, true);
});

test("progreso %: base desde el inicio, últimas 8 semanas y eje vacío sin base", () => {
  const registros = [
    reg("press-banca-barra", "2026-08-03", [{ kg: 50, reps: 10 }]),   // inicio (primeras 4 semanas)
    reg("press-banca-barra", "2026-08-20", [{ kg: 60, reps: 10 }]),   // inicio
    reg("press-banca-barra", "2026-10-15", [{ kg: 65, reps: 10 }]),   // semanas 5–8
    reg("press-banca-barra", "2026-11-25", [{ kg: 72, reps: 10 }]),   // últimas 4 semanas
    reg("sentadilla-trasera-barra", "2026-11-20", [{ kg: 100, reps: 5 }]) // solo reciente: sin base
  ];
  const ini = progresoPorGrupo({ ...base, registros, hoy: HOY, base: "inicio" });
  cerca(ini.get("pecho").pct, (72 / 60 - 1) * 100);
  const ocho = progresoPorGrupo({ ...base, registros, hoy: HOY, base: "8sem" });
  cerca(ocho.get("pecho").pct, (72 / 65 - 1) * 100);
  assert.equal(ini.has("cuadriceps"), false);
  assert.equal(ocho.has("cuadriceps"), false);
  // sin datos recientes: vacío
  const viejo = progresoPorGrupo({ ...base, registros: registros.slice(0, 3), hoy: HOY, base: "8sem" });
  assert.equal(viejo.has("pecho"), false);
});

test("volumen: promedio de las 4 semanas completas anteriores, solo directas", () => {
  // hoy martes 1 dic: semanas completas del 2 al 29 nov
  const registros = [
    reg("press-banca-barra", "2026-11-03", [{ kg: 50, reps: 8 }, { kg: 50, reps: 8 }, { kg: 50, reps: 8 }]),
    reg("press-banca-barra", "2026-11-24", [{ kg: 50, reps: 8 }, { kg: 50, reps: 8 }, { kg: 50, reps: 8 }, { kg: 50, reps: 8 }, { kg: null, reps: null }]),
    reg("press-banca-barra", "2026-12-01", [{ kg: 50, reps: 8 }]),   // semana actual: no cuenta
    reg("press-banca-barra", "2026-10-30", [{ kg: 50, reps: 8 }])    // antes: no cuenta
  ];
  const v = volumenPorGrupo({ registros, ejercicios: lib, musculos, hoy: HOY });
  assert.equal(v.get("pecho").total, 7);
  cerca(v.get("pecho").porSemana, 7 / 4);
  assert.equal(v.has("triceps"), false); // el tríceps es secundario de la banca: no cuenta
});

test("ranking con 3 miembros: el mejor = 100", () => {
  const r = rankingGrupo(new Map([
    ["a", new Map([["pecho", 100], ["espalda", 50]])],
    ["b", new Map([["pecho", 80], ["espalda", 100]])],
    ["c", new Map([["pecho", 50]])]
  ]));
  assert.equal(r.get("a").get("pecho"), 100);
  assert.equal(r.get("b").get("pecho"), 80);
  assert.equal(r.get("c").get("pecho"), 50);
  assert.equal(r.get("b").get("espalda"), 100);
  assert.equal(r.get("a").get("espalda"), 50);
  assert.equal(r.get("c").has("espalda"), false);
});

test("peso corporal: promedio de esta semana, si no el último (viejo si > 8 semanas)", () => {
  assert.equal(pesoCorporal([], HOY), null);
  const semana = pesoCorporal([{ fecha: "2026-11-30", pesoKg: 80 }, { fecha: "2026-12-01", pesoKg: 81 }, { fecha: "2026-11-01", pesoKg: 90 }], HOY);
  assert.equal(semana.kg, 80.5);
  assert.equal(semana.semana, true);
  const ultimo = pesoCorporal([{ fecha: "2026-11-20", pesoKg: 79 }], HOY);
  assert.equal(ultimo.kg, 79);
  assert.equal(ultimo.viejo, false);
  assert.equal(pesoCorporal([{ fecha: "2026-09-01", pesoKg: 79 }], HOY).viejo, true);
});

test("puntos por grupo: mejor por familia, promedio ponderado y lo que se comparte", () => {
  // 1RM de banca = 80 kg (60 × (1 + 10/30)); hombre de 80 kg → 100 puntos en press horizontal
  const registros = [reg("press-banca-barra", "2026-11-25", [{ kg: 60, reps: 10 }])];
  const r = puntosPorGrupo({ ...base, registros, hoy: HOY, peso: 80, sexo: "hombre" });
  const pecho = r.porGrupo.get("pecho");
  assert.equal(Math.round(pecho.puntos), 100);
  assert.equal(pecho.nivel.id, "intermedio");
  assert.equal(pecho.aprox, false); // confianza media
  assert.equal(r.sinSexo, false);
  const c = puntosParaCompartir(r);
  assert.deepEqual(c, { puntos: { pecho: 100 }, nivel: "intermedio" });
  // sin peso: nada
  assert.equal(puntosPorGrupo({ ...base, registros, hoy: HOY, peso: null, sexo: "hombre" }).porGrupo.size, 0);
  assert.equal(puntosParaCompartir(puntosPorGrupo({ ...base, registros: [], hoy: HOY, peso: 80, sexo: null })), null);
});

test("puntos: con dos familias en el grupo, promedio ponderado por la confianza más baja", () => {
  const registros = [
    reg("press-banca-barra", "2026-11-25", [{ kg: 60, reps: 10 }]),          // press-horizontal (media)
    reg("aperturas-mancuernas", "2026-11-25", [{ kg: 12, reps: 10 }])        // aperturas (baja)
  ];
  const r = puntosPorGrupo({ ...base, registros, hoy: HOY, peso: 80, sexo: "hombre" });
  const pb = puntosEjercicio(80, 80, "hombre", fuerza.puntos, "press-horizontal");
  const kgAp = (12 * (1 + 10 / 30) * 2) / fuerza.ejercicios["aperturas-mancuernas"].relativa;
  const pa = puntosEjercicio(kgAp, 80, "hombre", fuerza.puntos, "aperturas");
  const w = fuerza.pesoConfianza;
  cerca(r.porGrupo.get("pecho").puntos, (w.media * pb + w.baja * pa) / (w.media + w.baja));
});

test("sin bloque puntos: no hay puntos y no falla", () => {
  const { puntos, ...sin } = fuerza;
  assert.equal(puntosValidos(sin), false);
  const r = puntosPorGrupo({ ...base, fuerza: sin, registros: [reg("press-banca-barra", "2026-11-25", [{ kg: 60, reps: 10 }])], hoy: HOY, peso: 80, sexo: "hombre" });
  assert.equal(r.porGrupo.size, 0);
});
