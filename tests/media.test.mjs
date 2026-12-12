// Pruebas de v2/js/media.js (H17, C-14): rutas de media, video según el ancho
// y SVG en línea. Se corren con Node, sin npm:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { rutaMediaValida, problemasMedia, videoSegunAncho, esSVG, prepararSVG } from "../v2/js/media.js";

const raiz = new URL("../v2/", import.meta.url);
const json = JSON.parse(readFileSync(new URL("data/ejercicios.json", raiz), "utf8"));

test("rutas de media: relativas y dentro de media/", () => {
  assert.ok(rutaMediaValida("media/ejercicios/press-banca-barra/animacion-2d.svg"));
  for (const r of [null, "", "media/", "/media/a.svg", "/rutina/v2/media/a.svg", "https://x.com/media/a.svg",
    "media/../index.html", "media/./a.svg", "media//a.svg", "media\\a.svg", "ejercicios/a.svg", "media/a b.svg", "media/a.svg?x=1"]) {
    assert.equal(rutaMediaValida(r), false, String(r));
  }
});

test("problemasMedia: vacío, válido y no válido", () => {
  assert.deepEqual(problemasMedia({ id: "x" }), []);
  assert.deepEqual(problemasMedia({ id: "x", media: { miniatura: null, imagenes: [], video: null } }), []);
  assert.deepEqual(problemasMedia({ id: "x", media: { miniatura: "media/a.svg", video: "media/a-720.webm", poster: "media/p.webp", imagenes: ["media/1.webp"] } }), []);
  const p = problemasMedia({ id: "x", media: { miniatura: "/rutina/v2/media/a.svg", video: "https://x/a.webm", poster: "media/p.webp", imagenes: ["../a.png"] } });
  assert.equal(p.length, 3);
  assert.match(p[0], /^Ejercicio x: media\.miniatura debe ser una ruta relativa que empiece con media\//);
  assert.ok(p.some((t) => t.includes("media.imagenes[0]")));
  assert.equal(problemasMedia({ id: "x", media: { imagenes: "media/a.png" } }).length, 1);
  assert.equal(problemasMedia({ id: "x", media: [] }).length, 1);
});

test("videoSegunAncho: 480 por debajo de 420 px", () => {
  const v = "media/ejercicios/press-banca-barra/animacion-3d-720.webm";
  assert.equal(videoSegunAncho(v, 400), "media/ejercicios/press-banca-barra/animacion-3d-480.webm");
  assert.equal(videoSegunAncho(v, 419), "media/ejercicios/press-banca-barra/animacion-3d-480.webm");
  assert.equal(videoSegunAncho(v, 420), v);
  assert.equal(videoSegunAncho(v, 1280), v);
  assert.equal(videoSegunAncho("media/otro.webm", 300), "media/otro.webm"); // sin la forma -720: el mismo
  assert.equal(videoSegunAncho(null, 300), null);
});

test("esSVG", () => {
  assert.ok(esSVG("media/a.svg"));
  assert.ok(esSVG("media/a.SVG"));
  assert.equal(esSVG("media/a.webp"), false);
  assert.equal(esSVG(null), false);
});

test("prepararSVG: decorativo, sin title/desc/script ni on…", () => {
  const s = prepararSVG(`<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" role="img" aria-labelledby="t d" width="10"><title id="t">T</title><desc id="d">D</desc><script>alert(1)</script><defs><linearGradient id="g"/></defs><rect onclick="x()" fill="url(#g)"/></svg>`);
  assert.ok(s.startsWith('<svg aria-hidden="true" focusable="false"'));
  for (const no of ["<title", "<desc", "<script", "onclick", "role=", "aria-labelledby", "<?xml", 'width="10"']) assert.ok(!s.includes(no), no);
  assert.ok(s.includes('id="g"') && s.includes("url(#g)")); // los id internos se quedan
  assert.ok(s.includes('viewBox="0 0 10 10"'));
  assert.equal(prepararSVG("no es un svg"), "");
});

test("la animación del press de banca se prepara bien y conserva sus colores del tema", () => {
  const t = readFileSync(new URL("media/ejercicios/press-banca-barra/animacion-2d.svg", raiz), "utf8");
  const s = prepararSVG(t);
  assert.ok(s.startsWith("<svg"));
  assert.ok(!s.includes("<title") && !s.includes('aria-labelledby'));
  for (const v of ["var(--body", "var(--muted", "var(--accent", "prefers-reduced-motion"]) assert.ok(s.includes(v), v);
});

test("ejercicios.json: media válida y los ejercicios con animación con sus archivos", () => {
  const problemas = json.ejercicios.flatMap(problemasMedia);
  assert.deepEqual(problemas, []);
  // C-14 lote 1 (alfa.26), lote 2 (alfa.27), lote 3 (alfa.28), lote 4 (alfa.29), lote 5 (alfa.30), lote 6 (alfa.31), lote 7 (alfa.32) y lote 8 (alfa.33): los 25 ejercicios con animación 2D y 3D.
  const conMedia = ["press-banca-barra", "remo-inclinado-maquina-discos", "press-hombros-maquina-discos", "jalon-supino",
    "sentadilla-hack", "peso-muerto-rumano-smith", "prensa-piernas",
    "press-inclinado-maquina-discos", "press-banca-smith", "cruces-polea-baja",
    "press-frances-barra-z", "elevaciones-laterales-maquina", "fondos-maquina",
    "remo-alto-maquina", "remo-mancuernas-inclinado", "remo-polea-baja",
    "pajaros-polea", "curl-polea-alta", "curl-martillo-cruzado",
    "elevacion-lateral-inclinada", "press-supino-maquina-discos", "curl-muneca-mancuernas",
    "sentadilla-bulgara-smith", "puente-gluteo-barra", "extension-cuadriceps-una-pierna"];
  for (const id of conMedia) {
    const e = json.ejercicios.find((x) => x.id === id);
    assert.ok(e, id);
    assert.deepEqual(e.media, {
      miniatura: `media/ejercicios/${id}/animacion-2d.svg`,
      imagenes: [],
      video: `media/ejercicios/${id}/animacion-3d-720.webm`,
      poster: `media/ejercicios/${id}/poster-3d.webp`
    });
    for (const r of [e.media.miniatura, e.media.video, e.media.poster, videoSegunAncho(e.media.video, 400)]) {
      assert.ok(existsSync(new URL(r, raiz)), r);
    }
    const svg = prepararSVG(readFileSync(new URL(e.media.miniatura, raiz), "utf8"));
    for (const v of ["var(--body", "var(--muted", "var(--accent", "prefers-reduced-motion"]) assert.ok(svg.includes(v), `${id}: ${v}`);
  }
  // Los demás siguen sin media.
  const otros = json.ejercicios.filter((e) => !conMedia.includes(e.id) && (e.media?.miniatura || e.media?.video));
  assert.deepEqual(otros.map((e) => e.id), []);
});
