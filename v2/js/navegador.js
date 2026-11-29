// Detección de navegadores internos. Va en su propio archivo, sin Firebase,
// para que el aviso salga aunque Firebase no cargue.

/**
 * Detecta navegadores internos de apps (WhatsApp, Instagram, Facebook, etc.).
 * Google bloquea el login en ellos, así que hay que abrir la app en Chrome o Safari.
 * Devuelve { app, so } o null si es un navegador normal.
 */
export function detectarNavegadorInterno(ua = navigator.userAgent || "") {
  const apps = [
    [/WhatsApp/i, "WhatsApp"],
    [/Instagram/i, "Instagram"],
    [/FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger/i, "Facebook"],
    [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"],
    [/Line\//i, "LINE"],
    [/Snapchat/i, "Snapchat"],
    [/Twitter|X-Client/i, "X"],
  ];
  const so = /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "otro";
  for (const [re, nombre] of apps) if (re.test(ua)) return { app: nombre, so };
  // WebView genérico de Android (alguna app que abre links por dentro).
  if (so === "android" && /; wv\)/.test(ua)) return { app: "una app", so };
  return null;
}
