// Genera las imágenes del ícono de la app (v2/icons/) a partir de los SVG de
// docs/iconos/. SOLO PARA DESARROLLO: no se usa en la app ni en producción.
//
// Uso (desde cualquier carpeta):   node tools/iconos.mjs
// Necesita Node y Playwright con Chromium (ver docs/iconos/README.md).
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url); // también encuentra un Playwright global (NODE_PATH)
const { chromium } = require("playwright");

const raiz = (p) => fileURLToPath(new URL("../" + p, import.meta.url));
const NORMAL = raiz("docs/iconos/gymbrosio-h.svg");
const MASKABLE = raiz("docs/iconos/gymbrosio-h-maskable.svg");
const SALIDA = raiz("v2/icons/");
const FONDO = "#101317"; // mismo color que background_color del manifest

// [archivo, svg, tamaño en px, fondo (null = transparente)]
const IMAGENES = [
  ["icon-192.png", NORMAL, 192, null],
  ["icon-512.png", NORMAL, 512, null],
  ["maskable-192.png", MASKABLE, 192, null],
  ["maskable-512.png", MASKABLE, 512, null],
  ["apple-touch-icon.png", NORMAL, 180, FONDO], // cuadrado completo: iOS redondea solo
  ["favicon-32.png", NORMAL, 32, null]
];

mkdirSync(SALIDA, { recursive: true });
const navegador = await chromium.launch();
try {
  for (const [archivo, svg, px, fondo] of IMAGENES) {
    const pagina = await navegador.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
    const datos = "data:image/svg+xml;base64," + readFileSync(svg).toString("base64");
    await pagina.setContent(`<!doctype html><html><body style="margin:0;background:${fondo || "transparent"}">
      <img src="${datos}" width="${px}" height="${px}" style="display:block"></body></html>`);
    await pagina.waitForFunction(() => document.images[0].complete);
    writeFileSync(SALIDA + archivo, await pagina.screenshot({ omitBackground: !fondo }));
    await pagina.close();
    console.log(`v2/icons/${archivo} (${px} × ${px})`);
  }
} finally {
  await navegador.close();
}
copyFileSync(NORMAL, SALIDA + "favicon.svg");
console.log("v2/icons/favicon.svg (copia de gymbrosio-h.svg)");
