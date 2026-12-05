// Pruebas del H13 (F-39, F-40): tipos de serie (calentamiento, al fallo, drop set),
// "repetir la vez pasada" y que todo lo que lee series use la misma regla.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  seriesValidas, seriesQueCuentan, conSeriesQueCuentan, limpiarSeries, hayValores, filasRegistro, textoSeries,
  textoConTipos, resumenTarjeta, sugerencia, sugerenciaDatos, valoresRepetir, textoValores, vezPasada, unoRM,
  propuestaCaida, dropPermitido, avisoDrop, tipoSerie, cuentaSerie
} from "../v2/js/registro.js";
import { kgTrabajo, fechaPropuesta } from "../v2/js/programa.js";
import { e1rmRegistro, fasesSinFallo } from "../v2/js/fuerza.js";
import { fuerzaPorGrupo, seriesPorGrupo, progresoPorEjercicio } from "../v2/js/fuerza-grupos.js";
import { maximoAnotado, registrosDudosos } from "../v2/js/calidad.js";
import { cargasPorSesion } from "../v2/js/recuperacion.js";
import { constanciaDe } from "../v2/js/constancia.js";
import { progresoDe, sesionesPorEjercicio } from "../v2/js/progreso.js";
import { resumenSesion } from "../v2/js/resumen.js";
import { historialDe } from "../v2/js/historial.js";
import { cargaTotal } from "../v2/js/carga.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const fuerza = leer("../v2/data/fuerza.json");
const programa = leer("../v2/data/programa.json");
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const musculos = new Map(leer("../v2/data/musculos.json").musculos.map((m) => [m.id, m]));
const sinFallo = fasesSinFallo(programa);
const reg = (ejercicioId, fecha, series, extra = {}) => ({ ejercicioId, fecha, series, ...extra });
const HOY = "2026-12-01";
const BANCA = lib.get("press-banca-barra");

// Una sesión normal y la misma con un calentamiento MÁS PESADO delante (no debería cambiar nada).
const normales = [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 7 }];
const conCal = [{ kg: 100, reps: 5, tipo: "calentamiento" }, ...normales];
const rango = { n: 3, lo: 6, hi: 8 };

test("tipoSerie y cuentaSerie: sin campo = normal; solo el calentamiento no cuenta", () => {
  assert.equal(tipoSerie({ kg: 60, reps: 8 }), "normal");
  assert.equal(tipoSerie({ tipo: "otro" }), "normal");
  assert.equal(tipoSerie(null), "normal");
  assert.equal(cuentaSerie({ tipo: "calentamiento" }), false);
  assert.equal(cuentaSerie({ tipo: "fallo" }), true);
  assert.equal(cuentaSerie({ tipo: "drop" }), true);
  const sin = [{ kg: 1, reps: 1 }];
  assert.equal(seriesQueCuentan(sin), sin); // mismo arreglo si no hay calentamientos
  const r = reg("x", HOY, sin);
  assert.equal(conSeriesQueCuentan(r), r);
});

test("un calentamiento más pesado no cambia series válidas, 1RM, kg de trabajo ni la sugerencia", () => {
  assert.deepEqual(seriesValidas(conCal, "peso"), seriesValidas(normales, "peso"));
  assert.equal(unoRM(seriesValidas(conCal, "peso")), unoRM(seriesValidas(normales, "peso")));
  assert.equal(kgTrabajo(conCal), 60);
  const a = sugerencia({ series: conCal, tipo: "peso", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5 });
  const b = sugerencia({ series: normales, tipo: "peso", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5 });
  assert.equal(a, b);
  assert.equal(a, "Mantén 60 kg y suma 1 rep");
  assert.equal(textoSeries(conCal, "peso"), "60 kg × 8/8/7"); // "la vez pasada" muestra solo lo que cuenta
});

test("la vez pasada: un registro solo de calentamiento no cuenta", () => {
  const regs = [
    { ...reg("press-banca-barra", "2026-11-20", normales), id: "a" },
    { ...reg("press-banca-barra", "2026-11-25", [{ kg: 40, reps: 10, tipo: "calentamiento" }]), id: "b" }
  ];
  assert.equal(vezPasada(regs, "press-banca-barra", HOY, "peso").id, "a");
  assert.equal(fechaPropuesta(regs.slice(1), HOY), HOY);
});

test("limpiarSeries: conserva tipo y caídas; las normales quedan como siempre", () => {
  assert.deepEqual(limpiarSeries([{ kg: 60, reps: 8 }, { kg: null, reps: null }], "peso"), [{ kg: 60, reps: 8 }]);
  assert.deepEqual(limpiarSeries([{ kg: 40, reps: 10, tipo: "calentamiento" }, { kg: 60, reps: 8, tipo: "fallo", extra: 1 }], "peso"),
    [{ kg: 40, reps: 10, tipo: "calentamiento" }, { kg: 60, reps: 8, tipo: "fallo" }]);
  // drop: hasta 4 caídas, sin las vacías del final; caídas en otra serie se quitan
  const d = limpiarSeries([{ kg: 60, reps: 8, tipo: "drop", caidas: [{ kg: 45, reps: 6 }, { kg: 35, reps: null }, { kg: null, reps: null },
    { kg: 1, reps: 1 }, { kg: 2, reps: 2 }] }, { kg: 50, reps: 8, caidas: [{ kg: 1, reps: 1 }] }], "peso");
  assert.deepEqual(d[0].caidas, [{ kg: 45, reps: 6 }, { kg: 35, reps: null }, { kg: null, reps: null }, { kg: 1, reps: 1 }]);
  assert.deepEqual(d[1], { kg: 50, reps: 8 });
  // una marca sin números no se recorta (se ve al repintar); el registro igual no se guarda (hayValores)
  const marca = limpiarSeries([{ kg: 60, reps: 8 }, { tipo: "fallo" }], "peso");
  assert.deepEqual(marca, [{ kg: 60, reps: 8 }, { kg: null, reps: null, tipo: "fallo" }]);
  assert.equal(hayValores([{ kg: null, reps: null, tipo: "calentamiento" }]), false);
  assert.equal(hayValores([{ kg: null, reps: null, tipo: "drop", caidas: [{ kg: 40, reps: null }] }]), true);
  assert.equal(hayValores(marca), true);
});

test("filasRegistro: los calentamientos no ocupan casillas objetivo", () => {
  const f = filasRegistro([{ kg: 40, reps: 10, tipo: "calentamiento" }, { kg: 60, reps: 8 }], 3);
  assert.deepEqual(f.map((x) => [x.j, x.k, x.c, x.tipo]), [[0, null, 0, "calentamiento"], [1, 0, null, "normal"], [2, 1, null, "normal"], [3, 2, null, "normal"]]);
  assert.equal(filasRegistro([], 3).length, 3);
  assert.equal(filasRegistro([{ kg: 1, reps: 1 }, { kg: 1, reps: 1 }, { kg: 1, reps: 1 }, { kg: 1, reps: 1 }], 3).length, 4);
});

test("✓ repetir: con sugerencia de subir usa el peso sugerido y las reps mínimas", () => {
  const arriba = [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }];
  const s = sugerenciaDatos({ series: arriba, tipo: "peso", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5 });
  assert.equal(s.texto, "Sube a 62,5 kg y vuelve a 6 reps");
  assert.deepEqual(s.subir, { kg: 62.5, reps: 6 });
  assert.deepEqual(valoresRepetir({ previo: arriba[1], tipo: "peso", subir: s.subir }), { kg: 62.5, reps: 6 });
  assert.equal(textoValores({ kg: 62.5, reps: 6 }, "peso"), "62,5 kg × 6");
  // sin subir: lo de la vez pasada
  const m = sugerenciaDatos({ series: normales, tipo: "peso", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5 });
  assert.equal(m.subir, null);
  assert.deepEqual(valoresRepetir({ previo: normales[2], tipo: "peso", subir: m.subir }), { kg: 60, reps: 7 });
  // con peso base: la sugerencia va con la carga total; el ✓ copia los DISCOS
  const total = arriba.map((x) => ({ ...x, kg: x.kg + 20 }));
  const sb = sugerenciaDatos({ series: total, tipo: "peso", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5, base: 20 });
  assert.equal(sb.texto, "Sube a 62,5 kg en discos y vuelve a 6 reps");
  assert.deepEqual(valoresRepetir({ previo: arriba[0], tipo: "peso", subir: sb.subir, base: 20 }), { kg: 62.5, reps: 6 });
  // otros tipos y una serie de la vez pasada vacía
  assert.deepEqual(valoresRepetir({ previo: { reps: 12 }, tipo: "peso_corporal" }), { reps: 12 });
  assert.deepEqual(valoresRepetir({ previo: { seg: 40 }, tipo: "tiempo" }), { seg: 40 });
  assert.equal(valoresRepetir({ previo: { kg: 60, reps: null }, tipo: "peso" }), null);
  const lastre = sugerenciaDatos({ series: [{ kg: 10, reps: 8 }, { kg: 10, reps: 8 }, { kg: 10, reps: 8 }], tipo: "lastrado", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5 });
  assert.deepEqual(lastre.subir, { kg: 12.5, reps: 6 });
});

test("sugerencia con discos por lado (y el texto de siempre sin ellos)", () => {
  const arriba = [{ kg: 57.5, reps: 8 }, { kg: 57.5, reps: 8 }, { kg: 57.5, reps: 8 }].map((x) => ({ ...x, kg: x.kg + 20 }));
  const op = { series: arriba, tipo: "peso", rango, rangoAntes: { lo: 6, hi: 8 }, inc: 2.5, base: 20 };
  const s = sugerenciaDatos({ ...op, lado: (kg) => (kg === 60 ? "20 + 10" : "?") });
  assert.equal(s.texto, "Sube a 60 kg en discos (por lado: 20 + 10) y vuelve a 6 reps");
  assert.equal(s.kgDiscos, 60);
  assert.equal(sugerencia(op), "Sube a 60 kg en discos y vuelve a 6 reps");
});

test("drop set: propuesta de la caída, cuándo se ofrece y el aviso de la barra", () => {
  assert.equal(propuestaCaida(60, 0, 2.5), 47.5);   // 48 → 47,5
  assert.equal(propuestaCaida(60, 20, 2.5), 42.5);  // total 80 → 64 − 20 = 44 → 42,5 en discos
  assert.equal(propuestaCaida(20, 0, 5), 15);
  assert.equal(propuestaCaida(5, 20, 2.5), 0);
  assert.equal(dropPermitido({ equipo: "polea", tipo: "peso", ultima: true, sinFallo: false }), true);
  assert.equal(dropPermitido({ equipo: "barra", tipo: "peso", ultima: true, sinFallo: false }), true);
  assert.equal(dropPermitido({ equipo: "polea", tipo: "peso", ultima: false, sinFallo: false }), false);
  assert.equal(dropPermitido({ equipo: "polea", tipo: "peso", ultima: true, sinFallo: true }), false);
  assert.equal(dropPermitido({ equipo: "peso_corporal", tipo: "peso", ultima: true, sinFallo: false }), false);
  assert.equal(dropPermitido({ equipo: "maquina_selector", tipo: "asistido", ultima: true, sinFallo: false }), false);
  assert.equal(avisoDrop("barra"), "Hay que quitar discos.");
  assert.equal(avisoDrop("polea"), "");
});

const drop = [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8, tipo: "drop", caidas: [{ kg: 45, reps: 6 }, { kg: 35, reps: 6 }] }];

test("un drop set cuenta 1 serie para el volumen y su caída no entra en el 1RM", () => {
  const vol = (series) => seriesPorGrupo({ registros: [reg("press-banca-barra", "2026-11-03", series)], ejercicios: lib, musculos, desde: "2026-11-01", hasta: "2026-11-30" });
  assert.equal(vol(drop).get("pecho").directas, 3);
  assert.equal(vol(conCal).get("pecho").directas, 3);
  // caída con más reps que la principal: si contara, el 1RM subiría
  const caidaFuerte = [{ kg: 60, reps: 5, tipo: "drop", caidas: [{ kg: 59, reps: 12 }] }];
  const r = e1rmRegistro(reg("press-banca-barra", HOY, caidaFuerte), BANCA, undefined);
  assert.equal(r.reps, 5);
  assert.equal(r.e1rm, 60 * (1 + 5 / 30));
  assert.equal(seriesValidas(drop, "peso").length, 3);
  assert.equal(textoConTipos(drop, "peso"), "60 kg × 8/8 · D 60 kg × 8 → 45 × 6 → 35 × 6");
});

test("un calentamiento más pesado no cambia el e1RM, el Peso máximo, Progreso ni los dudosos", () => {
  const a = e1rmRegistro(reg("press-banca-barra", HOY, conCal), BANCA, undefined);
  const b = e1rmRegistro(reg("press-banca-barra", HOY, normales), BANCA, undefined);
  assert.deepEqual(a, b);
  const fz = (series) => fuerzaPorGrupo({ ejercicios: lib, musculos, fuerza, sinFallo, registros: [reg("press-banca-barra", "2026-11-28", series)], hoy: HOY }).get("pecho");
  assert.equal(fz(conCal).maximo.kg, fz(normales).maximo.kg);
  assert.equal(fz(conCal).kgEstimado, fz(normales).kgEstimado);
  const pp = (series) => progresoPorEjercicio({ ejercicios: lib, musculos, fuerza, sinFallo, hoy: HOY, modo: "maximo",
    registros: [reg("press-banca-barra", "2026-11-10", normales), reg("press-banca-barra", "2026-11-28", series)] });
  assert.deepEqual(pp(conCal), pp(normales));
  // calentamiento con un peso absurdo: no hace dudoso al registro
  const regs = [
    { ...reg("press-banca-barra", "2026-11-10", normales), id: "a", uid: "u" },
    { ...reg("press-banca-barra", "2026-11-28", [{ kg: 500, reps: 5, tipo: "calentamiento" }, ...normales]), id: "b", uid: "u" }
  ];
  assert.equal(registrosDudosos({ registros: regs, ejercicios: lib, fuerza }).has("b"), false);
  assert.equal(maximoAnotado(regs, "press-banca-barra", null), 60);
});

test("constancia, músculos listos y progreso: una sesión solo de calentamiento no cuenta", () => {
  const soloCal = reg("press-banca-barra", "2026-11-30", [{ kg: 40, reps: 10, tipo: "calentamiento" }]);
  const s = cargasPorSesion({ registros: [soloCal], ejercicios: lib, musculos, hoy: HOY });
  assert.equal(s.size, 0);
  const s2 = cargasPorSesion({ registros: [reg("press-banca-barra", "2026-11-30", conCal)], ejercicios: lib, musculos, hoy: HOY });
  assert.equal(s2.get("2026-11-30").grupos.get("pecho").directas, 3);
  const c = constanciaDe({ registros: [soloCal], ejercicios: lib, previstos: 3, hoy: HOY });
  assert.equal(c.semanas[c.semanas.length - 1].dias, 0);
  assert.equal(constanciaDe({ registros: [reg("press-banca-barra", "2026-11-30", conCal)], ejercicios: lib, previstos: 3, hoy: HOY }).semanas.at(-1).dias, 1);
  const rutina = { dias: [] };
  const p = progresoDe({ registros: [soloCal], ejercicios: lib, rutina, hoy: HOY });
  assert.equal(p.semana.series, 0);
  assert.equal(progresoDe({ registros: [reg("press-banca-barra", "2026-11-30", conCal)], ejercicios: lib, rutina, hoy: HOY }).semana.series, 3);
});

test("\"mejoró\" no cambia por un calentamiento", () => {
  const antes = reg("press-banca-barra", "2026-11-24", normales);
  const hoyCal = reg("press-banca-barra", HOY, [{ kg: 100, reps: 3, tipo: "calentamiento" }, ...normales]);
  const ses = sesionesPorEjercicio([antes, hoyCal], lib).get("press-banca-barra");
  assert.deepEqual(ses[1].series, ses[0].series);
  const r = resumenSesion({ registros: [antes, hoyCal], ejercicios: lib, fecha: HOY });
  assert.equal(r.mejoras, 0);
  assert.equal(r.nSeries, 3);
});

test("Historial y resumen muestran los tipos", () => {
  const series = [{ kg: 40, reps: 10, tipo: "calentamiento" }, { kg: 60, reps: 8 }, { kg: 60, reps: 8, tipo: "fallo" },
    { kg: 60, reps: 8, tipo: "drop", caidas: [{ kg: 45, reps: 6 }] }];
  assert.equal(textoConTipos(series, "peso"), "C 40 kg × 10 · 60 kg × 8 · F 60 kg × 8 · D 60 kg × 8 → 45 × 6");
  const r = { ...reg("press-banca-barra", HOY, series), id: "x", diaId: "d1", bloqueId: "b1" };
  const h = historialDe({ registros: [r], ejercicios: lib, actual: null, rutinaDe: () => null });
  assert.equal(h[0].ejercicios[0].texto, "C 40 kg × 10 · 60 kg × 8 · F 60 kg × 8 · D 60 kg × 8 → 45 × 6");
  assert.equal(h[0].nSeries, 3);
  const res = resumenSesion({ registros: [r], ejercicios: lib, fecha: HOY });
  assert.equal(res.ejercicios[0].texto, "C 40 kg × 10 · 60 kg × 8 · F 60 kg × 8 · D 60 kg × 8 → 45 × 6");
});

test("registros viejos sin tipo se leen igual que antes", () => {
  const viejo = [{ kg: 60, reps: 8 }, { kg: 62.5, reps: 6 }, { kg: null, reps: null }];
  assert.equal(textoConTipos(viejo, "peso"), textoSeries(viejo, "peso"));
  assert.equal(textoSeries(viejo, "peso"), "60×8, 62,5×6 kg");
  assert.deepEqual(limpiarSeries(viejo, "peso"), [{ kg: 60, reps: 8 }, { kg: 62.5, reps: 6 }]);
  assert.deepEqual(seriesValidas(viejo, "peso"), [{ kg: 60, reps: 8 }, { kg: 62.5, reps: 6 }]);
  assert.deepEqual(filasRegistro(viejo, 3).map((f) => f.k), [0, 1, 2]);
  const r = reg("press-banca-barra", HOY, viejo, { pesoBaseKg: 20 });
  assert.deepEqual(cargaTotal(r, undefined, BANCA).series, [{ kg: 80, reps: 8 }, { kg: 82.5, reps: 6 }, { kg: null, reps: null }]);
  assert.equal(textoSeries([{ reps: 12 }, { reps: 10 }], "peso_corporal"), "12/10 reps");
});

test("resumen de la tarjeta cerrada: \"✓ 3 series · 60 kg × 8, 8, 7\"", () => {
  assert.equal(resumenTarjeta(normales, "peso"), "✓ 3 series · 60 kg × 8, 8, 7");
  // con tipos: el conteo es el mismo (el calentamiento no cuenta) y se ven las letras
  assert.equal(resumenTarjeta(conCal, "peso"), "✓ 3 series · C 100 kg × 5 · 60 kg × 8/8/7");
  assert.equal(resumenTarjeta([{ kg: 60, reps: 8 }, { kg: 60, reps: 8, tipo: "drop", caidas: [{ kg: 45, reps: 6 }] }], "peso"),
    "✓ 2 series · 60 kg × 8 · D 60 kg × 8 → 45 × 6");
  assert.equal(resumenTarjeta([{ kg: 60, reps: 8 }, { kg: 62.5, reps: 6 }], "peso"), "✓ 2 series · 60 × 8, 62,5 × 6 kg");
  assert.equal(resumenTarjeta([{ reps: 12 }], "peso_corporal"), "✓ 1 serie · 12 reps");
  assert.equal(resumenTarjeta([{ seg: 40 }, { seg: 35 }], "tiempo"), "✓ 2 series · 40, 35 s");
  assert.equal(resumenTarjeta([], "peso"), "");
});
