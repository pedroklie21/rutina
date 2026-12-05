// Cuándo ofrecer "Instala Gymbrosio" (H12). Lógica pura, sin DOM ni plataforma:
// recibe el estado de instalación de plataforma.js y lo guardado en el
// teléfono (localStorage "gymbrosio-instalar", vía almacen) y decide.
//
// Regla: la tarjeta sale cuando la persona terminó una sesión (abrió
// "Terminar sesión") o abre la app por segunda vez (un día distinto: recargar
// no cuenta), solo si se puede instalar (aviso del navegador o iPhone). Sigue
// hasta que toca "Instalar" o "Ahora no"; "Ahora no" la oculta 30 días en ese
// teléfono. Nunca sale con la app instalada, en la app nativa ni en
// navegadores internos.

export const CLAVE_INSTALAR = "gymbrosio-instalar";
export const DIAS_OCULTA = 30;

const vacio = () => ({ dias: 0, ultimoDia: null, sesionTerminada: false, ocultaHasta: null });

/** Lo guardado, con valores por defecto si falta o está dañado. */
export function normalizar(g) {
  const v = vacio();
  if (!g || typeof g !== "object") return v;
  return {
    dias: Number.isFinite(g.dias) && g.dias > 0 ? Math.floor(g.dias) : 0,
    ultimoDia: typeof g.ultimoDia === "string" ? g.ultimoDia : null,
    sesionTerminada: g.sesionTerminada === true,
    ocultaHasta: typeof g.ocultaHasta === "string" ? g.ocultaHasta : null
  };
}

/** "2026-12-05" + n días → "2027-01-04". */
export function sumarDias(fecha, n) {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Cuenta una visita por día distinto. */
export function registrarVisita(g, hoy) {
  const e = normalizar(g);
  if (e.ultimoDia === hoy) return e;
  return { ...e, dias: e.dias + 1, ultimoDia: hoy };
}

/** La persona terminó una sesión con la app sin instalar. */
export function marcarSesionTerminada(g) {
  return { ...normalizar(g), sesionTerminada: true };
}

/** "Ahora no": oculta la tarjeta 30 días. */
export function ocultar(g, hoy, dias = DIAS_OCULTA) {
  return { ...normalizar(g), ocultaHasta: sumarDias(hoy, dias) };
}

/**
 * ¿Se muestra la tarjeta arriba de la vista de día?
 * @param {object} op
 * @param {string} op.estado  estadoInstalacion() de plataforma.js
 * @param {object} op.guardado  lo guardado en "gymbrosio-instalar"
 * @param {string} op.hoy  "AAAA-MM-DD"
 */
export function mostrarTarjeta({ estado, guardado, hoy }) {
  if (estado !== "lista" && estado !== "ios") return false;
  const e = normalizar(guardado);
  if (e.ocultaHasta && hoy < e.ocultaHasta) return false;
  return e.sesionTerminada || e.dias >= 2;
}
