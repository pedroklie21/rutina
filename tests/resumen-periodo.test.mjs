// Pruebas de v2/js/resumen-periodo.js (H16, F-43): resumen de la semana, el mes
// y el año. Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  periodoDe, moverPeriodo, etiquetaPeriodo, enCurso, factorKg, kgLevantados, equivalencia, textoKg,
  recordsDe, resumenPeriodo, textoCompartir, tituloCompartir, cambioPeso, fnum
} from "../v2/js/resumen-periodo.js";
import { cargaTotal } from "../v2/js/carga.js";

const lib = new Map([
  ["banca", { id: "banca", nombre: "Press de banca con barra", tipoRegistro: "peso", equipo: "barra", lateralidad: "bilateral" }],
  ["prensa", { id: "prensa", nombre: "Prensa de piernas", tipoRegistro: "peso", equipo: "maquina_discos", lateralidad: "bilateral" }],
  ["mancuernas", { id: "mancuernas", nombre: "Press con mancuernas", tipoRegistro: "peso", equipo: "mancuernas", lateralidad: "bilateral" }],
  ["alterno", { id: "alterno", nombre: "Curl alterno", tipoRegistro: "peso", equipo: "mancuernas", lateralidad: "alterno" }],
  ["remo1", { id: "remo1", nombre: "Remo a una mano", tipoRegistro: "peso", equipo: "mancuernas", lateralidad: "unilateral" }],
  ["goblet", { id: "goblet", nombre: "Sentadilla goblet", tipoRegistro: "peso", equipo: "mancuernas", lateralidad: "bilateral", unaMancuerna: true }],
  ["flexiones", { id: "flexiones", nombre: "Flexiones", tipoRegistro: "peso_corporal", equipo: "peso_corporal" }],
  ["dominadas", { id: "dominadas", nombre: "Dominadas asistidas", tipoRegistro: "asistido", equipo: "maquina_selector" }],
  ["plancha", { id: "plancha", nombre: "Plancha", tipoRegistro: "tiempo", equipo: "peso_corporal" }],
  ["fondos", { id: "fondos", nombre: "Fondos lastrados", tipoRegistro: "lastrado", equipo: "peso_corporal" }]
]);
const rutina = { id: "r", semanas: 8, dias: [{ id: "a" }, { id: "b" }, { id: "c" }], semanaTipo: ["a", null, "b", null, "c", null, null] };
const reg = (id, ejercicioId, fecha, series, extra = {}) => ({ id, ejercicioId, fecha, series, ...extra });
const total = (r) => { const e = lib.get(r.ejercicioId); return e ? cargaTotal(r, undefined, e) : r; };

// ---------- Períodos ----------

test("semana que cruza dos meses: lunes a domingo", () => {
  const p = periodoDe("semana", "2026-12-02");
  assert.deepEqual(p, { tipo: "semana", ini: "2026-11-30", fin: "2026-12-06" });
  assert.equal(etiquetaPeriodo(p, "2026-12-06"), "30 nov – 6 dic");
  assert.equal(etiquetaPeriodo(periodoDe("semana", "2026-12-09"), "2026-12-09"), "7–13 dic");
  assert.equal(etiquetaPeriodo(periodoDe("semana", "2025-12-31"), "2026-03-01"), "29 dic 2025 – 4 ene");
  assert.deepEqual(moverPeriodo(p, -1), { tipo: "semana", ini: "2026-11-23", fin: "2026-11-29" });
  assert.equal(enCurso(p, "2026-12-06"), true);
  assert.equal(enCurso(moverPeriodo(p, -1), "2026-12-06"), false);
});

test("mes y año calendario", () => {
  assert.deepEqual(periodoDe("mes", "2026-02-14"), { tipo: "mes", ini: "2026-02-01", fin: "2026-02-28" });
  assert.deepEqual(moverPeriodo(periodoDe("mes", "2026-01-31"), -1), { tipo: "mes", ini: "2025-12-01", fin: "2025-12-31" });
  assert.equal(etiquetaPeriodo(periodoDe("mes", "2026-12-06"), "2026-12-06"), "diciembre 2026");
  assert.deepEqual(periodoDe("anio", "2026-06-01"), { tipo: "anio", ini: "2026-01-01", fin: "2026-12-31" });
  assert.equal(tituloCompartir(periodoDe("mes", "2026-12-06"), "2026-12-06"), "Mi diciembre en Gymbrosio");
  assert.equal(tituloCompartir(periodoDe("mes", "2025-11-06"), "2026-12-06"), "Mi noviembre 2025 en Gymbrosio");
  assert.equal(tituloCompartir(periodoDe("anio", "2026-12-06"), "2026-12-06"), "Mi 2026 en Gymbrosio");
});

// ---------- Kg levantados ----------

test("kg con la carga total de la barra y de la máquina", () => {
  const regs = [
    reg("1", "banca", "2026-12-01", [{ kg: 40, reps: 10 }], { pesoBaseKg: 20 }),  // (40 + 20) × 10 = 600
    reg("2", "prensa", "2026-12-01", [{ kg: 100, reps: 10 }], { pesoBaseKg: 50 }) // (100 + 50) × 10 = 1500
  ];
  assert.equal(kgLevantados({ registros: regs, ejercicios: lib, total }), 2100);
  assert.equal(kgLevantados({ registros: regs, ejercicios: lib }), 1400); // sin la carga total: solo los discos
});

test("kg c/u: × 2 en bilateral y alterno, × 1 en unilateral y con una sola mancuerna", () => {
  assert.equal(factorKg(lib.get("mancuernas")), 2);
  assert.equal(factorKg(lib.get("alterno")), 2);
  assert.equal(factorKg(lib.get("remo1")), 1);
  assert.equal(factorKg(lib.get("goblet")), 1);
  assert.equal(factorKg(lib.get("banca")), 1);
  const regs = [
    reg("1", "mancuernas", "2026-12-01", [{ kg: 20, reps: 10 }]), // 400
    reg("2", "alterno", "2026-12-01", [{ kg: 10, reps: 10 }]),    // 200
    reg("3", "remo1", "2026-12-01", [{ kg: 30, reps: 10 }]),      // 300
    reg("4", "goblet", "2026-12-01", [{ kg: 24, reps: 10 }])      // 240
  ];
  assert.equal(kgLevantados({ registros: regs, ejercicios: lib }), 1140);
});

test("calentamientos y caídas no cuentan; peso corporal, asistido, lastrado y tiempo tampoco", () => {
  const regs = [
    reg("1", "banca", "2026-12-01", [{ kg: 20, reps: 10, tipo: "calentamiento" }, { kg: 60, reps: 8 }, { kg: 60, reps: 8, tipo: "drop", caidas: [{ kg: 40, reps: 8 }] }]),
    reg("2", "flexiones", "2026-12-01", [{ reps: 20 }]),
    reg("3", "dominadas", "2026-12-01", [{ kg: 20, reps: 8 }]),
    reg("4", "fondos", "2026-12-01", [{ kg: 10, reps: 8 }]),
    reg("5", "plancha", "2026-12-01", [{ seg: 60 }])
  ];
  assert.equal(kgLevantados({ registros: regs, ejercicios: lib }), 960);
  const res = resumenPeriodo({ periodo: periodoDe("semana", "2026-12-01"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(res.series, 6); // 2 de banca (sin el calentamiento ni la caída) + 4
  assert.equal(res.sesiones, 1);
});

// ---------- Equivalencias ----------

test("equivalencia: menos de 200 kg no se muestra; el objeto más pesado que no supere el total", () => {
  assert.equal(equivalencia(199), null);
  assert.equal(equivalencia(0), null);
  assert.equal(equivalencia(200).texto, "como 1 moto 🏍️");
  assert.equal(equivalencia(12400).texto, "como 1 autobús 🚌");
  assert.equal(equivalencia(9000).texto, "como 1,1 tiranosaurios 🦖");
  assert.equal(equivalencia(7000).texto, "como 1,2 elefantes 🐘");
  assert.equal(equivalencia(41000).texto, "como 3,4 autobuses 🚌");
  assert.equal(equivalencia(1_800_000).texto, "como 12 ballenas azules 🐋"); // 10 o más: sin decimales
  assert.equal(textoKg(12400), "≈12,4 t");
  assert.equal(textoKg(850.4), "≈850 kg");
  assert.equal(fnum(1234567.89, 1), "1.234.567,9");
});

// ---------- Récords ----------

test("récords: la primera sesión no es récord; peso máximo con la carga total", () => {
  const regs = [
    reg("1", "banca", "2026-11-02", [{ kg: 40, reps: 8 }], { pesoBaseKg: 20 }), // 60: primera, no es récord
    reg("2", "banca", "2026-11-09", [{ kg: 40, reps: 10 }], { pesoBaseKg: 20 }), // 60 con más reps: no es récord de peso
    reg("3", "banca", "2026-11-16", [{ kg: 45, reps: 8 }], { pesoBaseKg: 20 }), // 65: récord (antes 60)
    reg("4", "banca", "2026-11-23", [{ kg: 50, reps: 6 }], { pesoBaseKg: 20 })  // 70: récord (antes 65)
  ];
  const r = recordsDe({ registros: regs, ejercicios: lib, total });
  assert.deepEqual(r.map((x) => [x.fecha, x.valor, x.antes]), [["2026-11-16", 65, 60], ["2026-11-23", 70, 65]]);
});

test("récords: un registro dudoso no cuenta ni como récord ni como marca anterior", () => {
  const regs = [
    reg("1", "banca", "2026-11-02", [{ kg: 60, reps: 8 }]),
    reg("2", "banca", "2026-11-09", [{ kg: 600, reps: 8 }]), // error de tipeo
    reg("3", "banca", "2026-11-16", [{ kg: 65, reps: 8 }])
  ];
  assert.deepEqual(recordsDe({ registros: regs, ejercicios: lib, dudosos: new Set(["2"]) }).map((x) => [x.fecha, x.valor]), [["2026-11-16", 65]]);
  assert.deepEqual(recordsDe({ registros: regs, ejercicios: lib }).map((x) => x.fecha), ["2026-11-09"]);
});

test("récords: asistido con menos ayuda, peso corporal con más reps, tiempo con más segundos", () => {
  const regs = [
    reg("1", "dominadas", "2026-11-02", [{ kg: 30, reps: 8 }]),
    reg("2", "dominadas", "2026-11-09", [{ kg: 35, reps: 10 }]), // más ayuda: no
    reg("3", "dominadas", "2026-11-16", [{ kg: 25, reps: 6 }]),  // menos ayuda: récord
    reg("4", "flexiones", "2026-11-02", [{ reps: 15 }]),
    reg("5", "flexiones", "2026-11-09", [{ reps: 18 }]),
    reg("6", "plancha", "2026-11-02", [{ seg: 60 }]),
    reg("7", "plancha", "2026-11-09", [{ seg: 50 }])
  ];
  const r = recordsDe({ registros: regs, ejercicios: lib });
  assert.deepEqual(r.map((x) => [x.ejercicioId, x.fecha, x.valor, x.antes]), [
    ["flexiones", "2026-11-09", 18, 15],
    ["dominadas", "2026-11-16", 25, 30]
  ]);
  const res = resumenPeriodo({ periodo: periodoDe("mes", "2026-11-01"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(res.records.n, 2);
  assert.equal(res.records.lista[0].texto, "Dominadas asistidas: ayuda 25 kg (antes 30 kg)");
  assert.equal(res.records.lista[1].texto, "Flexiones: 18 reps (antes 15)");
});

test("lista de récords: una línea por ejercicio, con el valor de antes del período", () => {
  const regs = [
    reg("1", "mancuernas", "2026-11-23", [{ kg: 25, reps: 8 }]),
    reg("2", "mancuernas", "2026-12-01", [{ kg: 27.5, reps: 8 }]),
    reg("3", "mancuernas", "2026-12-03", [{ kg: 30, reps: 6 }])
  ];
  const res = resumenPeriodo({ periodo: periodoDe("semana", "2026-12-01"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(res.records.n, 2);
  assert.equal(res.records.lista.length, 1);
  assert.equal(res.records.lista[0].texto, "Press con mancuernas: 30 kg c/u (antes 25)");
});

// ---------- Resumen y racha ----------

const semanas = (fechas) => fechas.map((f, i) => reg(`s${i}`, "banca", f, [{ kg: 40, reps: 10 }], { pesoBaseKg: 20 }));

test("resumen de una semana cerrada: sesiones, mejoraron y racha", () => {
  const regs = semanas([
    "2026-11-16", "2026-11-18", "2026-11-20",
    "2026-11-23", "2026-11-25", "2026-11-27"
  ]);
  regs[5].series = [{ kg: 45, reps: 10 }];
  const res = resumenPeriodo({ periodo: periodoDe("semana", "2026-11-23"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06", total });
  assert.equal(res.sesiones, 3);
  assert.equal(res.previstos, 3);
  assert.equal(res.cumplida, true);
  assert.equal(res.series, 3);
  assert.equal(res.kg, 600 + 600 + 650);
  assert.equal(res.mejoraron, 1);
  assert.equal(res.comparados, 1);
  assert.equal(res.racha, 2);
  assert.equal(res.enCurso, false);
});

test("racha al final de una semana ya cerrada sin cumplir = 0; en la semana en curso no se corta", () => {
  const regs = semanas(["2026-11-16", "2026-11-18", "2026-11-20", "2026-11-23", "2026-11-25", "2026-12-01"]);
  const cerrada = resumenPeriodo({ periodo: periodoDe("semana", "2026-11-23"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(cerrada.racha, 0);
  const actual = resumenPeriodo({ periodo: periodoDe("semana", "2026-12-01"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-02" });
  assert.equal(actual.racha, 0); // la anterior no se cumplió
  const antes = resumenPeriodo({ periodo: periodoDe("semana", "2026-11-16"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(antes.racha, 1);
});

test("mes: total y promedio por semana", () => {
  const regs = semanas(["2026-11-02", "2026-11-04", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-01"]);
  const res = resumenPeriodo({ periodo: periodoDe("mes", "2026-11-15"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06" });
  assert.equal(res.sesiones, 6);
  assert.equal(fnum(res.porSemana, 1), "1,4"); // 6 en 30 días
});

test("usuario sin registros: todo en 0, sin errores", () => {
  const res = resumenPeriodo({ periodo: periodoDe("semana", "2026-11-30"), registros: [], ejercicios: lib, rutina, hoy: "2026-12-06", medidas: [] });
  assert.equal(res.sesiones, 0);
  assert.equal(res.kg, 0);
  assert.equal(res.equivalencia, null);
  assert.equal(res.records.n, 0);
  assert.equal(res.racha, 0);
  assert.equal(res.peso, null);
  assert.equal(textoCompartir(res, "2026-12-06"), "Mi semana en Gymbrosio (30 nov – 6 dic): sin sesiones");
});

test("cambio de peso corporal: último del período frente al último de antes", () => {
  const medidas = [
    { fecha: "2026-11-20", pesoKg: 80 },
    { fecha: "2026-12-01", pesoKg: 79.6 },
    { fecha: "2026-12-04", pesoKg: 79.2 },
    { fecha: "2026-12-05", cinturaCm: 90 }
  ];
  assert.deepEqual(cambioPeso(medidas, "2026-11-30", "2026-12-06"), { kg: -0.8, desde: "2026-11-20", hasta: "2026-12-04" });
  assert.deepEqual(cambioPeso(medidas.slice(1), "2026-11-30", "2026-12-06"), { kg: -0.4, desde: "2026-12-01", hasta: "2026-12-04" });
  assert.equal(cambioPeso([{ fecha: "2026-12-01", pesoKg: 80 }], "2026-11-30", "2026-12-06"), null);
});

test("texto para compartir: omite las partes en 0 y nunca lleva el peso corporal", () => {
  const regs = semanas(["2026-11-30", "2026-12-02", "2026-12-04"]);
  regs.push(reg("x", "prensa", "2026-12-04", [{ kg: 200, reps: 10 }, { kg: 200, reps: 10 }], { pesoBaseKg: 50 }));
  const res = resumenPeriodo({
    periodo: periodoDe("semana", "2026-12-01"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06", total,
    medidas: [{ fecha: "2026-11-01", pesoKg: 80 }, { fecha: "2026-12-03", pesoKg: 79 }],
    insignias: { lista: [{ id: "sesiones-10", nombre: "10 sesiones", fecha: "2026-12-04", ganada: true }] }
  });
  assert.equal(res.peso.kg, -1);
  const t = textoCompartir(res, "2026-12-06");
  assert.equal(t, "Mi semana en Gymbrosio (30 nov – 6 dic): 3 de 3 sesiones ✅ · 5 series · ≈6,8 t levantadas (como 1,1 elefantes 🐘) · racha de 1 semana 🔥 · 🏅 10 sesiones");
  assert.doesNotMatch(t, /79|80|peso/i);
  assert.doesNotMatch(t, /récord/); // 0 récords: se omite
});

test("texto para compartir del mes: total y promedio por semana", () => {
  const regs = semanas(["2026-11-02", "2026-11-04", "2026-11-09"]);
  const res = resumenPeriodo({ periodo: periodoDe("mes", "2026-11-15"), registros: regs, ejercicios: lib, rutina, hoy: "2026-12-06", total });
  assert.equal(textoCompartir(res, "2026-12-06"), "Mi noviembre en Gymbrosio: 3 sesiones (0,7 por semana) · 3 series · ≈1,8 t levantadas (como 1,2 hipopótamos 🦛)");
});
