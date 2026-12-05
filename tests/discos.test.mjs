// Pruebas de v2/js/discos.js (H13, F-41): calculadora de discos por lado.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  porLado, textoLado, textoLadoCorto, discosValidos, leerDisco, discoValido, usaDiscos, DISCOS_DEFECTO
} from "../v2/js/discos.js";

const lado = (kg, d) => textoLado(porLado(kg, d));

test("60 kg de discos con los de por defecto → por lado 20 + 10", () => {
  const r = porLado(60);
  assert.equal(r.lado, 30);
  assert.deepEqual(r.discos, [20, 10]);
  assert.equal(r.faltan, 0);
  assert.equal(textoLado(r), "20 + 10");
});

test("47,5 kg → 20 + 2,5 + 1,25", () => {
  assert.equal(lado(47.5), "20 + 2,5 + 1,25");
});

test("sin discos de 1,25: lo más cercano por debajo y cuánto falta", () => {
  const sin = DISCOS_DEFECTO.filter((d) => d !== 1.25);
  const r = porLado(47.5, sin);
  assert.deepEqual(r.discos, [20, 2.5]);
  assert.equal(r.faltan, 1.25);
  assert.equal(textoLado(r), "20 + 2,5 (faltan 1,25 kg por lado)");
  assert.equal(textoLadoCorto(r), "20 + 2,5; faltan 1,25 kg");
});

test("menos discos; si empatan, la que usa discos de 20", () => {
  assert.equal(lado(100), "25 + 25");      // 50 por lado: 2 discos, no 20 + 20 + 10
  assert.equal(lado(80), "20 + 20");       // 40: empate con 25 + 15 → 20 + 20
  assert.equal(lado(90), "25 + 20");       // 45
  assert.equal(lado(140), "25 + 25 + 20"); // 70
  assert.equal(lado(30), "15");
  assert.equal(lado(2.5), "1,25");
  // sin discos de 20: la que empieza por los más grandes
  assert.equal(lado(60, [25, 15, 10, 5]), "25 + 5");
});

test("casos borde: 0, vacío, negativo, impar y sin discos disponibles", () => {
  assert.equal(lado(0), "sin discos");
  assert.equal(porLado(null), null);
  assert.equal(porLado(-5), null);
  assert.equal(porLado(Number.NaN), null);
  assert.equal(lado(61), "20 + 10 (faltan 0,5 kg por lado)");
  assert.equal(lado(1), "sin discos (faltan 0,5 kg por lado)");
  assert.equal(lado(40, []), "sin discos (faltan 20 kg por lado)");
  assert.equal(porLado(10000), null); // demasiado: no se muestra
});

test("discos disponibles: sin lista → los de por defecto; lista guardada limpia", () => {
  assert.deepEqual(discosValidos(undefined), DISCOS_DEFECTO);
  assert.deepEqual(discosValidos(null), DISCOS_DEFECTO);
  assert.deepEqual(discosValidos([]), []);
  assert.deepEqual(discosValidos([5, 20, "x", 20, 0.1, 60, 0.5, 1.3, 2.5]), [20, 5, 2.5, 0.5]);
  assert.equal(discoValido(0.25), true);
  assert.equal(discoValido(50), true);
  assert.equal(discoValido(50.25), false);
  assert.equal(leerDisco("0,5"), 0.5);
  assert.equal(leerDisco("7,5"), 7.5);
  assert.equal(leerDisco("0,1"), null);
  assert.equal(leerDisco("abc"), null);
  assert.equal(leerDisco(""), null);
});

test("usaDiscos: barra, barra Z, Smith y máquinas de discos (tipoCarga y cargaFija)", () => {
  assert.equal(usaDiscos({ equipo: "barra", tipoRegistro: "peso" }), true);
  assert.equal(usaDiscos({ equipo: "barra_z", tipoRegistro: "peso" }), true);
  assert.equal(usaDiscos({ equipo: "smith", tipoRegistro: "peso" }), true);
  assert.equal(usaDiscos({ equipo: "smith", tipoRegistro: "peso_corporal" }), false);
  assert.equal(usaDiscos({ equipo: "mancuernas", tipoRegistro: "peso" }), false);
  assert.equal(usaDiscos({ equipo: "polea", tipoRegistro: "peso" }), false);
  // máquina de discos por defecto; si la persona la marcó de placas, no
  const remoT = { id: "remo-t", equipo: "maquina_discos", tipoRegistro: "peso" };
  assert.equal(usaDiscos(remoT), true);
  assert.equal(usaDiscos(remoT, { carga: "placas" }), false);
  // máquina de placas que la persona marcó como de discos
  const apert = { id: "aperturas-maquina", equipo: "maquina_selector", tipoRegistro: "peso" };
  assert.equal(usaDiscos(apert), false);
  assert.equal(usaDiscos(apert, { carga: "discos" }), true);
  // cargaFija: siempre la de la librería, aunque haya marcado otra cosa
  assert.equal(usaDiscos({ ...apert, cargaFija: true }, { carga: "discos" }), false);
  assert.equal(usaDiscos({ ...remoT, cargaFija: true }, { carga: "placas" }), true);
});
