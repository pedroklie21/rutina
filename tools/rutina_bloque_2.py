"""Genera v2/data/rutinas/bloque-2.json (rutina del Bloque 2, desde el 7 de diciembre de 2026),
copia la rutina actual a v2/data/rutinas/rutina-5-dias.json y escribe v2/data/rutinas/index.json.
Valida que cada opción exista en la librería y muestra las series semanales por músculo.

Uso (desde la raíz del repo):  python3 tools/rutina_bloque_2.py .
"""
import json, sys
from collections import Counter

REPO = sys.argv[1] if len(sys.argv) > 1 else "."
DATA = REPO + "/v2/data/"

def B(nombre, grupo, sec, series, rmin, rmax, descanso, opciones, nota=None):
    return dict(nombre=nombre, grupo=grupo, secundarios=sec, series=series, repsMin=rmin, repsMax=rmax,
                descanso=descanso, nota=nota, opciones=opciones)

DIAS = [
 dict(corto="Torso", nombre="Torso (fuerza)", desc="Pecho, espalda, hombros y brazos con pesos pesados.", tiempo="65–80 min", bloques=[
  B("Press horizontal", "pecho", ["triceps", "hombro_frontal"], 3, 6, 8, "2–3 min", ["press-banca-barra", "press-pecho-maquina-discos", "press-suelo-mancuernas"]),
  B("Remo pesado", "espalda", ["biceps", "hombro_posterior"], 3, 6, 8, "2–3 min", ["remo-inclinado-maquina-discos", "remo-maquina-discos", "remo-barra-supino", "remo-landmine-una-mano"]),
  B("Press vertical", "hombro_frontal", ["triceps", "hombro_lateral"], 3, 8, 10, "2 min", ["press-hombros-maquina-discos", "press-arnold", "press-hombros-smith"]),
  B("Tirón vertical", "espalda", ["biceps"], 3, 8, 10, "2 min", ["jalon-supino", "jalon-una-mano", "dominadas"]),
  B("Elevación lateral", "hombro_lateral", [], 3, 12, 15, "1–1,5 min", ["elevacion-lateral-polea", "elevaciones-laterales-sentado", "elevacion-lateral-inclinada"]),
  B("Curl", "biceps", ["antebrazo"], 2, 10, 12, "1–1,5 min", ["curl-polea", "curl-predicador-barra-z", "curl-concentrado"]),
  B("Extensión", "triceps", [], 2, 10, 12, "1–1,5 min", ["extension-triceps-polea-cuerda", "extension-triceps-maquina", "patada-triceps"])]),
 dict(corto="Pierna 1", nombre="Pierna 1 (cuádriceps)", desc="Cuádriceps e isquios, con gemelos, hombro posterior y abdomen.", tiempo="65–80 min", bloques=[
  B("Sentadilla", "cuadriceps", ["gluteos", "aductores"], 3, 6, 8, "2–3 min", ["sentadilla-hack", "sentadilla-smith", "sentadilla-trasera-barra"]),
  B("Bisagra de cadera", "isquios", ["gluteos", "lumbar"], 3, 8, 10, "2 min", ["peso-muerto-rumano-smith", "buenos-dias-barra", "peso-muerto-rumano-mancuernas"]),
  B("Prensa", "cuadriceps", ["gluteos"], 2, 10, 12, "2 min", ["prensa-piernas", "step-up-cajon", "sentadilla-goblet-talones-elevados"]),
  B("Curl femoral", "isquios", [], 3, 10, 12, "1,5 min", ["curl-femoral-de-pie", "curl-femoral-sentado", "curl-femoral-fitball"]),
  B("Gemelos de pie", "gemelos", [], 4, 10, 15, "1–1,5 min", ["gemelos-smith", "gemelos-de-pie-mancuernas", "gemelos-prensa"]),
  B("Hombro posterior", "hombro_posterior", ["espalda_media"], 3, 12, 15, "1 min", ["pajaros-maquina", "pajaros-mancuernas", "separacion-banda"]),
  B("Flexión de tronco", "abdomen", [], 4, 10, 15, "1 min", ["crunch-maquina", "crunch-inverso", "rueda-abdominal"])]),
 dict(corto="Empuje", nombre="Empuje", desc="Pecho alto, hombros, tríceps y muñeca.", tiempo="65–75 min", bloques=[
  B("Press inclinado", "pecho", ["hombro_frontal", "triceps"], 3, 8, 10, "2 min", ["press-inclinado-maquina-discos", "press-inclinado-barra", "press-inclinado-mancuernas"]),
  B("Press plano", "pecho", ["triceps", "hombro_frontal"], 2, 8, 12, "2 min", ["press-supino-maquina-discos", "press-banca-smith", "press-mancuerna-un-brazo", "flexiones-pies-elevados"]),
  B("Aperturas", "pecho", ["hombro_frontal"], 2, 12, 15, "1–1,5 min", ["cruces-polea-baja", "aperturas-inclinadas-mancuernas", "aperturas-polea-banco"]),
  B("Elevación lateral", "hombro_lateral", [], 3, 12, 15, "1–1,5 min", ["elevaciones-laterales-maquina", "elevaciones-laterales-mancuernas", "elevacion-lateral-polea"]),
  B("Extensión tras nuca", "triceps", [], 3, 10, 12, "1,5 min", ["press-frances-barra-z", "extension-triceps-tras-nuca-polea", "extension-tras-nuca-mancuerna"]),
  B("Tríceps compuesto", "triceps", ["pecho", "hombro_frontal"], 2, 8, 10, "2 min", ["fondos-maquina", "press-banca-agarre-cerrado", "extension-triceps-polea-supino"]),
  B("Muñeca", "antebrazo", [], 2, 12, 15, "1 min", ["curl-muneca-mancuernas", "curl-muneca-invertido", "rodillo-muneca"])]),
 dict(corto="Tirón", nombre="Tirón", desc="Espalda, hombros, bíceps y braquial.", tiempo="65–75 min", bloques=[
  B("Tirón vertical", "espalda", ["biceps"], 3, 8, 12, "2 min", ["remo-alto-maquina", "dominadas-supinas", "jalon-agarre-neutro"]),
  B("Remo con apoyo", "espalda", ["biceps", "hombro_posterior"], 3, 8, 10, "2 min", ["remo-mancuernas-inclinado", "remo-maquina-apoyo-pecho", "remo-t"]),
  B("Remo en polea", "espalda", ["biceps"], 2, 10, 12, "1,5 min", ["remo-polea-una-mano", "remo-trx", "remo-polea-baja"]),
  B("Hombro posterior", "hombro_posterior", ["espalda_media"], 3, 12, 15, "1–1,5 min", ["pajaros-polea", "face-pull", "pajaros-mancuernas"]),
  B("Elevación lateral", "hombro_lateral", [], 3, 12, 15, "1–1,5 min", ["elevacion-lateral-inclinada", "elevaciones-laterales-mancuernas", "elevaciones-laterales-maquina"]),
  B("Curl con bíceps estirado", "biceps", ["antebrazo"], 3, 10, 12, "1,5 min", ["curl-polea-alta", "curl-banco-inclinado", "curl-bayesian-polea"]),
  B("Curl martillo", "biceps", ["antebrazo"], 2, 10, 12, "1 min", ["curl-martillo-cruzado", "curl-zottman", "curl-martillo-polea"])]),
 dict(corto="Pierna 2", nombre="Pierna 2 (glúteo e isquios)", desc="Unilateral, glúteo, isquios, gemelos, core y antebrazo.", tiempo="65–80 min", bloques=[
  B("Unilateral", "cuadriceps", ["gluteos"], 3, 8, 10, "2 min", ["sentadilla-bulgara-smith", "zancadas-mancuernas", "sentadilla-split-mancuernas"]),
  B("Empuje de cadera", "gluteos", ["isquios"], 4, 8, 10, "2 min", ["puente-gluteo-barra", "hip-thrust-maquina", "pull-through-polea"]),
  B("Extensión de cuádriceps", "cuadriceps", [], 3, 10, 15, "1–1,5 min", ["extension-cuadriceps-una-pierna", "extension-cuadriceps", "sentadilla-sissy-asistida"]),
  B("Curl femoral", "isquios", [], 3, 10, 12, "1,5 min", ["curl-femoral-acostado", "curl-nordico-asistido", "peso-muerto-rumano-una-pierna"]),
  B("Gemelos sentado", "gemelos", [], 4, 12, 15, "1 min", ["gemelos-sentado-maquina", "gemelos-sentado-mancuernas", "gemelos-una-pierna-escalon"]),
  B("Core antirrotación", "oblicuos", ["abdomen"], 3, 10, 12, "1 min", ["pallof-press", "lenador-polea", "plancha-lateral"]),
  B("Antebrazo", "antebrazo", ["trapecio"], 2, 10, 12, "1 min", ["caminata-granjero", "curl-invertido-barra-z", "curl-muneca-invertido"])]),
]

def main():
    E = json.load(open(DATA + "ejercicios.json"))
    ej = {e["id"]: e for e in (E["ejercicios"] if isinstance(E, dict) else E)}
    actual = json.load(open(DATA + "rutina.json"))
    dias = []
    for i, d in enumerate(DIAS, 1):
        prev = actual["dias"][i - 1]
        bloques = []
        for j, b in enumerate(d["bloques"], 1):
            assert len(b["opciones"]) >= 3, b["nombre"]
            for o in b["opciones"]:
                assert o in ej, "No existe en la librería: " + o
            bloques.append(dict(id=f"b2-d{i}-b{j}", **b))
        dias.append(dict(id=f"b2-d{i}", corto=d["corto"], nombre=d["nombre"], desc=d["desc"], tiempo=d["tiempo"],
                         cardio=prev["cardio"], calentamiento=prev["calentamiento"], bloques=bloques))
    rutina = dict(id="bloque-2", nombre="Bloque 2",
                  descripcion="Ejercicios nuevos para renovar la rutina, más volumen en los músculos que iban cortos y antebrazo dos veces por semana.",
                  version=1, disponibleDesde="2026-12-07", semanas=8, reemplaza=actual["id"],
                  semanaTipo=["b2-d1", "b2-d2", None, "b2-d3", "b2-d4", "b2-d5", None], dias=dias)

    def w(nombre, obj):
        with open(DATA + "rutinas/" + nombre, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=2)
            f.write("\n")
    w("bloque-2.json", rutina)
    w(actual["id"] + ".json", actual)
    w("index.json", dict(recomendada="bloque-2", rutinas=[actual["id"], "bloque-2"]))

    def volumen(r):
        v = Counter()
        for d in r["dias"]:
            for b in d["bloques"]:
                v[b["grupo"]] += b["series"]
        return v
    a, n = volumen(actual), volumen(rutina)
    print("Series por semana (músculo principal): antes → Bloque 2")
    for g in sorted(set(a) | set(n)):
        flecha = "" if n[g] >= a[g] else "  <-- BAJA"
        print(f"  {g:17} {a[g]:3} → {n[g]:3}{flecha}")
    print("Bloques:", sum(len(d['bloques']) for d in actual['dias']), "→", sum(len(d['bloques']) for d in dias))

main()
