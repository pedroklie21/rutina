// Pruebas de v2/js/recuperacion.js (H11, F-45): músculos listos.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cargasPorSesion, musculosListos, horasNecesarias, factorCarga, estadoDe, horaPorDefecto, recuperacionDe } from "../v2/js/recuperacion.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const dm = leer("../v2/data/musculos.json");
const musculos = new Map(dm.musculos.map((m) => [m.id, m]));
const grupos = dm.grupos;
const reg = (ejercicioId, fecha, n, extra = {}) => ({ ejercicioId, fecha, series: Array.from({ length: n }, () => ({ kg: 40, reps: 8 })), ...extra });
const HOY = "2026-12-01";
const ms = (fecha, h) => { const [a, m, d] = fecha.split("-").map(Number); return new Date(a, m - 1, d, h).getTime(); };

test("factor según la carga y horas por defecto", () => {
  assert.equal(factorCarga(2.5), 0.5);
  assert.equal(factorCarga(3), 1);
  assert.equal(factorCarga(8), 1);
  assert.equal(factorCarga(8.5), 1.25);
  assert.equal(horasNecesarias(72, 2), 36);
  assert.equal(horasNecesarias(72, 6), 72);
  assert.equal(horasNecesarias(72, 10), 90);
  assert.equal(recuperacionDe({}), 48);
  assert.equal(recuperacionDe({ recuperacionHoras: 500 }), 48);
  assert.equal(estadoDe(90), "listo");
  assert.equal(estadoDe(89.9), "casi");
  assert.equal(estadoDe(60), "casi");
  assert.equal(estadoDe(59), "recuperando");
});

test("secundario cuenta × 0,5", () => {
  // Press de banca: principal pecho, secundario tríceps (y hombro frontal)
  const s = cargasPorSesion({ registros: [reg("press-banca-barra", "2026-11-30", 4)], ejercicios: lib, musculos, hoy: HOY });
  const g = s.get("2026-11-30").grupos;
  assert.deepEqual(g.get("pecho"), { directas: 4, indirectas: 0, carga: 4 });
  assert.deepEqual(g.get("triceps"), { directas: 0, indirectas: 4, carga: 2 });
});

test("hora por defecto: 18:00 de esa fecha; si no, la del último registro del día", () => {
  const sin = cargasPorSesion({ registros: [reg("press-banca-barra", "2026-11-30", 4)], ejercicios: lib, musculos, hoy: HOY });
  assert.equal(sin.get("2026-11-30").ms, horaPorDefecto("2026-11-30"));
  assert.equal(new Date(sin.get("2026-11-30").ms).getHours(), 18);
  const con = cargasPorSesion({
    registros: [reg("press-banca-barra", "2026-11-30", 4, { _ms: ms("2026-11-30", 9) }), reg("remo-barra", "2026-11-30", 3, { _ms: ms("2026-11-30", 10) }),
      // editado otro día: esa hora no sirve
      reg("curl-barra", "2026-11-29", 3, { _ms: ms("2026-12-01", 8) })],
    ejercicios: lib, musculos, hoy: HOY
  });
  assert.equal(con.get("2026-11-30").ms, ms("2026-11-30", 10));
  assert.equal(con.get("2026-11-29").ms, horaPorDefecto("2026-11-29"));
});

test("estado con dos sesiones: manda la peor; sin carga en 7 días, listo", () => {
  const registros = [
    reg("press-banca-barra", "2026-11-27", 10, { _ms: ms("2026-11-27", 18) }), // pecho carga 10 → 90 h; hace 88 h
    reg("press-banca-barra", "2026-11-30", 2, { _ms: ms("2026-11-30", 18) }),  // pecho carga 2 → 36 h; hace 16 h (peor)
    reg("press-banca-barra", "2026-11-20", 6)                                  // fuera de los 7 días
  ];
  const l = musculosListos({ registros, ejercicios: lib, musculos, grupos, hoy: HOY, ahoraMs: ms(HOY, 10) });
  const pecho = l.find((g) => g.id === "pecho");
  assert.equal(pecho.sesion.fecha, "2026-11-30");
  assert.ok(Math.abs(pecho.pct - (16 / 36) * 100) < 1e-6);
  assert.equal(pecho.estado, "recuperando");
  assert.equal(pecho.semana, 2); // series de esta semana (lunes 30 nov a hoy)
  // H11.1: "Esta semana" cuenta las indirectas a 0,5, igual que la vista Volumen
  const tri = l.find((g) => g.id === "triceps");
  assert.equal(tri.semana, 1);
  assert.deepEqual(tri.semanaDetalle, { total: 1, directas: 0, indirectas: 2 });
  const esp = l.find((g) => g.id === "espalda");
  assert.equal(esp.estado, "listo");
  assert.equal(esp.sesion, null);
  // el orden es el de config/musculos
  assert.deepEqual(l.map((g) => g.id), grupos.map((g) => g.id));
});
