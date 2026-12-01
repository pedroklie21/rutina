"""Genera v2/data/fuerza.json: equivalencias entre ejercicios ("kg equivalentes").

Cada ejercicio con tipoRegistro "peso" pertenece a una FAMILIA (mismo tipo de movimiento
y músculo) que tiene un ejercicio ANCLA de peso libre. Para un registro:

    carga real       = carga total (discos + peso base, F-29) × multiplicador
    kg equivalentes  = carga real ÷ relativa        (kg del ancla de su familia)

- multiplicador = 2 cuando el peso anotado es por mancuerna ("kg c/u", salvo los de
  una sola mancuerna: "unaMancuerna" en la librería) o por lado
  (ejercicios a una mano o a una pierna); si no, 1.
- relativa: estimación INICIAL (aproximada) de cuánta carga real se mueve en ese ejercicio
  comparada con el ancla, con el mismo esfuerzo. 0,85 = el 85 % del ancla (mancuernas en
  press); 2,0 = el doble (prensa). La app la corrige con los datos reales del usuario y del
  grupo (calibración, H10).
- confianza: "alta" (mismo implemento que el ancla), "media" (hay estudios o el cambio es
  pequeño) o "baja" (máquinas y poleas: dependen de la marca y la relación de poleas).

Fuentes de los pocos factores con respaldo: Cotterman et al. 2005 (Smith vs. peso libre,
banca y sentadilla). El resto son estimaciones del chat del proyecto, marcadas "aproximado".

Uso (desde la raíz del repo):  python3 tools/fuerza.py .
"""
import json, sys

REPO = sys.argv[1] if len(sys.argv) > 1 else "."
DATA = REPO + "/v2/data/"

# (patron, musculoPrincipal) -> familia. Se unen familias muy parecidas.
FAMILIA = {
    ("empuje_horizontal", "pecho"): "press-horizontal",
    ("empuje_horizontal", "triceps"): "press-horizontal",
    ("empuje_vertical", "hombro_frontal"): "press-vertical",
    ("sentadilla", "cuadriceps"): "sentadilla",
    ("zancada", "cuadriceps"): "zancada",
    ("bisagra", "isquios"): "bisagra-isquios",
    ("bisagra", "gluteos"): "peso-muerto",
    ("empuje_cadera", "gluteos"): "empuje-cadera",
    ("tiron_horizontal", "dorsal"): "remo",
    ("tiron_horizontal", "espalda_media"): "remo",
    ("tiron_vertical", "dorsal"): "tiron-vertical",
    ("gemelo", "gemelos"): "gemelos",
    ("aislamiento", "biceps"): "curl",
    ("aislamiento", "triceps"): "extension-triceps",
    ("aislamiento", "hombro_lateral"): "elevacion-lateral",
    ("aislamiento", "hombro_posterior"): "hombro-posterior",
    ("aislamiento", "hombro_frontal"): "elevacion-frontal",
    ("aislamiento", "pecho"): "aperturas",
    ("aislamiento", "cuadriceps"): "extension-cuadriceps",
    ("aislamiento", "isquios"): "curl-femoral",
    ("aislamiento", "antebrazo"): "antebrazo",
    ("aislamiento", "trapecio"): "encogimientos",
    ("aislamiento", "dorsal"): "dorsal-aislado",
    ("aislamiento", "gluteos"): "gluteo-aislado",
    ("core", "abdomen"): "abdomen",
}

ANCLA = {
    "press-horizontal": "press-banca-barra",
    "press-vertical": "press-militar-barra-de-pie",
    "sentadilla": "sentadilla-trasera-barra",
    "zancada": "sentadilla-bulgara",
    "bisagra-isquios": "peso-muerto-rumano-barra",
    "peso-muerto": "peso-muerto-barra",
    "empuje-cadera": "hip-thrust-barra",
    "remo": "remo-barra",
    "tiron-vertical": "jalon-pecho",
    "gemelos": "gemelos-smith",
    "curl": "curl-barra",
    "extension-triceps": "extension-triceps-polea",
    "elevacion-lateral": "elevaciones-laterales-mancuernas",
    "hombro-posterior": "pajaros-mancuernas",
    "elevacion-frontal": "elevaciones-frontales-mancuernas",
    "aperturas": "aperturas-mancuernas",
    "extension-cuadriceps": "extension-cuadriceps",
    "curl-femoral": "curl-femoral-acostado",
    "antebrazo": "curl-muneca-mancuernas",
    "encogimientos": "encogimientos-barra",
    "dorsal-aislado": "jalon-brazos-rectos",
    "gluteo-aislado": "patada-gluteo-polea",
    "abdomen": "crunch-polea-alta",
}

# Relativa por equipo cuando el ancla es de otro implemento: (relativa, confianza).
POR_EQUIPO = {
    "barra": (1.0, "alta"), "barra_z": (1.0, "media"), "smith": (0.9, "media"),
    "mancuernas": (0.85, "media"), "kettlebell": (0.85, "media"),
    "maquina_discos": (1.0, "baja"), "maquina_selector": (1.0, "baja"), "polea": (1.0, "baja"),
}

# Ajustes por ejercicio: (relativa, confianza, nota).
AJUSTES = {
    "press-banca-smith": (0.9, "media", "Smith ≈ 0,95 × banca libre − 6,8 kg (Cotterman 2005)"),
    "press-inclinado-barra": (0.82, "media", "inclinado ≈ 80–85 % del plano (aproximado)"),
    "press-inclinado-smith": (0.75, "baja", "inclinado en Smith (aproximado)"),
    "press-inclinado-mancuernas": (0.72, "media", "inclinado con mancuernas, suma de las dos (aproximado)"),
    "press-inclinado-maquina": (0.85, "baja", "aproximado"),
    "press-inclinado-maquina-discos": (0.85, "baja", "aproximado"),
    "press-banca-agarre-cerrado": (0.9, "media", "agarre cerrado ≈ 90 % del normal (aproximado)"),
    "press-suelo-mancuernas": (0.85, "media", "aproximado"),
    "press-declinado-mancuernas": (0.9, "media", "aproximado"),
    "press-mancuerna-un-brazo": (0.8, "media", "a una mano, × 2 (aproximado)"),
    "press-militar-barra-sentado": (1.0, "alta", ""),
    "landmine-press": (0.7, "baja", "aproximado"),
    "press-hombros-smith": (0.95, "media", "aproximado"),
    "sentadilla-smith": (1.0, "media", "en Smith la sentadilla suele ser igual o mayor que libre (Cotterman 2005)"),
    "sentadilla-frontal-barra": (0.82, "media", "frontal ≈ 80–85 % de la trasera (aproximado)"),
    "sentadilla-hack": (1.2, "baja", "con el trineo incluido se mueve algo más que en sentadilla; depende de la máquina (aproximado)"),
    "prensa-piernas": (2.0, "baja", "prensa a 45°: se mueve alrededor del doble que en sentadilla (aproximado)"),
    "sentadilla-goblet": (0.4, "baja", "una sola mancuerna al pecho: limita el peso (aproximado)"),
    "sentadilla-goblet-talones-elevados": (0.38, "baja", "una sola mancuerna (aproximado)"),
    "sentadilla-bulgara-smith": (1.1, "baja", "barra del Smith frente a dos mancuernas (aproximado)"),
    "step-up-cajon": (0.85, "media", "aproximado"),
    "zancada-inversa": (0.95, "media", ""),
    "zancadas-mancuernas": (0.95, "media", ""),
    "sentadilla-split-mancuernas": (1.0, "media", ""),
    "buenos-dias-barra": (0.6, "media", "aproximado"),
    "peso-muerto-rumano-smith": (0.95, "media", "aproximado"),
    "peso-muerto-rumano-mancuernas": (0.85, "media", ""),
    "peso-muerto-rumano-una-pierna": (0.7, "baja", "a una pierna, × 2 (aproximado)"),
    "peso-muerto-sumo": (1.0, "alta", ""),
    "puente-gluteo-barra": (0.9, "media", "aproximado"),
    "pull-through-polea": (0.6, "baja", "aproximado"),
    "remo-barra-supino": (1.0, "alta", ""),
    "remo-landmine-una-mano": (0.8, "baja", "a una mano, × 2 (aproximado)"),
    "remo-mancuerna-una-mano": (0.9, "media", "a una mano, × 2 (aproximado)"),
    "remo-polea-una-mano": (0.9, "baja", "a una mano, × 2 (aproximado)"),
    "jalon-una-mano": (0.9, "baja", "a una mano, × 2 (aproximado)"),
    "remo-alto-maquina": (1.0, "baja", ""),
    "curl-predicador-barra-z": (0.85, "media", "predicador ≈ 85 % del curl de pie (aproximado)"),
    "curl-predicador-mancuerna": (0.75, "media", "aproximado"),
    "curl-predicador-maquina": (0.9, "baja", "aproximado"),
    "curl-arana": (0.8, "media", "aproximado"),
    "curl-concentrado": (0.75, "media", "a una mano, × 2 (aproximado)"),
    "curl-banco-inclinado": (0.75, "media", "aproximado"),
    "curl-zottman": (0.8, "media", "aproximado"),
    "curl-invertido-barra-z": (0.75, "media", "aproximado"),
    "extension-triceps-polea-una-mano": (0.9, "baja", "a una mano, × 2"),
    "press-frances-barra-z": (0.9, "baja", "aproximado"),
    "patada-triceps": (0.6, "baja", "a una mano, × 2 (aproximado)"),
    "elevacion-lateral-polea": (0.9, "baja", "a una mano, × 2"),
    "elevacion-lateral-inclinada": (0.9, "media", "a una mano, × 2"),
    "elevaciones-laterales-sentado": (0.95, "media", ""),
    "rotacion-externa-polea": (0.5, "baja", "músculos pequeños del hombro (aproximado)"),
    "extension-cuadriceps-una-pierna": (0.9, "media", "a una pierna, × 2"),
    "curl-femoral-de-pie": (0.9, "baja", "a una pierna, × 2"),
    "gemelos-una-pierna-escalon": (0.9, "baja", "a una pierna, × 2"),
    "gemelos-prensa": (1.3, "baja", "en la prensa se mueve más peso (aproximado)"),
    "gemelos-sentado-maquina": (0.7, "baja", "sentado trabaja más el sóleo (aproximado)"),
    "gemelos-sentado-mancuernas": (0.7, "baja", "aproximado"),
    "patada-gluteo-maquina": (1.0, "baja", ""),
    "hip-thrust-mancuerna": (0.4, "baja", "una sola mancuerna sobre la cadera: limita el peso (aproximado)"),
    "curl-femoral-mancuerna": (0.4, "baja", "una mancuerna entre los pies (aproximado)"),
    "crunch-suelo-mancuerna": (0.3, "baja", "aproximado"),
    "crunch-banco-declinado": (0.3, "baja", "aproximado"),
}

def main():
    E = json.load(open(DATA + "ejercicios.json"))
    lista = E["ejercicios"] if isinstance(E, dict) else E
    ej = {e["id"]: e for e in lista}
    for fam, a in ANCLA.items():
        assert a in ej, "Ancla inexistente: " + a
    tabla, fuera = {}, []
    for e in lista:
        if e.get("tipoRegistro") != "peso":
            continue
        fam = FAMILIA.get((e["patron"], e["musculoPrincipal"]))
        if not fam or e["equipo"] in ("otro", "peso_corporal", "banda", "fitball"):
            fuera.append(e["id"])
            continue
        ancla = ANCLA[fam]
        porLado = (e["lateralidad"] == "unilateral" or e["equipo"] in ("mancuernas", "kettlebell")) and not e.get("unaMancuerna")
        mult = 2 if porLado else 1
        if e["id"] == ancla:
            f, c, nota = 1.0, "alta", "ancla"
        elif e["id"] in AJUSTES:
            f, c, nota = AJUSTES[e["id"]]
        else:
            ea = ej[ancla]
            if e["equipo"] == ea["equipo"]:
                f, c, nota = 1.0, "media", ""
            else:
                f, c = POR_EQUIPO.get(e["equipo"], (1.0, "baja"))
                nota = "aproximado"
        assert 0.2 <= f <= 3, (e["id"], f)
        tabla[e["id"]] = {"familia": fam, "ancla": ancla, "multiplicador": mult, "relativa": f, "confianza": c, **({"nota": nota} if nota else {})}
    out = {
        "version": 1,
        "descripcion": "Equivalencias entre ejercicios (kg equivalentes). Valores iniciales aproximados: la app los corrige con los datos del usuario y del grupo.",
        "formula": "kgEquivalentes = cargaTotal × multiplicador ÷ relativa (kg del ancla de su familia)",
        "relativa": "Carga real que se mueve en el ejercicio comparada con el ancla, con el mismo esfuerzo (0,85 = 85 %; 2,0 = el doble)",
        "pesoConfianza": {"alta": 1.0, "media": 0.7, "baja": 0.4},
        "margenSeguridad": {"alta": 0.1, "media": 0.1, "baja": 0.15},
        "calibracion": {"ventanaDias": 28, "pesoValorInicial": 3},
        "familias": {fam: {"ancla": a} for fam, a in sorted(ANCLA.items())},
        "ejercicios": dict(sorted(tabla.items())),
        "fuentes": ["Cotterman ML, Darby LA, Skelly WA. Comparison of muscle force production using the Smith machine and free weights for bench press and squat exercises. J Strength Cond Res. 2005. https://pubmed.ncbi.nlm.nih.gov/15705030/"],
    }
    with open(DATA + "fuerza.json", "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    from collections import Counter
    print("ejercicios con equivalencia:", len(tabla), "· fuera:", len(fuera), fuera)
    print("confianza:", dict(Counter(v["confianza"] for v in tabla.values())))
    print("familias:", len(ANCLA))

main()
