// Pruebas de las funciones puras de v2/js/fuerza.js (H10).
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  fasesSinFallo, e1rmRegistro, kgEquivalentes, calibrar, sugerenciaParecida, equivalenteVisible, esAncla
} from "../v2/js/fuerza.js";
import { porUnidad, unidadKg } from "../v2/js/util.js";

const leer = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const fuerza = leer("../v2/data/fuerza.json");
const programa = leer("../v2/data/programa.json");
const lib = new Map(leer("../v2/data/ejercicios.json").ejercicios.map((e) => [e.id, e]));
const sinFallo = fasesSinFallo(programa);
const reg = (ejercicioId, fecha, series, extra = {}) => ({ ejercicioId, fecha, series, ...extra });

test("fases sin fallo: adaptación y descarga (no progresión)", () => {
  assert.deepEqual([...sinFallo].sort(), ["adaptacion", "descarga"]);
});

test("e1RM: carga total y solo series de 1 a 12 reps", () => {
  const banca = lib.get("press-banca-barra");
  const r = reg("press-banca-barra", "2026-11-20", [{ kg: 50, reps: 8 }, { kg: 40, reps: 15 }], { pesoBaseKg: 20 });
  const x = e1rmRegistro(r, banca, undefined);
  assert.ok(Math.abs(x.e1rm - 70 * (1 + 8 / 30)) < 1e-9);
  assert.equal(x.kg, 50); // la serie se muestra como se anotó (discos)
  assert.equal(e1rmRegistro(reg("press-banca-barra", "2026-11-20", [{ kg: 40, reps: 15 }]), banca), null);
  assert.ok(Math.abs(kgEquivalentes(r, banca, undefined, fuerza) - 70 * (1 + 8 / 30)) < 1e-9);
});

test("banca con barra 50 kg + barra 20 × 8 → banca con mancuernas 8–10: 24 kg c/u", () => {
  const registros = [reg("press-banca-barra", "2026-11-28", [{ kg: 50, reps: 8 }, { kg: 50, reps: 8 }], { pesoBaseKg: 20 })];
  const s = sugerenciaParecida({
    e: lib.get("press-banca-mancuernas"), repsMin: 8, registros, fecha: "2026-12-07", ejercicios: lib,
    equipoDe: (id) => (id === "press-banca-barra" ? { pesoBaseKg: 20, aplicarAAnteriores: null } : undefined), fuerza, sinFallo
  });
  assert.equal(s.texto, "Según tu press de banca con barra (50 kg × 8): prueba 24 kg c/u y ajusta.");
  assert.equal(s.aprox, false); // confianza media
});

test("prensa sin historial desde sentadilla trasera: margen 15 % y redondeo hacia abajo", () => {
  const registros = [reg("sentadilla-trasera-barra", "2026-11-26", [{ kg: 60, reps: 8 }], { pesoBaseKg: 20 })];
  const op = { e: lib.get("prensa-piernas"), repsMin: 10, registros, fecha: "2026-12-07", ejercicios: lib, fuerza, sinFallo };
  // 80 × (1 + 8/30) × 2,0 ÷ (1 + 12/30) × 0,85 = 123,05 kg en total
  const total = 80 * (1 + 8 / 30) * 2 / (1 + 12 / 30) * 0.85;
  const conBase = sugerenciaParecida({ ...op, base: { usa: true, kg: 45, nombre: "la máquina" } });
  assert.equal(conBase.aprox, true); // confianza baja → "≈" y "¿Por qué?"
  assert.equal(conBase.texto, `Según tu sentadilla trasera con barra (60 kg × 8): prueba ≈ ${Math.floor((total - 45) / 5) * 5} kg en discos y ajusta.`);
  assert.match(conBase.porQue, /estimación con margen de seguridad/);
  const sinBase = sugerenciaParecida({ ...op, base: { usa: true, kg: null, nombre: "la máquina" } });
  assert.equal(sinBase.texto, `Según tu sentadilla trasera con barra (60 kg × 8): prueba ≈ ${Math.floor(total / 5) * 5} kg (con la máquina) y ajusta.`);
  const soloMaquina = sugerenciaParecida({ ...op, base: { usa: true, kg: 200, nombre: "la máquina" } });
  assert.match(soloMaquina.texto, /prueba solo la máquina y ajusta/);
});

test("descarga: un 10 % menos y texto con \"Descarga:\"", () => {
  const registros = [reg("press-banca-barra", "2026-11-28", [{ kg: 70, reps: 8 }])];
  const op = { e: lib.get("press-banca-mancuernas"), repsMin: 8, registros, fecha: "2026-12-07", ejercicios: lib, fuerza, sinFallo };
  const normal = sugerenciaParecida(op), desc = sugerenciaParecida({ ...op, descarga: true });
  assert.ok(Math.abs(desc.kg - normal.kg * 0.9) < 1e-9);
  assert.match(desc.texto, /^Descarga: según tu press de banca con barra/);
});

test("sin fuente, fuente vieja o resultado ≤ 0 → null (queda \"Primera vez\")", () => {
  const e = lib.get("press-banca-mancuernas");
  const base = { e, repsMin: 8, fecha: "2026-12-07", ejercicios: lib, fuerza, sinFallo };
  assert.equal(sugerenciaParecida({ ...base, registros: [] }), null);
  assert.equal(sugerenciaParecida({ ...base, registros: [reg("press-banca-barra", "2026-08-01", [{ kg: 70, reps: 8 }])] }), null);
  assert.equal(sugerenciaParecida({ ...base, registros: [reg("press-banca-barra", "2026-12-01", [{ kg: 2, reps: 8 }])] }), null);
  assert.equal(sugerenciaParecida({ ...base, e: lib.get("dominadas") || { id: "x", tipoRegistro: "peso_corporal" }, registros: [] }), null);
});

test("la fuente prefiere el ancla y, si no, los registros fuera de adaptación", () => {
  const e = lib.get("press-banca-mancuernas");
  const registros = [
    reg("press-pecho-maquina", "2026-12-05", [{ kg: 60, reps: 10 }]),
    reg("press-banca-barra", "2026-11-20", [{ kg: 60, reps: 8 }])
  ];
  const s = sugerenciaParecida({ e, repsMin: 8, registros, fecha: "2026-12-07", ejercicios: lib, fuerza, sinFallo });
  assert.equal(s.fuenteId, "press-banca-barra");
  const soloAdapt = sugerenciaParecida({ e, repsMin: 8, registros: [reg("press-banca-barra", "2026-12-01", [{ kg: 60, reps: 8 }], { fase: "adaptacion" })],
    fecha: "2026-12-07", ejercicios: lib, fuerza, sinFallo });
  assert.equal(soloAdapt.fuenteId, "press-banca-barra"); // como fuente sí sirve si no hay otra
});

test("calibración: 2 observaciones propias y 1 del grupo, con límites 0,6 y 1,5", () => {
  const x = "press-banca-mancuernas", hoy = "2026-12-01";
  // La segunda observación propia es con "un ejercicio de confianza alta de la
  // familia": en una copia de los datos, el press en Smith pasa a confianza alta.
  const fz = structuredClone(fuerza);
  fz.ejercicios["press-banca-smith"].confianza = "alta";
  const relSmith = fz.ejercicios["press-banca-smith"].relativa; // 0,9
  const par = (uid, fx, fy, kgX, kgY) => [
    reg(x, fx, [{ kg: kgX, reps: 8 }], { uid }),
    reg("press-banca-barra", fy, [{ kg: kgY, reps: 8 }], { uid })
  ];
  const propios = [
    ...par("yo", "2026-11-25", "2026-11-20", 45, 100),   // obs 1 (con el ancla): 90 / 100 = 0,90
    reg("press-banca-barra", "2026-09-28", [{ kg: 60, reps: 8 }]), // vieja: queda fuera
    reg("press-banca-smith", "2026-11-22", [{ kg: 72, reps: 8 }])  // obs 2: 90 / 72 × 0,9 = 1,125
  ];
  const grupo = [
    ...par("beto", "2026-11-28", "2026-11-27", 40, 100), // obs 3: 80 / 100 = 0,80 (pesa 0,5)
    ...par("yo", "2026-11-25", "2026-11-20", 45, 100)    // los propios que llegan con el grupo se ignoran
  ];
  const c = calibrar({ propios, grupo, uid: "yo", ejercicios: lib, fuerza: fz, hoy, sinFallo }).get(x);
  const esperado = (3 * 0.85 + 0.9 + (90 / 72) * relSmith + 0.5 * 0.8) / (3 + 1 + 1 + 0.5);
  assert.equal(c.n, 3);
  assert.equal(c.propias, 2);
  assert.equal(c.grupo, 1);
  assert.ok(Math.abs(c.relativa - esperado) < 1e-9, `${c.relativa} vs ${esperado}`);
  assert.notEqual(c.relativa, 0.85); // el valor se movió
  assert.equal(c.confianza, "alta"); // media + 3 observaciones → alta

  // Con el valor inicial y sin observaciones no hay calibración.
  assert.equal(calibrar({ propios: [], uid: "yo", ejercicios: lib, fuerza, hoy, sinFallo }).size, 0);

  // Límites: observaciones muy altas o muy bajas no pasan de 1,5 ni bajan de 0,6 × 0,85.
  const muchas = (kgX) => Array.from({ length: 8 }, (_, i) => par(`p${i}`, "2026-11-25", "2026-11-24", kgX, 100)).flat();
  const alta = calibrar({ propios: [], grupo: muchas(200), uid: "yo", ejercicios: lib, fuerza, hoy, sinFallo }).get(x);
  const baja = calibrar({ propios: [], grupo: muchas(5), uid: "yo", ejercicios: lib, fuerza, hoy, sinFallo }).get(x);
  assert.ok(Math.abs(alta.relativa - 0.85 * 1.5) < 1e-9);
  assert.ok(Math.abs(baja.relativa - 0.85 * 0.6) < 1e-9);
});

test("calibración: un registro de adaptación no cuenta; fuera de la ventana tampoco", () => {
  const x = "press-banca-mancuernas", hoy = "2026-12-20";
  const adapt = [
    reg(x, "2026-12-10", [{ kg: 45, reps: 8 }], { fase: "adaptacion" }),
    reg("press-banca-barra", "2026-12-08", [{ kg: 100, reps: 8 }])
  ];
  assert.equal(calibrar({ propios: adapt, uid: "yo", ejercicios: lib, fuerza, hoy, sinFallo }).has(x), false);
  const lejos = [
    reg(x, "2026-12-10", [{ kg: 45, reps: 8 }]),
    reg("press-banca-barra", "2026-11-01", [{ kg: 100, reps: 8 }]) // 39 días ≥ 28
  ];
  assert.equal(calibrar({ propios: lejos, uid: "yo", ejercicios: lib, fuerza, hoy, sinFallo }).has(x), false);
});

test("kg equivalentes visibles: no en el ancla; respaldo con datos de adaptación", () => {
  const e = lib.get("press-banca-mancuernas");
  assert.equal(esAncla(fuerza, "press-banca-barra"), true);
  assert.equal(equivalenteVisible({ e: lib.get("press-banca-barra"), registros: [reg("press-banca-barra", "2026-11-28", [{ kg: 60, reps: 8 }])], ejercicios: lib, fuerza, sinFallo }), null);
  const v = equivalenteVisible({ e, registros: [reg(e.id, "2026-12-08", [{ kg: 24, reps: 10 }], { fase: "adaptacion" })], ejercicios: lib, fuerza, sinFallo });
  assert.equal(v.conAdaptacion, true);
  assert.ok(Math.abs(v.kg - (24 * (1 + 10 / 30) * 2) / 0.85) < 1e-9);
  assert.equal(v.ancla.id, "press-banca-barra");
  assert.equal(v.confianza, "media");
});

test("una sola mancuerna → \"kg\"; dos mancuernas → \"kg c/u\"", () => {
  const goblet = lib.get("sentadilla-goblet");
  assert.equal(goblet.unaMancuerna, true);
  assert.equal(porUnidad(goblet), false);
  assert.equal(unidadKg(goblet), "kg");
  assert.equal(unidadKg(lib.get("press-banca-mancuernas")), "kg c/u");
  assert.equal(unidadKg(lib.get("press-banca-barra")), "kg");
});

test("fuerza.json pasa la revisión de la semilla", () => {
  const conf = ["alta", "media", "baja"];
  for (const [fam, f] of Object.entries(fuerza.familias)) {
    assert.equal(lib.get(f.ancla)?.tipoRegistro, "peso", `ancla de ${fam}`);
  }
  for (const [id, d] of Object.entries(fuerza.ejercicios)) {
    assert.equal(lib.get(id)?.tipoRegistro, "peso", id);
    assert.equal(fuerza.familias[d.familia]?.ancla, d.ancla, id);
    assert.ok([1, 2].includes(d.multiplicador), id);
    assert.ok(d.relativa >= 0.2 && d.relativa <= 3, id);
    assert.ok(conf.includes(d.confianza), id);
  }
});
