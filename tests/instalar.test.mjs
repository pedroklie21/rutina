// Pruebas de v2/js/instalar.js (H12): cuándo se ofrece instalar la app.
// Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { registrarVisita, marcarSesionTerminada, ocultar, mostrarTarjeta, sumarDias, normalizar } from "../v2/js/instalar.js";

const HOY = "2026-12-05";

test("la primera visita no muestra la tarjeta; la segunda (otro día) sí", () => {
  let g = registrarVisita(null, HOY);
  assert.equal(g.dias, 1);
  assert.equal(mostrarTarjeta({ estado: "lista", guardado: g, hoy: HOY }), false);
  g = registrarVisita(g, HOY); // recargar el mismo día no cuenta
  assert.equal(g.dias, 1);
  g = registrarVisita(g, "2026-12-06");
  assert.equal(g.dias, 2);
  assert.equal(mostrarTarjeta({ estado: "lista", guardado: g, hoy: "2026-12-06" }), true);
});

test("terminar la primera sesión muestra la tarjeta el mismo día", () => {
  const g = marcarSesionTerminada(registrarVisita(null, HOY));
  assert.equal(mostrarTarjeta({ estado: "ios", guardado: g, hoy: HOY }), true);
});

test("'Ahora no' la oculta 30 días y después vuelve", () => {
  const g = ocultar(marcarSesionTerminada({}), HOY);
  assert.equal(g.ocultaHasta, "2027-01-04");
  assert.equal(mostrarTarjeta({ estado: "lista", guardado: g, hoy: "2027-01-03" }), false);
  assert.equal(mostrarTarjeta({ estado: "lista", guardado: g, hoy: "2027-01-04" }), true);
});

test("nunca con la app instalada, nativa, en navegador interno o sin aviso", () => {
  const g = marcarSesionTerminada({ dias: 5 });
  for (const estado of ["instalada", "nativa", "interno", "sin-aviso"]) {
    assert.equal(mostrarTarjeta({ estado, guardado: g, hoy: HOY }), false, estado);
  }
});

test("datos dañados en el teléfono no rompen nada", () => {
  assert.deepEqual(normalizar("x"), { dias: 0, ultimoDia: null, sesionTerminada: false, ocultaHasta: null });
  assert.equal(normalizar({ dias: -3 }).dias, 0);
  assert.equal(sumarDias("2026-02-27", 2), "2026-03-01");
});
