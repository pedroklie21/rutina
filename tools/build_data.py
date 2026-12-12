"""Genera v2/data/ejercicios.json, rutina.json, musculos.json y migracion_v1.json
a partir de la v1.2 (index.html) y de las categorías definidas aquí.

Uso (desde la raíz del repo; necesita Python 3 y Node):  python3 tools/build_data.py .
"""
import json, re, subprocess, sys, unicodedata

REPO = sys.argv[1]
OUT = REPO + "/v2/data/"

FUENTE = "Rutina 5 Días v1.2 (contenido propio)"

def E(id, nombre, alias, equipo, prin, sec, patron, mec, lat, tipo, inc, pos, nivel, carga, consejo):
    return dict(id=id, nombre=nombre, alias=alias, equipo=equipo, musculoPrincipal=prin,
                musculosSecundarios=sec, patron=patron, mecanica=mec, lateralidad=lat,
                tipoRegistro=tipo, incrementoKg=inc, posicion=pos, nivel=nivel,
                cargaArticular=carga, consejo=consejo,
                media=dict(miniatura=None, imagenes=[], video=None),
                fuente=FUENTE, activo=True)

C, A = "compuesto", "aislamiento"
B, U, ALT = "bilateral", "unilateral", "alterno"
P, PC, LAS, ASI = "peso", "peso_corporal", "lastrado", "asistido"
PRI, INT = "principiante", "intermedio"

EX = [
 # ---------- Pecho ----------
 E("press-pecho-maquina","Press de pecho en máquina de placas",["Press de pecho en máquina","Chest press","Press pecho máquina"],"maquina_selector","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,5,"sentado",PRI,["hombro"],
   "Ajusta el asiento para que las manijas queden a la altura del pecho medio. Codos a unos 45° del cuerpo; empuja hasta casi extender sin bloquear de golpe."),
 E("press-banca-mancuernas","Press de banca con mancuernas",["Press plano con mancuernas","Dumbbell bench press"],"mancuernas","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,2,"acostado",PRI,["hombro"],
   "Baja hasta sentir el estiramiento del pecho, con las muñecas encima de los codos. Si te molestan los hombros, usa agarre neutro (palmas enfrentadas). Si fallas, suelta las mancuernas a los lados."),
 E("press-banca-barra","Press de banca con barra",["Press de banca","Bench press","Press plano con barra"],"barra","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,2.5,"acostado",INT,["hombro","muneca"],
   "Omóplatos juntos y barra al pecho bajo. Si entrenas solo, usa siempre las barras de seguridad y no llegues al fallo."),
 E("press-inclinado-maquina","Press inclinado en máquina de placas",["Press inclinado en máquina","Incline chest press","Press inclinado máquina"],"maquina_selector","pecho",["hombro_frontal","triceps"],"empuje_horizontal",C,B,P,5,"sentado",PRI,["hombro"],
   "Trabaja la parte alta del pecho con trayectoria guiada. Espalda pegada al respaldo y codos ligeramente por debajo de los hombros."),
 E("press-inclinado-mancuernas","Press inclinado con mancuernas",["Incline dumbbell press"],"mancuernas","pecho",["hombro_frontal","triceps"],"empuje_horizontal",C,B,P,2,"inclinado",PRI,["hombro"],
   "Banco a 30–45°. Baja hasta sentir el estiramiento del pecho y sube juntando ligeramente las mancuernas."),
 E("press-inclinado-smith","Press inclinado en máquina Smith",["Press inclinado en multipower","Smith incline press"],"smith","pecho",["hombro_frontal","triceps"],"empuje_horizontal",C,B,P,2.5,"inclinado",PRI,["hombro"],
   "Barra guiada, segura para entrenar solo. Baja a la parte alta del pecho con los codos a unos 45°."),
 E("fondos-asistidos-paralelas","Fondos asistidos en paralelas",["Fondos en máquina asistida","Assisted dips"],"maquina_selector","pecho",["triceps","hombro_frontal"],"empuje_vertical",C,B,ASI,5,"de_pie",INT,["hombro","codo"],
   "Torso inclinado hacia delante para cargar el pecho. Más peso en la máquina = más ayuda. Si te molesta el hombro, elige otra opción."),
 E("aperturas-maquina","Aperturas en máquina (pec deck)",["Pec deck","Peck deck","Mariposa","Contractor de pecho"],"maquina_selector","pecho",["hombro_frontal"],"aislamiento",A,B,P,5,"sentado",PRI,["hombro"],
   "Abre hasta sentir el pecho estirado y cierra sin chocar las manijas. Codos ligeramente flexionados y fijos."),
 E("aperturas-mancuernas","Aperturas con mancuernas en banco",["Dumbbell fly","Aperturas planas"],"mancuernas","pecho",["hombro_frontal"],"aislamiento",A,B,P,2,"acostado",PRI,["hombro"],
   "Codos ligeramente flexionados y fijos, como si abrazaras un árbol. Peso moderado: el estiramiento es lo que cuenta."),
 E("cruces-polea","Cruces en polea",["Crossover","Cable crossover","Aperturas en polea"],"polea","pecho",["hombro_frontal"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["hombro"],
   "Da un paso adelante, abre bien para estirar el pecho y cruza las manos abajo frente a la cadera."),
 # ---------- Espalda ----------
 E("remo-maquina-apoyo-pecho","Remo con apoyo en el pecho en máquina de placas",["Remo en máquina con apoyo en el pecho","Remo sentado en máquina","Chest supported row machine"],"maquina_selector","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,5,"sentado",PRI,[],
   "El apoyo protege la zona lumbar. Sin despegar el pecho, lleva los codos atrás y aprieta la espalda 1 segundo."),
 E("remo-mancuerna-una-mano","Remo con mancuerna a una mano",["Remo serrucho","One arm dumbbell row"],"mancuernas","dorsal",["espalda_media","hombro_posterior","biceps"],"tiron_horizontal",C,U,P,2,"inclinado",PRI,["lumbar"],
   "Mano y rodilla en el banco, espalda plana. Estira bien abajo y tira la mancuerna hacia la cadera."),
 E("remo-barra","Remo con barra",["Remo inclinado con barra","Barbell row"],"barra","espalda_media",["dorsal","hombro_posterior","biceps","lumbar"],"tiron_horizontal",C,B,P,2.5,"inclinado",INT,["lumbar"],
   "Espalda recta e inclinada, barra hacia el ombligo. Si te molesta la espalda baja, usa la máquina con apoyo."),
 E("remo-mancuernas-banco-inclinado","Remo con mancuernas en banco inclinado",["Remo pecho apoyado con mancuernas","Chest supported dumbbell row"],"mancuernas","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,2,"boca_abajo",PRI,[],
   "Boca abajo en banco a 30–45°. Tira con los codos hacia atrás y aprieta la espalda arriba."),
 E("remo-t","Remo en T (T-bar)",["T-bar row","Remo en punta"],"maquina_discos","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,5,"inclinado",INT,["lumbar"],
   "Con apoyo de pecho si tu gimnasio lo tiene. Espalda neutra y codos hacia atrás."),
 E("remo-polea-baja","Remo en polea baja",["Remo sentado en polea","Remo Gironda","Seated cable row"],"polea","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,2.5,"sentado",PRI,["lumbar"],
   "Deja que los hombros se estiren hacia delante al volver y luego tira hacia el abdomen sin balancear el torso."),
 E("remo-invertido-smith","Remo invertido en máquina Smith",["Remo australiano","Inverted row"],"smith","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,PC,None,"colgado",PRI,[],
   "Cuerpo recto como una tabla. Cuanto más horizontal, más difícil. Lleva el pecho a la barra."),
 E("jalon-pecho","Jalón al pecho",["Jalón al frente","Polea al pecho","Lat pulldown"],"polea","dorsal",["biceps","espalda_media"],"tiron_vertical",C,B,P,2.5,"sentado",PRI,[],
   "Estira completo arriba. Lleva los codos hacia las costillas, sin balancear el torso."),
 E("jalon-agarre-neutro","Jalón con agarre neutro",["Jalón con triángulo","Jalón palmas enfrentadas"],"polea","dorsal",["biceps","espalda_media"],"tiron_vertical",C,B,P,2.5,"sentado",PRI,[],
   "Palmas enfrentadas. Cuelga completamente estirado en cada repetición y tira con los codos hacia abajo."),
 E("pullover-mancuerna","Pullover con mancuerna en banco",["Pull over","Dumbbell pullover"],"mancuernas","dorsal",["pecho","triceps"],"aislamiento",A,B,P,2,"acostado",INT,["hombro"],
   "Brazos casi rectos. Baja la mancuerna detrás de la cabeza hasta sentir el dorsal estirado y vuelve sobre el pecho."),
 E("dominadas-asistidas","Dominadas asistidas",["Dominadas en máquina asistida","Assisted pull-up"],"maquina_selector","dorsal",["biceps","espalda_media"],"tiron_vertical",C,B,ASI,5,"colgado",PRI,["hombro","codo"],
   "Con máquina asistida o banda elástica. Más peso en la máquina = más ayuda. Baja hasta estirar los brazos por completo."),
 # ---------- Hombros ----------
 E("press-hombro-maquina","Press de hombro en máquina de placas",["Press de hombro en máquina","Shoulder press","Press militar en máquina"],"maquina_selector","hombro_frontal",["hombro_lateral","triceps"],"empuje_vertical",C,B,P,5,"sentado",PRI,["hombro"],
   "Trayectoria guiada: buena opción para empujar pesado sin preocuparte del equilibrio. No bloquees los codos arriba."),
 E("press-militar-mancuernas-sentado","Press militar sentado con mancuernas",["Press de hombros con mancuernas","Dumbbell shoulder press"],"mancuernas","hombro_frontal",["hombro_lateral","triceps"],"empuje_vertical",C,B,P,2,"sentado",PRI,["hombro"],
   "Respaldo casi vertical. Baja las mancuernas hasta la altura de las orejas y empuja sin arquear la espalda."),
 E("landmine-press","Landmine press (barra apoyada en esquina)",["Press en mina","Press landmine"],"barra","hombro_frontal",["pecho","triceps"],"empuje_vertical",C,U,P,2.5,"de_pie",INT,["hombro"],
   "Empuje en diagonal, más amable con el hombro. Ideal si el press por encima de la cabeza te molesta."),
 E("elevaciones-laterales-maquina","Elevaciones laterales en máquina",["Lateral raise machine","Vuelos laterales en máquina"],"maquina_selector","hombro_lateral",["trapecio"],"aislamiento",A,B,P,5,"sentado",PRI,["hombro"],
   "Codos apoyados en las almohadillas. Sube hasta la altura de los hombros, sin encogerlos."),
 E("elevaciones-laterales-mancuernas","Elevaciones laterales con mancuernas",["Vuelos laterales","Lateral raise"],"mancuernas","hombro_lateral",["trapecio"],"aislamiento",A,B,P,1,"de_pie",PRI,["hombro"],
   "Torso un poco inclinado hacia delante, sin impulso. Peso ligero y técnica estricta; si llegas a 15 limpias, sube al siguiente par."),
 E("elevacion-lateral-polea","Elevación lateral en polea a una mano",["Cable lateral raise","Vuelo lateral en polea"],"polea","hombro_lateral",["trapecio"],"aislamiento",A,U,P,2.5,"de_pie",PRI,["hombro"],
   "Polea baja y cable por delante del cuerpo. Mantiene la tensión abajo, donde la mancuerna no la tiene."),
 E("pajaros-maquina","Pájaros en máquina (reverse pec deck)",["Reverse pec deck","Aperturas inversas en máquina","Vuelos posteriores en máquina"],"maquina_selector","hombro_posterior",["espalda_media","trapecio"],"aislamiento",A,B,P,5,"sentado",PRI,["hombro"],
   "Sentado de frente al respaldo. Abre los brazos hacia atrás sin encoger los hombros."),
 E("pajaros-mancuernas","Pájaros con mancuernas inclinado",["Vuelos posteriores","Rear delt fly"],"mancuernas","hombro_posterior",["espalda_media","trapecio"],"aislamiento",A,B,P,1,"inclinado",PRI,["lumbar"],
   "Torso inclinado o apoyado en un banco. Peso muy ligero y brazos casi rectos."),
 E("face-pull","Face pull en polea",["Jalón a la cara","Face pull"],"polea","hombro_posterior",["espalda_media","trapecio"],"tiron_horizontal",C,B,P,2.5,"de_pie",PRI,[],
   "Cuerda a la altura de la cara; separa las manos al tirar y lleva los codos hacia atrás. Clave para la postura."),
 # ---------- Bíceps ----------
 E("curl-predicador-maquina","Curl en máquina predicador (Scott)",["Curl Scott","Curl predicador","Preacher curl machine"],"maquina_selector","biceps",["antebrazo"],"aislamiento",A,B,P,5,"sentado",PRI,["codo"],
   "El apoyo evita balancear el cuerpo. Baja hasta casi estirar el brazo y sube sin despegar los codos."),
 E("curl-mancuernas-alterno","Curl con mancuernas alterno",["Curl alterno","Alternating dumbbell curl"],"mancuernas","biceps",["antebrazo"],"aislamiento",A,ALT,P,2,"de_pie",PRI,[],
   "Gira la palma hacia arriba al subir. Codos quietos a los lados del cuerpo."),
 E("curl-barra-z","Curl con barra Z",["Curl con barra EZ","EZ bar curl"],"barra_z","biceps",["antebrazo"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["muneca"],
   "Agarre más cómodo para las muñecas que la barra recta. Codos quietos y sin balanceo."),
 E("curl-bayesian-polea","Curl en polea baja de espaldas (Bayesian)",["Curl bayesiano","Bayesian curl"],"polea","biceps",["antebrazo"],"aislamiento",A,U,P,2.5,"de_pie",INT,[],
   "De espaldas a la polea, con el brazo detrás del cuerpo. Mucho estiramiento del bíceps."),
 E("curl-banco-inclinado","Curl en banco inclinado con mancuernas",["Incline dumbbell curl"],"mancuernas","biceps",["antebrazo"],"aislamiento",A,B,P,2,"inclinado",PRI,["hombro"],
   "Brazos colgando detrás del cuerpo: el bíceps trabaja estirado. Sube sin adelantar los codos."),
 E("curl-martillo-polea","Curl martillo en polea con cuerda",["Hammer curl en polea","Rope hammer curl"],"polea","biceps",["antebrazo"],"aislamiento",A,B,P,2.5,"de_pie",PRI,[],
   "Palmas enfrentadas y codos pegados al cuerpo."),
 E("curl-martillo-mancuernas","Curl martillo con mancuernas",["Hammer curl","Curl martillo"],"mancuernas","biceps",["antebrazo"],"aislamiento",A,ALT,P,2,"de_pie",PRI,[],
   "Palmas mirándose entre sí. Trabaja también el antebrazo."),
 E("curl-invertido-barra-z","Curl invertido con barra Z",["Reverse curl","Curl con agarre prono"],"barra_z","antebrazo",["biceps"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["muneca"],
   "Agarre con las palmas hacia abajo. Útil si te molestan las muñecas en otros curls."),
 # ---------- Tríceps ----------
 E("extension-triceps-polea","Extensión de tríceps en polea",["Jalón de tríceps","Pushdown","Tríceps en polea"],"polea","triceps",[],"aislamiento",A,B,P,2.5,"de_pie",PRI,["codo"],
   "Codos pegados al cuerpo. Estira el brazo por completo abajo y sube controlado."),
 E("extension-acostado-mancuernas","Extensión acostado con mancuernas",["Press francés con mancuernas","Lying dumbbell extension"],"mancuernas","triceps",[],"aislamiento",A,B,P,2,"acostado",PRI,["codo"],
   "En banco plano, baja las mancuernas junto a la cabeza doblando solo el codo."),
 E("fondos-entre-bancos","Fondos entre bancos",["Bench dips","Fondos en banco"],"peso_corporal","triceps",["pecho","hombro_frontal"],"empuje_vertical",C,B,PC,None,"sentado",PRI,["hombro"],
   "Peso corporal. Si te molesta el hombro, baja menos o vuelve a la polea."),
 E("extension-triceps-tras-nuca-polea","Extensión de tríceps tras nuca en polea",["Overhead cable extension","Extensión francesa en polea"],"polea","triceps",[],"aislamiento",A,B,P,2.5,"de_pie",PRI,["codo","hombro"],
   "De espaldas a la polea, con cuerda. Trabaja el tríceps estirado: muy efectivo."),
 E("extension-tras-nuca-mancuerna","Extensión tras nuca con mancuerna a dos manos",["Extensión francesa con mancuerna","Overhead dumbbell extension"],"mancuernas","triceps",[],"aislamiento",A,B,P,2,"sentado",PRI,["codo","hombro"],
   "Sentado con respaldo. Baja la mancuerna detrás de la cabeza con los codos apuntando arriba."),
 E("press-frances-barra-z","Press francés con barra Z",["Rompecráneos","Skull crusher"],"barra_z","triceps",[],"aislamiento",A,B,P,2.5,"acostado",INT,["codo"],
   "Acostado, baja la barra hacia la frente o justo detrás de la cabeza, moviendo solo los codos."),
 # ---------- Cuádriceps ----------
 E("sentadilla-hack","Sentadilla hack en máquina",["Hack squat","Jaca"],"maquina_discos","cuadriceps",["gluteos","aductores"],"sentadilla",C,B,P,5,"de_pie",PRI,["rodilla"],
   "Pies a media plataforma; súbelos un poco para cargar más el glúteo. Baja hasta que el muslo quede al menos paralelo."),
 E("sentadilla-goblet","Sentadilla goblet con mancuerna",["Goblet squat","Sentadilla copa"],"mancuernas","cuadriceps",["gluteos","aductores"],"sentadilla",C,B,P,2,"de_pie",PRI,["rodilla"],
   "Mancuerna pegada al pecho y torso erguido. Buena para aprender la técnica de la sentadilla."),
 E("sentadilla-trasera-barra","Sentadilla trasera con barra",["Sentadilla libre","Back squat","Sentadilla"],"barra","cuadriceps",["gluteos","aductores","lumbar"],"sentadilla",C,B,P,2.5,"de_pie",INT,["rodilla","lumbar"],
   "Barras de seguridad del rack a la altura correcta. Si entrenas solo, quédate en RPE 8 como máximo."),
 E("prensa-piernas","Prensa de piernas",["Leg press","Prensa 45°"],"maquina_discos","cuadriceps",["gluteos","aductores"],"sentadilla",C,B,P,5,"sentado",PRI,["rodilla","lumbar"],
   "Baja hasta donde la espalda baja no se despegue del respaldo. No bloquees las rodillas arriba."),
 E("sentadilla-bulgara","Sentadilla búlgara con mancuernas",["Split squat búlgaro","Bulgarian split squat"],"mancuernas","cuadriceps",["gluteos","aductores"],"zancada",C,U,P,2,"de_pie",INT,["rodilla"],
   "Pie de atrás sobre el banco; el peso va en la pierna de delante. Torso un poco inclinado = más glúteo."),
 E("step-up-cajon","Step-up al cajón",["Subidas al cajón","Step up"],"mancuernas","cuadriceps",["gluteos"],"zancada",C,U,P,2,"de_pie",PRI,["rodilla"],
   "Sube empujando con el talón de la pierna de arriba, sin impulsarte con la de abajo. Puedes sumar mancuernas."),
 E("zancada-inversa","Zancada inversa",["Reverse lunge","Estocada hacia atrás"],"mancuernas","cuadriceps",["gluteos","aductores"],"zancada",C,ALT,P,2,"de_pie",PRI,["rodilla"],
   "Paso hacia atrás, rodilla de atrás casi al suelo. Más amable con las rodillas que la zancada hacia delante."),
 E("extension-cuadriceps","Extensión de cuádriceps en máquina",["Leg extension","Extensiones de piernas","Sillón de cuádriceps"],"maquina_selector","cuadriceps",[],"aislamiento",A,B,P,5,"sentado",PRI,["rodilla"],
   "Reclina el respaldo si puedes: más estiramiento. Pausa de 1 segundo arriba."),
 E("sentadilla-goblet-talones-elevados","Sentadilla goblet con talones elevados",["Heel elevated goblet squat"],"mancuernas","cuadriceps",["gluteos"],"sentadilla",C,B,P,2,"de_pie",PRI,["rodilla"],
   "Talones sobre un disco y torso erguido: el trabajo se concentra en el cuádriceps."),
 E("sentadilla-sissy-asistida","Sentadilla sissy asistida",["Sissy squat"],"peso_corporal","cuadriceps",[],"aislamiento",A,B,PC,None,"de_pie",INT,["rodilla"],
   "Sujétate de un poste y lleva las rodillas hacia delante mientras bajas. Peso corporal."),
 # ---------- Isquios ----------
 E("hiperextensiones-45","Hiperextensiones en banco a 45°",["Extensiones lumbares","Banco romano 45°","Back extension"],"peso_corporal","isquios",["gluteos","lumbar"],"bisagra",C,B,LAS,2.5,"boca_abajo",PRI,["lumbar"],
   "Espalda neutra: el movimiento sale de la cadera. Sujeta un disco contra el pecho si se hace fácil."),
 E("peso-muerto-rumano-mancuernas","Peso muerto rumano con mancuernas",["RDL con mancuernas","Peso muerto piernas semirrígidas"],"mancuernas","isquios",["gluteos","lumbar"],"bisagra",C,B,P,2,"de_pie",PRI,["lumbar"],
   "Cadera hacia atrás y mancuernas rozando los muslos. Para cuando sientas el estiramiento de los isquios."),
 E("peso-muerto-rumano-barra","Peso muerto rumano con barra",["RDL","Romanian deadlift"],"barra","isquios",["gluteos","lumbar"],"bisagra",C,B,P,2.5,"de_pie",INT,["lumbar"],
   "Rodillas apenas flexionadas y espalda recta. Más carga, más exigencia técnica."),
 E("peso-muerto-rumano-una-pierna","Peso muerto rumano a una pierna",["RDL unilateral","Single leg RDL"],"mancuernas","isquios",["gluteos","lumbar"],"bisagra",C,U,P,2,"de_pie",INT,["lumbar"],
   "Mancuerna en la mano contraria a la pierna de apoyo. Trabaja equilibrio y estiramiento."),
 E("curl-femoral-sentado","Curl femoral sentado",["Femoral sentado","Seated leg curl"],"maquina_selector","isquios",["gemelos"],"aislamiento",A,B,P,5,"sentado",PRI,["rodilla"],
   "Inclínate un poco hacia delante para estirar más los isquios. Baja lento."),
 E("curl-femoral-acostado","Curl femoral acostado",["Femoral acostado","Lying leg curl"],"maquina_selector","isquios",["gemelos"],"aislamiento",A,B,P,5,"boca_abajo",PRI,["rodilla"],
   "Cadera pegada al banco. Baja lento y controlado."),
 E("curl-femoral-mancuerna","Curl femoral acostado con mancuerna",["Dumbbell leg curl"],"mancuernas","isquios",["gemelos"],"aislamiento",A,B,P,2,"boca_abajo",INT,["rodilla"],
   "Boca abajo en el banco, con la mancuerna sujeta entre los pies. Baja lento."),
 E("curl-nordico-asistido","Curl nórdico asistido",["Nordic curl","Curl nórdico"],"peso_corporal","isquios",["gemelos"],"aislamiento",A,B,PC,None,"de_rodillas",INT,["rodilla"],
   "Un compañero sujeta tus tobillos. Baja lo más lento posible y empújate con las manos para volver."),
 E("curl-femoral-fitball","Curl femoral con fitball",["Curl femoral en pelota"],"fitball","isquios",["gluteos"],"aislamiento",A,B,PC,None,"acostado",PRI,["rodilla"],
   "Boca arriba, talones sobre la pelota y cadera elevada. Acerca la pelota hacia ti sin bajar la cadera."),
 # ---------- Glúteos ----------
 E("hip-thrust-maquina","Hip thrust en máquina",["Máquina de empuje de cadera","Glute drive"],"maquina_discos","gluteos",["isquios"],"empuje_cadera",C,B,P,5,"sentado",PRI,[],
   "La más cómoda de montar. Aprieta los glúteos 1 segundo arriba."),
 E("hip-thrust-mancuerna","Hip thrust con mancuerna",["Empuje de cadera con mancuerna"],"mancuernas","gluteos",["isquios"],"empuje_cadera",C,B,P,2,"acostado",PRI,[],
   "Mancuerna sobre la cadera y espalda alta en el banco. Mentón hacia el pecho."),
 E("hip-thrust-barra","Hip thrust con barra",["Empuje de cadera con barra","Puente de glúteo con barra"],"barra","gluteos",["isquios"],"empuje_cadera",C,B,P,2.5,"acostado",INT,[],
   "Usa una almohadilla en la barra. Aprieta los glúteos 1 segundo arriba."),
 # ---------- Gemelos ----------
 E("gemelos-de-pie-maquina","Gemelos de pie en máquina",["Pantorrillas de pie","Standing calf raise"],"maquina_selector","gemelos",[],"gemelo",A,B,P,5,"de_pie",PRI,[],
   "Pausa de 1–2 segundos abajo, estirado. Rango completo."),
 E("gemelos-una-pierna-escalon","Gemelos a una pierna en escalón",["Pantorrilla a una pierna","Single leg calf raise"],"mancuernas","gemelos",[],"gemelo",A,U,P,2,"de_pie",PRI,[],
   "Mancuerna en una mano; la otra se apoya. Talón por debajo del escalón en cada repetición."),
 E("gemelos-prensa","Gemelos en prensa",["Pantorrillas en prensa","Calf press"],"maquina_discos","gemelos",[],"gemelo",A,B,P,5,"sentado",PRI,[],
   "Solo la punta del pie en la plataforma. Rango completo y sin rebotar."),
 E("gemelos-sentado-maquina","Gemelos sentado en máquina",["Pantorrillas sentado","Seated calf raise"],"maquina_discos","gemelos",[],"gemelo",A,B,P,5,"sentado",PRI,[],
   "Pausa abajo, estirado. Trabaja sobre todo el sóleo."),
 E("gemelos-sentado-mancuernas","Gemelos sentado con mancuernas",["Pantorrillas sentado con mancuernas"],"mancuernas","gemelos",[],"gemelo",A,B,P,2,"sentado",PRI,[],
   "Mancuernas sobre las rodillas y puntas de los pies en un disco o escalón."),
 # ---------- Abdomen ----------
 E("crunch-polea-alta","Crunch en polea alta de rodillas",["Crunch con cuerda","Cable crunch"],"polea","abdomen",["oblicuos"],"core",A,B,P,2.5,"de_rodillas",PRI,["lumbar"],
   "Enrolla la columna llevando el pecho hacia la pelvis. No tires con los brazos."),
 E("crunch-suelo-mancuerna","Crunch en el suelo con mancuerna",["Crunch con peso"],"mancuernas","abdomen",["oblicuos"],"core",A,B,P,2,"acostado",PRI,[],
   "Mancuerna sobre el pecho. Sube despacio y baja controlado."),
 E("dead-bug","Dead bug",["Bicho muerto"],"peso_corporal","abdomen",["oblicuos"],"core",A,ALT,PC,None,"acostado",PRI,[],
   "Zona lumbar pegada al suelo todo el tiempo. Estira brazo y pierna contrarios despacio."),
 E("elevaciones-piernas-silla-romana","Elevaciones de piernas en silla romana",["Elevaciones en paralelas","Captain's chair"],"peso_corporal","abdomen",["oblicuos"],"core",A,B,PC,None,"colgado",PRI,[],
   "Antebrazos apoyados. Sube la pelvis, no solo las piernas."),
 E("crunch-banco-declinado","Crunch en banco declinado con mancuerna",["Abdominales declinados"],"mancuernas","abdomen",["oblicuos"],"core",A,B,P,2,"acostado",INT,["lumbar"],
   "Mancuerna o disco en el pecho. Baja controlado, sin tirar del cuello."),
 E("elevaciones-piernas-colgado","Elevaciones de piernas colgado",["Hanging leg raise","Elevaciones colgado en barra"],"peso_corporal","abdomen",["oblicuos","antebrazo"],"core",A,B,PC,None,"colgado",INT,["hombro"],
   "Sin balanceo. Si es difícil, empieza con las rodillas dobladas."),
]

# =====================================================================
# AMPLIACIÓN — Tanda 1: pecho y espalda (2026-11-29)
# Referencia: free-exercise-db (dominio público, Unlicense). Los textos
# son propios, en español; no se usan sus imágenes.
# =====================================================================
FDB = "free-exercise-db (dominio público, Unlicense): "
PROPIO = "Contenido propio"
def EA(fuente, *a):
    e = E(*a); e["fuente"] = fuente; return e

EX += [
 # ---------- Pecho ----------
 EA(FDB+"Pushups","flexiones","Flexiones",["Lagartijas","Push-ups","Planchas"],"peso_corporal","pecho",["triceps","hombro_frontal","abdomen"],"empuje_horizontal",C,B,PC,None,"apoyo_manos",PRI,["muneca","hombro"],
   "Cuerpo recto de la cabeza a los talones. Baja hasta que el pecho casi toque el suelo, con los codos a unos 45°."),
 EA(FDB+"Incline Push-Up","flexiones-inclinadas","Flexiones inclinadas (manos en banco)",["Flexiones con manos elevadas","Incline push-up"],"peso_corporal","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,PC,None,"apoyo_manos",PRI,["muneca"],
   "Manos sobre un banco o la barra del Smith. Cuanto más alto el apoyo, más fácil: ideal para empezar."),
 EA(FDB+"Push-Ups With Feet Elevated","flexiones-pies-elevados","Flexiones con pies elevados",["Flexiones declinadas","Decline push-up"],"peso_corporal","pecho",["hombro_frontal","triceps"],"empuje_horizontal",C,B,PC,None,"apoyo_manos",INT,["muneca","hombro"],
   "Pies sobre un banco y manos en el suelo. Carga más la parte alta del pecho y el hombro frontal."),
 EA(FDB+"Barbell Incline Bench Press - Medium Grip","press-inclinado-barra","Press inclinado con barra",["Press inclinado","Incline bench press"],"barra","pecho",["hombro_frontal","triceps"],"empuje_horizontal",C,B,P,2.5,"inclinado",INT,["hombro","muneca"],
   "Banco a 30°. Baja la barra a la parte alta del pecho. Solo: usa los topes de seguridad o elige mancuernas."),
 EA(FDB+"Smith Machine Bench Press","press-banca-smith","Press de banca en máquina Smith",["Press plano en multipower","Smith bench press"],"smith","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,2.5,"acostado",PRI,["hombro"],
   "Coloca el banco para que la barra baje a la mitad del pecho. Ajusta los topes un poco por encima del pecho."),
 EA(FDB+"Decline Dumbbell Bench Press","press-declinado-mancuernas","Press declinado con mancuernas",["Press declinado","Decline dumbbell press"],"mancuernas","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,2,"acostado",INT,["hombro"],
   "Banco ligeramente declinado y piernas sujetas. Trabaja la parte baja del pecho; baja controlado."),
 EA(FDB+"Leverage Chest Press","press-pecho-maquina-discos","Press de pecho en máquina de discos",["Hammer chest press","Press convergente"],"maquina_discos","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,5,"sentado",PRI,["hombro"],
   "Cada brazo se mueve por separado: empuja parejo con los dos. Ajusta el asiento a la altura del pecho medio."),
 EA(FDB+"Leverage Incline Chest Press","press-inclinado-maquina-discos","Press inclinado en máquina de discos",["Hammer incline press"],"maquina_discos","pecho",["hombro_frontal","triceps"],"empuje_horizontal",C,B,P,5,"sentado",PRI,["hombro"],
   "Trayectoria hacia arriba y adelante. Espalda pegada al respaldo, sin arquear de más."),
 EA(PROPIO,"press-supino-maquina-discos","Press de pecho acostado en máquina de discos",["Supine press","Hammer supine press","Press supino en máquina","Press acostado en máquina"],"maquina_discos","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,5,"acostado",PRI,["hombro"],
   "Acostado con la espalda apoyada, como un press de banca guiado. Pies firmes, omóplatos juntos y baja hasta sentir el estiramiento del pecho sin despegar los hombros del respaldo."),
 EA(FDB+"Standing Cable Chest Press","press-pecho-polea-de-pie","Press de pecho en polea de pie",["Cable chest press"],"polea","pecho",["triceps","hombro_frontal","abdomen"],"empuje_horizontal",C,B,P,2.5,"de_pie",PRI,["hombro"],
   "Un pie adelante y el abdomen firme. Empuja las manijas al frente y júntalas al final, sin arquear la espalda."),
 EA(FDB+"One Arm Dumbbell Bench Press","press-mancuerna-un-brazo","Press con mancuerna a un brazo en banco",["Press unilateral con mancuerna"],"mancuernas","pecho",["triceps","hombro_frontal","oblicuos"],"empuje_horizontal",C,U,P,2,"acostado",INT,["hombro"],
   "Sujeta el banco con la mano libre si lo necesitas. El cuerpo no debe girar: el abdomen trabaja para evitarlo."),
 EA(FDB+"Alternating Floor Press","press-suelo-mancuernas","Press en el suelo con mancuernas",["Floor press"],"mancuernas","pecho",["triceps","hombro_frontal"],"empuje_horizontal",C,B,P,2,"acostado",PRI,[],
   "Acostado en el suelo, baja hasta que los codos toquen el piso. El rango corto es más amable con los hombros."),
 EA(FDB+"Incline Dumbbell Flyes","aperturas-inclinadas-mancuernas","Aperturas inclinadas con mancuernas",["Incline fly","Aperturas en banco inclinado"],"mancuernas","pecho",["hombro_frontal"],"aislamiento",A,B,P,2,"inclinado",PRI,["hombro"],
   "Banco a 30°. Codos ligeramente flexionados y fijos; abre hasta sentir el estiramiento de la parte alta del pecho."),
 EA(FDB+"Flat Bench Cable Flyes","aperturas-polea-banco","Aperturas en polea en banco plano",["Cable fly en banco"],"polea","pecho",["hombro_frontal"],"aislamiento",A,B,P,2.5,"acostado",INT,["hombro"],
   "Banco entre dos poleas bajas. La polea mantiene la tensión arriba, donde la mancuerna no la tiene."),
 EA(FDB+"Low Cable Crossover","cruces-polea-baja","Cruces en polea baja",["Low cable crossover","Cruces de abajo hacia arriba"],"polea","pecho",["hombro_frontal"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["hombro"],
   "Poleas abajo. Sube las manos en arco hasta la altura del pecho: trabaja la parte alta."),
 EA(FDB+"Dips - Chest Version","fondos-paralelas","Fondos en paralelas",["Dips","Fondos"],"peso_corporal","pecho",["triceps","hombro_frontal"],"empuje_vertical",C,B,LAS,2.5,"colgado",INT,["hombro","codo"],
   "Torso inclinado hacia delante para cargar el pecho. Baja hasta que el hombro quede a la altura del codo, no más. Si te molesta el hombro, usa la versión asistida."),
 # ---------- Dorsal ----------
 EA(FDB+"Pullups","dominadas","Dominadas",["Pull-ups","Barra fija"],"peso_corporal","dorsal",["biceps","espalda_media"],"tiron_vertical",C,B,LAS,2.5,"colgado",INT,["hombro","codo"],
   "Agarre algo más ancho que los hombros. Cuelga estirado y sube hasta pasar la barbilla de la barra, sin balanceo."),
 EA(FDB+"Chin-Up","dominadas-supinas","Dominadas supinas",["Chin-ups","Dominadas con palmas hacia ti"],"peso_corporal","dorsal",["biceps","espalda_media"],"tiron_vertical",C,B,LAS,2.5,"colgado",INT,["codo"],
   "Palmas hacia ti, agarre al ancho de hombros. Trabaja más el bíceps que la dominada normal."),
 EA(FDB+"Underhand Cable Pulldowns","jalon-supino","Jalón con agarre supino",["Jalón invertido","Underhand pulldown"],"polea","dorsal",["biceps","espalda_media"],"tiron_vertical",C,B,P,2.5,"sentado",PRI,["codo"],
   "Palmas hacia ti, al ancho de hombros. Lleva la barra al pecho alto con los codos pegados al cuerpo."),
 EA(FDB+"One Arm Lat Pulldown","jalon-una-mano","Jalón a una mano en polea",["Jalón unilateral"],"polea","dorsal",["biceps","espalda_media"],"tiron_vertical",C,U,P,2.5,"sentado",PRI,[],
   "Estira bien el brazo arriba y tira con el codo hacia la cadera. Permite corregir diferencias entre lados."),
 EA(FDB+"Straight-Arm Pulldown","jalon-brazos-rectos","Jalón con brazos rectos en polea",["Pullover en polea","Straight-arm pulldown","Jalón al muslo"],"polea","dorsal",["triceps","abdomen"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["hombro"],
   "Con barra o cuerda, brazos casi rectos. Lleva las manos de arriba hasta los muslos usando solo el dorsal."),
 # ---------- Espalda media ----------
 EA(FDB+"Bent Over Two-Dumbbell Row","remo-mancuernas-inclinado","Remo con dos mancuernas inclinado",["Remo inclinado con mancuernas"],"mancuernas","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,2,"inclinado",PRI,["lumbar"],
   "Torso inclinado unos 45° con la espalda recta. Tira de las dos mancuernas hacia la cintura."),
 EA(FDB+"Reverse Grip Bent-Over Rows","remo-barra-supino","Remo con barra agarre supino",["Remo Yates","Remo invertido con barra"],"barra","dorsal",["espalda_media","biceps","lumbar"],"tiron_horizontal",C,B,P,2.5,"inclinado",INT,["lumbar","codo"],
   "Palmas hacia arriba y torso algo más erguido que en el remo normal. Lleva la barra al ombligo."),
 EA(FDB+"Seated One-arm Cable Pulley Rows","remo-polea-una-mano","Remo en polea a una mano",["Remo unilateral en polea"],"polea","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,U,P,2.5,"sentado",PRI,[],
   "Deja que el hombro se estire hacia delante y luego tira con el codo pegado al cuerpo, sin girar el torso."),
 EA(FDB+"Leverage High Row","remo-alto-maquina","Remo alto en máquina",["High row","Remo alto hammer"],"maquina_discos","dorsal",["espalda_media","biceps"],"tiron_vertical",C,B,P,5,"sentado",PRI,[],
   "Tira de arriba hacia abajo y atrás, entre un jalón y un remo. Pecho apoyado y hombros abajo."),
 EA(FDB+"Leverage Iso Row","remo-maquina-discos","Remo con apoyo en el pecho en máquina de discos",["Remo en máquina de discos","Remo hammer","Iso row","Chest supported row plate loaded"],"maquina_discos","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,5,"sentado",PRI,[],
   "Cada brazo se mueve por separado: puedes hacerlo a una mano. Aprieta la espalda 1 segundo atrás."),
 EA(FDB+"Lying T-Bar Row","remo-inclinado-maquina-discos","Remo inclinado con apoyo en el pecho en máquina de discos",["Remo en T con apoyo en el pecho","Remo en T inclinado","Chest supported T-bar row","Lying T-bar row","Incline lever row"],"maquina_discos","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,P,5,"boca_abajo",PRI,[],
   "Pecho apoyado en el cojín todo el recorrido y pies firmes atrás. Lleva los codos hacia atrás pegados al cuerpo, aprieta la espalda 1 segundo arriba y baja con control hasta estirar los brazos."),
 EA(FDB+"One-Arm Long Bar Row","remo-landmine-una-mano","Remo con barra en esquina a una mano",["Remo Meadows","Remo landmine"],"barra","dorsal",["espalda_media","biceps"],"tiron_horizontal",C,U,P,2.5,"inclinado",INT,["lumbar"],
   "Barra apoyada en una esquina o landmine. De lado a la barra, tira del extremo hacia la cadera con la espalda plana."),
 EA(FDB+"Suspended Row","remo-trx","Remo con correas (TRX)",["Remo en suspensión","Remo TRX"],"otro","espalda_media",["dorsal","hombro_posterior","biceps"],"tiron_horizontal",C,B,PC,None,"de_pie",PRI,[],
   "Cuerpo recto inclinado hacia atrás. Cuanto más horizontal, más difícil. Junta las escápulas al subir."),
 # ---------- Trapecio ----------
 EA(FDB+"Dumbbell Shrug","encogimientos-mancuernas","Encogimientos con mancuernas",["Shrugs","Encogimientos de hombros"],"mancuernas","trapecio",["antebrazo"],"aislamiento",A,B,P,2,"de_pie",PRI,[],
   "Sube los hombros hacia las orejas sin girarlos y aguanta 1 segundo arriba. Brazos relajados."),
 EA(FDB+"Barbell Shrug","encogimientos-barra","Encogimientos con barra",["Barbell shrug"],"barra","trapecio",["antebrazo"],"aislamiento",A,B,P,2.5,"de_pie",PRI,[],
   "Barra frente a los muslos, agarre al ancho de hombros. Sube y baja recto, sin rodar los hombros."),
 EA(FDB+"Leverage Shrug","encogimientos-maquina","Encogimientos en máquina",["Shrug machine"],"maquina_discos","trapecio",[],"aislamiento",A,B,P,5,"de_pie",PRI,[],
   "Permite cargar pesado sin preocuparte del agarre. Pausa arriba y baja controlado."),
 # ---------- Cadena posterior y lumbar ----------
 EA(FDB+"Barbell Deadlift","peso-muerto-barra","Peso muerto con barra",["Peso muerto convencional","Deadlift"],"barra","gluteos",["isquios","lumbar","espalda_media","trapecio","cuadriceps","antebrazo"],"bisagra",C,B,P,2.5,"de_pie",INT,["lumbar"],
   "Barra pegada a las piernas y espalda neutra. Empuja el suelo con las piernas y extiende la cadera. Aprende la técnica con poco peso."),
 EA(FDB+"Stiff Leg Barbell Good Morning","buenos-dias-barra","Buenos días con barra",["Good morning"],"barra","isquios",["gluteos","lumbar"],"bisagra",C,B,P,2.5,"de_pie",INT,["lumbar"],
   "Barra en la espalda alta, rodillas apenas flexionadas. Lleva la cadera atrás con la espalda recta. Peso moderado."),
 EA(PROPIO,"superman","Extensiones lumbares en el suelo (superman)",["Superman","Extensión lumbar en el suelo"],"peso_corporal","lumbar",["gluteos","espalda_media"],"core",A,B,PC,None,"boca_abajo",PRI,[],
   "Boca abajo, levanta a la vez brazos y piernas unos centímetros y aguanta 2 segundos. Movimiento suave, sin forzar."),
]

# =====================================================================
# AMPLIACIÓN — Tanda 2: hombros, bíceps, tríceps y antebrazo (2026-11-29)
# =====================================================================
EX += [
 # ---------- Hombro frontal ----------
 EA(FDB+"Standing Military Press","press-militar-barra-de-pie","Press militar de pie con barra",["Press militar","Overhead press","Press por encima de la cabeza"],"barra","hombro_frontal",["hombro_lateral","triceps","abdomen"],"empuje_vertical",C,B,P,2.5,"de_pie",INT,["hombro","lumbar"],
   "Glúteos y abdomen firmes para no arquear la espalda. Sube la barra en línea recta y mete la cabeza al pasar."),
 EA(FDB+"Seated Barbell Military Press","press-militar-barra-sentado","Press militar sentado con barra",["Press militar sentado"],"barra","hombro_frontal",["hombro_lateral","triceps"],"empuje_vertical",C,B,P,2.5,"sentado",INT,["hombro"],
   "Banco con respaldo casi vertical, en un rack. Baja la barra hasta la barbilla y empuja sin separar la espalda."),
 EA(FDB+"Arnold Dumbbell Press","press-arnold","Press Arnold",["Arnold press"],"mancuernas","hombro_frontal",["hombro_lateral","triceps"],"empuje_vertical",C,B,P,2,"sentado",INT,["hombro"],
   "Empieza con las palmas hacia ti y gíralas hacia delante mientras subes. Movimiento fluido y sin rebote."),
 EA(FDB+"Standing Dumbbell Press","press-hombros-mancuernas-de-pie","Press de hombros de pie con mancuernas",["Press de hombros de pie"],"mancuernas","hombro_frontal",["hombro_lateral","triceps","abdomen"],"empuje_vertical",C,B,P,2,"de_pie",PRI,["hombro","lumbar"],
   "Abdomen firme y rodillas suaves. Sube las mancuernas sin echar la cadera hacia delante."),
 EA(FDB+"Smith Machine Overhead Shoulder Press","press-hombros-smith","Press de hombros en máquina Smith",["Press militar en multipower"],"smith","hombro_frontal",["hombro_lateral","triceps"],"empuje_vertical",C,B,P,2.5,"sentado",PRI,["hombro"],
   "Coloca el banco para que la barra baje por delante de la cara. Topes de seguridad a la altura de la barbilla."),
 EA(FDB+"Leverage Shoulder Press","press-hombros-maquina-discos","Press de hombros en máquina de discos",["Hammer shoulder press"],"maquina_discos","hombro_frontal",["hombro_lateral","triceps"],"empuje_vertical",C,B,P,5,"sentado",PRI,["hombro"],
   "Cada brazo se mueve por separado: empuja parejo. Asiento a una altura en la que las manijas queden a nivel de los hombros."),
 EA(FDB+"Front Dumbbell Raise","elevaciones-frontales-mancuernas","Elevaciones frontales con mancuernas",["Elevaciones frontales","Front raise"],"mancuernas","hombro_frontal",["pecho"],"aislamiento",A,ALT,P,1,"de_pie",PRI,["hombro"],
   "Sube al frente hasta la altura de los ojos, sin balanceo. El hombro frontal ya trabaja en los press: suele bastar con poco volumen."),
 EA(FDB+"Front Cable Raise","elevacion-frontal-polea","Elevación frontal en polea",["Front raise en polea"],"polea","hombro_frontal",["pecho"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["hombro"],
   "De espaldas a la polea baja, con barra o cuerda entre las piernas. Sube al frente hasta la altura de los hombros."),
 EA(FDB+"Front Plate Raise","elevacion-frontal-disco","Elevación frontal con disco",["Front plate raise"],"otro","hombro_frontal",["pecho"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["hombro"],
   "Sujeta un disco con las dos manos y súbelo hasta la altura de los ojos con los brazos casi rectos."),
 # ---------- Hombro lateral ----------
 EA(FDB+"Seated Side Lateral Raise","elevaciones-laterales-sentado","Elevaciones laterales sentado",["Vuelos laterales sentado"],"mancuernas","hombro_lateral",["trapecio"],"aislamiento",A,B,P,1,"sentado",PRI,["hombro"],
   "Sentado se elimina el impulso del cuerpo. Sube hasta la altura de los hombros con los codos un poco flexionados."),
 EA(FDB+"One-Arm Incline Lateral Raise","elevacion-lateral-inclinada","Elevación lateral inclinada a un brazo",["Elevación lateral apoyado en banco","Lean-away lateral raise"],"mancuernas","hombro_lateral",[],"aislamiento",A,U,P,1,"inclinado",PRI,["hombro"],
   "De lado sobre un banco inclinado o sujeto a un poste y echado hacia fuera. El hombro trabaja más estirado."),
 EA(FDB+"Upright Barbell Row","remo-menton-barra","Remo al mentón con barra (agarre ancho)",["Remo al cuello","Upright row"],"barra","hombro_lateral",["trapecio","biceps"],"tiron_vertical",C,B,P,2.5,"de_pie",INT,["hombro","muneca"],
   "Agarre más ancho que los hombros y sube solo hasta la altura del pecho, con los codos por delante. Si molesta el hombro, cambia a elevaciones laterales."),
 # ---------- Hombro posterior y salud del hombro ----------
 EA(FDB+"Cable Rear Delt Fly","pajaros-polea","Pájaros en polea (cruce inverso)",["Cruce inverso en polea","Cable rear delt fly"],"polea","hombro_posterior",["espalda_media","trapecio"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["hombro"],
   "Poleas a la altura de los hombros, cables cruzados. Abre los brazos hacia atrás sin encoger los hombros."),
 EA(FDB+"Band Pull Apart","separacion-banda","Separación de banda (band pull apart)",["Band pull apart","Aperturas con banda"],"banda","hombro_posterior",["espalda_media","trapecio"],"aislamiento",A,B,PC,None,"de_pie",PRI,[],
   "Brazos estirados al frente; separa la banda hasta que toque el pecho juntando las escápulas. Buen calentamiento para el hombro."),
 EA(FDB+"External Rotation with Cable","rotacion-externa-polea","Rotación externa en polea",["Rotación externa de hombro","Manguito rotador"],"polea","hombro_posterior",[],"aislamiento",A,U,P,1,"de_pie",PRI,[],
   "Codo pegado al costado y doblado a 90°. Gira el antebrazo hacia fuera despacio, con poco peso. Cuida el manguito rotador."),
 # ---------- Bíceps ----------
 EA(FDB+"Barbell Curl","curl-barra","Curl con barra recta",["Curl con barra","Barbell curl"],"barra","biceps",["antebrazo"],"aislamiento",A,B,P,2.5,"de_pie",PRI,["muneca"],
   "Codos quietos a los lados y sin balancear el torso. Si te molestan las muñecas, usa la barra Z."),
 EA(FDB+"Standing Biceps Cable Curl","curl-polea","Curl en polea con barra",["Curl en polea baja","Cable curl"],"polea","biceps",["antebrazo"],"aislamiento",A,B,P,2.5,"de_pie",PRI,[],
   "La polea mantiene la tensión en todo el recorrido. Sube sin adelantar los codos y baja lento."),
 EA(FDB+"Concentration Curls","curl-concentrado","Curl concentrado",["Concentration curl"],"mancuernas","biceps",[],"aislamiento",A,U,P,2,"sentado",PRI,[],
   "Sentado, con el codo apoyado en la cara interna del muslo. Sube despacio y aprieta arriba."),
 EA(FDB+"Preacher Curl","curl-predicador-barra-z","Curl predicador con barra Z",["Curl Scott con barra","Preacher curl"],"barra_z","biceps",["antebrazo"],"aislamiento",A,B,P,2.5,"sentado",PRI,["codo"],
   "Axilas pegadas al borde del banco. Baja hasta casi estirar el brazo, sin rebotar abajo."),
 EA(FDB+"One Arm Dumbbell Preacher Curl","curl-predicador-mancuerna","Curl predicador con mancuerna a un brazo",["Curl Scott a una mano"],"mancuernas","biceps",["antebrazo"],"aislamiento",A,U,P,2,"sentado",PRI,["codo"],
   "Brazo apoyado en el banco predicador. Permite concentrarse en un lado y corregir diferencias."),
 EA(FDB+"Spider Curl","curl-arana","Curl araña",["Spider curl","Curl en banco inclinado boca abajo"],"barra_z","biceps",[],"aislamiento",A,B,P,2.5,"boca_abajo",PRI,[],
   "Boca abajo sobre un banco inclinado, brazos colgando rectos. Sube sin mover los codos: el bíceps trabaja acortado."),
 EA(FDB+"Zottman Curl","curl-zottman","Curl Zottman",["Zottman curl"],"mancuernas","biceps",["antebrazo"],"aislamiento",A,B,P,2,"de_pie",INT,["muneca"],
   "Sube con las palmas hacia arriba, gíralas hacia abajo arriba y baja lento así. Trabaja bíceps y antebrazo."),
 EA(FDB+"Cross Body Hammer Curl","curl-martillo-cruzado","Curl martillo cruzado",["Cross body hammer curl"],"mancuernas","biceps",["antebrazo"],"aislamiento",A,ALT,P,2,"de_pie",PRI,[],
   "Palma hacia dentro; lleva la mancuerna en diagonal hacia el hombro contrario."),
 EA(FDB+"High Cable Curls","curl-polea-alta","Curl en polea alta (doble bíceps)",["Curl de pose en polea"],"polea","biceps",[],"aislamiento",A,B,P,2.5,"de_pie",INT,["hombro"],
   "Entre dos poleas altas, brazos abiertos a la altura de los hombros. Lleva las manos hacia la cabeza."),
 # ---------- Tríceps ----------
 EA(FDB+"Triceps Pushdown - Rope Attachment","extension-triceps-polea-cuerda","Extensión de tríceps en polea con cuerda",["Jalón de tríceps con cuerda","Rope pushdown"],"polea","triceps",[],"aislamiento",A,B,P,2.5,"de_pie",PRI,["codo"],
   "Codos pegados al cuerpo. Abajo, separa las puntas de la cuerda hacia los lados para terminar el movimiento."),
 EA(FDB+"Reverse Grip Triceps Pushdown","extension-triceps-polea-supino","Extensión de tríceps en polea, agarre supino",["Jalón de tríceps invertido"],"polea","triceps",[],"aislamiento",A,B,P,2.5,"de_pie",PRI,["codo","muneca"],
   "Palmas hacia arriba y codos quietos. Usa menos peso que con el agarre normal."),
 EA(FDB+"Cable One Arm Tricep Extension","extension-triceps-polea-una-mano","Extensión de tríceps en polea a una mano",["Jalón de tríceps unilateral"],"polea","triceps",[],"aislamiento",A,U,P,2.5,"de_pie",PRI,["codo"],
   "Con manija o sin accesorio. Brazo pegado al cuerpo; estira por completo abajo."),
 EA(FDB+"Tricep Dumbbell Kickback","patada-triceps","Patada de tríceps con mancuerna",["Kickback","Patada de tríceps"],"mancuernas","triceps",[],"aislamiento",A,U,P,1,"inclinado",PRI,[],
   "Torso inclinado y brazo pegado al cuerpo, paralelo al suelo. Estira el codo atrás y aprieta 1 segundo."),
 EA(FDB+"Close-Grip Barbell Bench Press","press-banca-agarre-cerrado","Press de banca agarre cerrado",["Press cerrado","Close grip bench press"],"barra","triceps",["pecho","hombro_frontal"],"empuje_horizontal",C,B,P,2.5,"acostado",INT,["muneca","codo"],
   "Manos al ancho de los hombros, no más juntas. Codos cerca del cuerpo al bajar. Solo: con barras de seguridad."),
 EA(FDB+"Dips - Triceps Version","fondos-triceps","Fondos en paralelas para tríceps",["Fondos de tríceps"],"peso_corporal","triceps",["pecho","hombro_frontal"],"empuje_vertical",C,B,LAS,2.5,"colgado",INT,["hombro","codo"],
   "Torso vertical y codos hacia atrás para cargar el tríceps. Baja solo hasta que el codo forme 90°."),
 EA(FDB+"Dip Machine","fondos-maquina","Fondos en máquina sentado",["Máquina de fondos","Seated dip machine"],"maquina_selector","triceps",["pecho"],"empuje_vertical",C,B,P,5,"sentado",PRI,["hombro"],
   "Empuja las manijas hacia abajo hasta estirar los brazos, con la espalda pegada al respaldo."),
 EA(FDB+"Machine Triceps Extension","extension-triceps-maquina","Extensión de tríceps en máquina",["Tríceps en máquina"],"maquina_selector","triceps",[],"aislamiento",A,B,P,5,"sentado",PRI,["codo"],
   "Codos apoyados y alineados con el eje de la máquina. Estira por completo y vuelve controlado."),
 EA(FDB+"Push-Ups - Close Triceps Position","flexiones-cerradas","Flexiones cerradas (diamante)",["Flexiones diamante","Close grip push-up"],"peso_corporal","triceps",["pecho","hombro_frontal"],"empuje_horizontal",C,B,PC,None,"apoyo_manos",INT,["muneca","codo"],
   "Manos juntas bajo el pecho y codos pegados al cuerpo. Si es difícil, apoya las rodillas o las manos en un banco."),
 # ---------- Antebrazo y agarre ----------
 EA(FDB+"Seated Dumbbell Palms-Up Wrist Curl","curl-muneca-mancuernas","Curl de muñeca con mancuernas",["Flexión de muñeca","Wrist curl"],"mancuernas","antebrazo",[],"aislamiento",A,B,P,1,"sentado",PRI,["muneca"],
   "Antebrazos sobre los muslos, palmas hacia arriba. Sube y baja solo la muñeca, con rango completo."),
 EA(FDB+"Seated Dumbbell Palms-Down Wrist Curl","curl-muneca-invertido","Curl de muñeca invertido con mancuernas",["Extensión de muñeca","Reverse wrist curl"],"mancuernas","antebrazo",[],"aislamiento",A,B,P,1,"sentado",PRI,["muneca"],
   "Palmas hacia abajo y peso ligero. Sube el dorso de la mano y baja lento."),
 EA(FDB+"Wrist Roller","rodillo-muneca","Rodillo de muñeca",["Wrist roller","Enrollador"],"otro","antebrazo",["hombro_frontal"],"aislamiento",A,B,P,1.25,"de_pie",PRI,["muneca"],
   "Brazos al frente; enrolla la cuerda girando las muñecas hasta subir el disco y desenrolla despacio."),
 EA(FDB+"Farmer's Walk","caminata-granjero","Caminata del granjero",["Farmer walk","Paseo del granjero"],"mancuernas","antebrazo",["trapecio","abdomen","gluteos"],"core",C,B,P,2,"de_pie",PRI,[],
   "Una mancuerna pesada en cada mano, hombros abajo y cuerpo erguido. Camina 20–40 m con pasos cortos."),
]

# =====================================================================
# AMPLIACIÓN — Tanda 3: piernas, glúteos, gemelos y core (2026-11-29)
# =====================================================================
T = "tiempo"
EX += [
 # ---------- Cuádriceps ----------
 EA(FDB+"Smith Machine Squat","sentadilla-smith","Sentadilla en máquina Smith",["Sentadilla en multipower"],"smith","cuadriceps",["gluteos","aductores"],"sentadilla",C,B,P,2.5,"de_pie",PRI,["rodilla"],
   "Pies un poco por delante de la barra. Baja hasta que el muslo quede paralelo, con la espalda recta. Topes de seguridad puestos."),
 EA(FDB+"Front Barbell Squat","sentadilla-frontal-barra","Sentadilla frontal con barra",["Front squat","Sentadilla frontal"],"barra","cuadriceps",["gluteos","abdomen"],"sentadilla",C,B,P,2.5,"de_pie","avanzado",["rodilla","muneca"],
   "Barra apoyada en la parte delantera de los hombros y codos altos. Torso muy erguido. Exige movilidad: aprende con poco peso."),
 EA(FDB+"Bodyweight Squat","sentadilla-peso-corporal","Sentadilla con peso corporal",["Sentadilla libre sin peso","Air squat"],"peso_corporal","cuadriceps",["gluteos"],"sentadilla",C,B,PC,None,"de_pie",PRI,["rodilla"],
   "Pies al ancho de los hombros y brazos al frente. Baja como si te sentaras en una silla, con el peso en los talones."),
 EA(FDB+"Dumbbell Lunges","zancadas-mancuernas","Zancadas con mancuernas",["Estocadas","Zancadas caminando","Lunges"],"mancuernas","cuadriceps",["gluteos","aductores"],"zancada",C,ALT,P,2,"de_pie",PRI,["rodilla"],
   "Paso largo al frente y rodilla de atrás casi al suelo. Puedes hacerlas en el sitio o caminando."),
 EA(FDB+"Split Squat with Dumbbells","sentadilla-split-mancuernas","Sentadilla split con mancuernas",["Zancada estática","Split squat"],"mancuernas","cuadriceps",["gluteos"],"zancada",C,U,P,2,"de_pie",PRI,["rodilla"],
   "Pies separados como en una zancada, sin moverlos. Baja y sube en vertical. Más fácil que la búlgara."),
 EA(FDB+"Smith Single-Leg Split Squat","sentadilla-bulgara-smith","Sentadilla búlgara en máquina Smith",["Búlgara en multipower"],"smith","cuadriceps",["gluteos"],"zancada",C,U,P,2.5,"de_pie",INT,["rodilla"],
   "Pie de atrás sobre un banco. La barra guiada da estabilidad para cargar más peso."),
 EA(FDB+"Single-Leg Leg Extension","extension-cuadriceps-una-pierna","Extensión de cuádriceps a una pierna",["Leg extension unilateral"],"maquina_selector","cuadriceps",[],"aislamiento",A,U,P,5,"sentado",PRI,["rodilla"],
   "Igual que la extensión normal, pero de a una pierna. Sirve para igualar los dos lados."),
 EA(FDB+"Plie Dumbbell Squat","sentadilla-sumo-mancuerna","Sentadilla sumo con mancuerna",["Sentadilla plié","Sumo squat"],"mancuernas","aductores",["cuadriceps","gluteos"],"sentadilla",C,B,P,2,"de_pie",PRI,["rodilla","cadera"],
   "Pies muy separados y puntas hacia fuera. Mancuerna colgando entre las piernas; rodillas en la dirección de los pies."),
 EA(FDB+"Trap Bar Deadlift","peso-muerto-barra-hexagonal","Peso muerto con barra hexagonal",["Trap bar deadlift","Peso muerto hex"],"otro","cuadriceps",["gluteos","isquios","lumbar","trapecio"],"bisagra",C,B,P,2.5,"de_pie",INT,["lumbar"],
   "Te colocas dentro de la barra: carga la espalda menos que el peso muerto normal. Empuja el suelo y sube recto."),
 # ---------- Isquios ----------
 EA(FDB+"Standing Leg Curl","curl-femoral-de-pie","Curl femoral de pie a una pierna",["Femoral de pie"],"maquina_selector","isquios",["gemelos"],"aislamiento",A,U,P,5,"de_pie",PRI,["rodilla"],
   "Cadera pegada a la almohadilla. Sube el talón hacia el glúteo y baja lento."),
 EA(FDB+"Smith Machine Stiff-Legged Deadlift","peso-muerto-rumano-smith","Peso muerto rumano en máquina Smith",["RDL en multipower"],"smith","isquios",["gluteos","lumbar"],"bisagra",C,B,P,2.5,"de_pie",PRI,["lumbar"],
   "La barra guiada ayuda a aprender la bisagra. Cadera atrás y espalda recta; para cuando sientas el estiramiento."),
 EA(FDB+"Sumo Deadlift","peso-muerto-sumo","Peso muerto sumo",["Sumo deadlift"],"barra","gluteos",["isquios","aductores","cuadriceps","lumbar"],"bisagra",C,B,P,2.5,"de_pie",INT,["lumbar","cadera"],
   "Pies muy separados y manos por dentro de las rodillas. Torso más erguido que en el peso muerto normal."),
 EA(FDB+"Pull Through","pull-through-polea","Pull through en polea",["Tirón entre piernas","Cable pull through"],"polea","gluteos",["isquios"],"empuje_cadera",C,B,P,2.5,"de_pie",PRI,[],
   "De espaldas a la polea baja, con cuerda entre las piernas. Lleva la cadera atrás y extiéndela apretando los glúteos."),
 # ---------- Glúteos, abductores y aductores ----------
 EA(FDB+"Barbell Glute Bridge","puente-gluteo-barra","Puente de glúteo con barra",["Glute bridge"],"barra","gluteos",["isquios"],"empuje_cadera",C,B,P,2.5,"acostado",PRI,[],
   "Espalda en el suelo y barra sobre la cadera, con almohadilla. Sube la cadera y aprieta 1 segundo. Rango más corto que el hip thrust."),
 EA(FDB+"Single Leg Glute Bridge","puente-gluteo-una-pierna","Puente de glúteo a una pierna",["Glute bridge unilateral"],"peso_corporal","gluteos",["isquios"],"empuje_cadera",C,U,PC,None,"acostado",PRI,[],
   "Una pierna estirada en el aire. Empuja con el talón de la otra y sube la cadera sin girarla."),
 EA(FDB+"Butt Lift (Bridge)","puente-gluteo","Puente de glúteo en el suelo",["Elevación de cadera","Bridge"],"peso_corporal","gluteos",["isquios"],"empuje_cadera",C,B,PC,None,"acostado",PRI,[],
   "Rodillas dobladas y pies cerca de la cadera. Sube la cadera hasta alinear rodillas, cadera y hombros."),
 EA(FDB+"One-Legged Cable Kickback","patada-gluteo-polea","Patada de glúteo en polea",["Kickback en polea","Patada trasera"],"polea","gluteos",["isquios"],"aislamiento",A,U,P,2.5,"de_pie",PRI,[],
   "Tobillera en la polea baja. Lleva la pierna atrás sin arquear la espalda y aprieta el glúteo arriba."),
 EA(PROPIO,"patada-gluteo-maquina","Patada de glúteo en máquina",["Máquina de glúteo","Glute kickback machine"],"maquina_selector","gluteos",["isquios"],"aislamiento",A,U,P,5,"de_pie",PRI,["lumbar"],
   "Pecho apoyado y abdomen firme. Empuja la plataforma atrás con el talón, sin arquear la zona lumbar."),
 EA(FDB+"Thigh Abductor","abduccion-maquina","Abducción de cadera en máquina",["Abductores en máquina","Máquina de abductores"],"maquina_selector","abductores",["gluteos"],"aislamiento",A,B,P,5,"sentado",PRI,["cadera"],
   "Abre las piernas contra las almohadillas y vuelve controlado. Inclinarte un poco hacia delante carga más el glúteo."),
 EA(FDB+"Thigh Adductor","aduccion-maquina","Aducción de cadera en máquina",["Aductores en máquina","Máquina de aductores"],"maquina_selector","aductores",[],"aislamiento",A,B,P,5,"sentado",PRI,["cadera"],
   "Cierra las piernas contra las almohadillas y vuelve despacio. Empieza con una apertura cómoda."),
 EA(FDB+"Monster Walk","caminata-lateral-banda","Caminata lateral con banda",["Monster walk","Pasos laterales con banda"],"banda","abductores",["gluteos"],"aislamiento",A,B,PC,None,"de_pie",PRI,[],
   "Banda alrededor de las rodillas o los tobillos, rodillas semiflexionadas. Pasos cortos de lado sin juntar los pies."),
 # ---------- Gemelos ----------
 EA(FDB+"Smith Machine Calf Raise","gemelos-smith","Gemelos en máquina Smith",["Pantorrillas en multipower"],"smith","gemelos",[],"gemelo",A,B,P,2.5,"de_pie",PRI,[],
   "Puntas de los pies sobre un disco o escalón. Baja hasta estirar bien y sube lo más alto posible."),
 EA(FDB+"Standing Dumbbell Calf Raise","gemelos-de-pie-mancuernas","Gemelos de pie con mancuernas",["Pantorrillas con mancuernas"],"mancuernas","gemelos",[],"gemelo",A,B,P,2,"de_pie",PRI,[],
   "Una mancuerna en cada mano y puntas en un escalón. Pausa abajo, estirado."),
 # ---------- Core ----------
 EA(FDB+"Plank","plancha","Plancha",["Plank","Plancha abdominal"],"peso_corporal","abdomen",["oblicuos","hombro_frontal"],"core",A,B,T,None,"apoyo_manos",PRI,[],
   "Antebrazos y puntas de los pies en el suelo, cuerpo recto. Aprieta abdomen y glúteos. Anota los segundos."),
 EA(FDB+"Side Bridge","plancha-lateral","Plancha lateral",["Side plank"],"peso_corporal","oblicuos",["abdomen","gluteos"],"core",A,U,T,None,"acostado",PRI,["hombro"],
   "De lado, apoyado en un antebrazo, cadera arriba y cuerpo recto. Si es difícil, apoya las rodillas."),
 EA(FDB+"Ab Roller","rueda-abdominal","Rueda abdominal",["Ab wheel","Rodillo abdominal"],"otro","abdomen",["dorsal","hombro_frontal"],"core",A,B,PC,None,"de_rodillas",INT,["lumbar","hombro"],
   "De rodillas, rueda hacia delante solo hasta donde puedas mantener la espalda sin arquear y vuelve con el abdomen."),
 EA(FDB+"Ab Crunch Machine","crunch-maquina","Crunch en máquina",["Máquina de abdominales"],"maquina_selector","abdomen",["oblicuos"],"core",A,B,P,5,"sentado",PRI,[],
   "Enrolla el tronco llevando el pecho hacia la pelvis. No tires con los brazos."),
 EA(FDB+"Reverse Crunch","crunch-inverso","Crunch inverso",["Reverse crunch","Elevación de pelvis"],"peso_corporal","abdomen",[],"core",A,B,PC,None,"acostado",PRI,[],
   "Rodillas dobladas en el aire. Lleva las rodillas al pecho despegando la pelvis del suelo, sin impulso."),
 EA(FDB+"Crunches","crunch","Crunch abdominal",["Abdominales","Encogimientos abdominales"],"peso_corporal","abdomen",[],"core",A,B,PC,None,"acostado",PRI,[],
   "Rodillas dobladas, manos en el pecho o junto a la cabeza sin tirar del cuello. Sube solo los hombros del suelo."),
 EA(FDB+"Pallof Press","pallof-press","Press Pallof",["Pallof press","Antirrotación en polea"],"polea","oblicuos",["abdomen"],"core",A,U,P,2.5,"de_pie",PRI,[],
   "De lado a la polea, manija en el pecho. Estira los brazos al frente sin dejar que el cuerpo gire. Trabaja ambos lados."),
 EA(FDB+"Standing Cable Wood Chop","lenador-polea","Leñador en polea",["Wood chop","Leñador"],"polea","oblicuos",["abdomen","hombro_frontal"],"core",C,U,P,2.5,"de_pie",PRI,["lumbar"],
   "Tira de la polea en diagonal de arriba hacia abajo girando el torso, con los brazos casi rectos. Pivota el pie de atrás."),
 EA(FDB+"Russian Twist","giro-ruso","Giro ruso",["Russian twist"],"peso_corporal","oblicuos",["abdomen"],"core",A,B,PC,None,"sentado",PRI,["lumbar"],
   "Sentado con el torso inclinado atrás y los pies apoyados o en el aire. Gira el tronco de lado a lado; puedes sumar un disco."),
 EA(FDB+"Dumbbell Side Bend","flexion-lateral-mancuerna","Flexión lateral con mancuerna",["Inclinaciones laterales","Side bend"],"mancuernas","oblicuos",[],"core",A,U,P,2,"de_pie",PRI,["lumbar"],
   "Una mancuerna en una mano. Inclínate de lado y vuelve usando el costado contrario. Sin girar el torso."),
 EA(FDB+"Flat Bench Lying Leg Raise","elevaciones-piernas-banco","Elevaciones de piernas acostado en banco",["Elevaciones de piernas","Leg raise"],"peso_corporal","abdomen",[],"core",A,B,PC,None,"acostado",PRI,["lumbar"],
   "Sujétate del banco y sube las piernas casi rectas. Baja despacio sin que la zona lumbar se despegue."),
 EA(FDB+"Air Bike","bicicleta-abdominal","Bicicleta abdominal",["Abdominales bicicleta","Bicycle crunch"],"peso_corporal","oblicuos",["abdomen"],"core",A,ALT,PC,None,"acostado",PRI,[],
   "Lleva el codo hacia la rodilla contraria mientras estiras la otra pierna. Despacio y controlado."),
]

# nombre en la v1.2 → id (los nombres de la v1 se conservan como alias cuando cambian)
V1 = {
 "Press de pecho en máquina":"press-pecho-maquina","Press de banca con mancuernas":"press-banca-mancuernas","Press de banca con barra":"press-banca-barra",
 "Remo en máquina con apoyo en el pecho":"remo-maquina-apoyo-pecho","Remo con mancuerna a una mano":"remo-mancuerna-una-mano","Remo con barra":"remo-barra",
 "Press de hombro en máquina":"press-hombro-maquina","Press militar sentado con mancuernas":"press-militar-mancuernas-sentado","Landmine press (barra apoyada en esquina)":"landmine-press",
 "Jalón al pecho":"jalon-pecho","Pullover con mancuerna en banco":"pullover-mancuerna","Dominadas asistidas":"dominadas-asistidas",
 "Elevaciones laterales en máquina":"elevaciones-laterales-maquina","Elevaciones laterales con mancuernas":"elevaciones-laterales-mancuernas","Elevación lateral en polea a una mano":"elevacion-lateral-polea",
 "Curl en máquina predicador (Scott)":"curl-predicador-maquina","Curl con mancuernas alterno":"curl-mancuernas-alterno","Curl con barra Z":"curl-barra-z",
 "Extensión de tríceps en polea":"extension-triceps-polea","Extensión acostado con mancuernas":"extension-acostado-mancuernas","Fondos entre bancos":"fondos-entre-bancos",
 "Sentadilla hack en máquina":"sentadilla-hack","Sentadilla goblet con mancuerna":"sentadilla-goblet","Sentadilla trasera con barra":"sentadilla-trasera-barra",
 "Hiperextensiones en banco a 45°":"hiperextensiones-45","Peso muerto rumano con mancuernas":"peso-muerto-rumano-mancuernas","Peso muerto rumano con barra":"peso-muerto-rumano-barra",
 "Prensa de piernas":"prensa-piernas","Sentadilla búlgara con mancuernas":"sentadilla-bulgara","Step-up al cajón":"step-up-cajon",
 "Curl femoral sentado":"curl-femoral-sentado","Curl femoral acostado con mancuerna":"curl-femoral-mancuerna","Curl nórdico asistido":"curl-nordico-asistido",
 "Gemelos de pie en máquina":"gemelos-de-pie-maquina","Gemelos a una pierna en escalón":"gemelos-una-pierna-escalon","Gemelos en prensa":"gemelos-prensa",
 "Crunch en polea alta de rodillas":"crunch-polea-alta","Crunch en el suelo con mancuerna":"crunch-suelo-mancuerna","Dead bug":"dead-bug",
 "Press inclinado en máquina":"press-inclinado-maquina","Press inclinado con mancuernas":"press-inclinado-mancuernas","Press inclinado en máquina Smith":"press-inclinado-smith",
 "Press plano con mancuernas":"press-banca-mancuernas","Fondos asistidos en paralelas":"fondos-asistidos-paralelas",
 "Aperturas en máquina (pec deck)":"aperturas-maquina","Aperturas con mancuernas en banco":"aperturas-mancuernas","Cruces en polea":"cruces-polea",
 "Extensión de tríceps tras nuca en polea":"extension-triceps-tras-nuca-polea","Extensión tras nuca con mancuerna a dos manos":"extension-tras-nuca-mancuerna","Press francés con barra Z":"press-frances-barra-z",
 "Jalón con agarre neutro":"jalon-agarre-neutro","Remo con mancuernas en banco inclinado":"remo-mancuernas-banco-inclinado","Remo en T (T-bar)":"remo-t",
 "Remo en polea baja":"remo-polea-baja","Remo invertido en máquina Smith":"remo-invertido-smith",
 "Pájaros en máquina (reverse pec deck)":"pajaros-maquina","Pájaros con mancuernas inclinado":"pajaros-mancuernas","Face pull en polea":"face-pull",
 "Curl en polea baja de espaldas (Bayesian)":"curl-bayesian-polea","Curl en banco inclinado con mancuernas":"curl-banco-inclinado",
 "Curl martillo en polea con cuerda":"curl-martillo-polea","Curl martillo con mancuernas":"curl-martillo-mancuernas","Curl invertido con barra Z":"curl-invertido-barra-z",
 "Zancada inversa":"zancada-inversa","Hip thrust en máquina":"hip-thrust-maquina","Hip thrust con mancuerna":"hip-thrust-mancuerna","Hip thrust con barra":"hip-thrust-barra",
 "Extensión de cuádriceps en máquina":"extension-cuadriceps","Sentadilla goblet con talones elevados":"sentadilla-goblet-talones-elevados","Sentadilla sissy asistida":"sentadilla-sissy-asistida",
 "Curl femoral acostado":"curl-femoral-acostado","Peso muerto rumano a una pierna":"peso-muerto-rumano-una-pierna","Curl femoral con fitball":"curl-femoral-fitball",
 "Gemelos sentado en máquina":"gemelos-sentado-maquina","Gemelos sentado con mancuernas":"gemelos-sentado-mancuernas",
 "Elevaciones de piernas en silla romana":"elevaciones-piernas-silla-romana","Crunch en banco declinado con mancuerna":"crunch-banco-declinado","Elevaciones de piernas colgado":"elevaciones-piernas-colgado",
}

# grupo de "Por músculo" de cada bloque (clave v1 → clave v2)
GRUPO_V1 = {"pecho":"pecho","espalda":"espalda","hombro":"hombro_frontal","lateral":"hombro_lateral","posterior":"hombro_posterior",
            "biceps":"biceps","triceps":"triceps","cuads":"cuadriceps","isquios":"isquios","gluteos":"gluteos","gemelos":"gemelos",
            "abdomen":"abdomen","lumbar":"lumbar","antebrazo":"antebrazo"}

MUSCULOS = {
 # clave: (nombre, grupo, regiones frente, regiones espalda) — regiones = ids del mapa SVG de la v1.2
 "pecho":("Pecho","pecho",["chestL","chestR"],[]),
 "dorsal":("Dorsal","espalda",[],["latL","latR"]),
 "espalda_media":("Espalda media","espalda",[],["traps","latL","latR"]),
 "trapecio":("Trapecio","espalda",[],["traps"]),
 "hombro_frontal":("Hombro frontal","hombro_frontal",["deltL","deltR"],[]),
 "hombro_lateral":("Hombro lateral","hombro_lateral",["deltL","deltR"],["deltL","deltR"]),
 "hombro_posterior":("Hombro posterior","hombro_posterior",[],["deltL","deltR"]),
 "biceps":("Bíceps","biceps",["armL","armR"],[]),
 "triceps":("Tríceps","triceps",[],["armL","armR"]),
 "antebrazo":("Antebrazo","antebrazo",["foreL","foreR"],[]),
 "abdomen":("Abdomen","abdomen",["abs"],[]),
 "oblicuos":("Oblicuos","abdomen",["abs"],[]),
 "lumbar":("Lumbar","lumbar",[],["low"]),
 "gluteos":("Glúteos","gluteos",[],["gluteL","gluteR"]),
 "cuadriceps":("Cuádriceps","cuadriceps",["thighL","thighR"],[]),
 "isquios":("Isquios","isquios",[],["thighL","thighR"]),
 "aductores":("Aductores","aductores",["thighL","thighR"],[]),
 "abductores":("Abductores","gluteos",[],["gluteL","gluteR"]),
 "gemelos":("Gemelos","gemelos",[],["legL","legR"]),
}
GRUPOS = [("pecho","Pecho"),("espalda","Espalda"),("hombro_frontal","Hombro frontal"),("hombro_lateral","Hombro lateral"),
          ("hombro_posterior","Hombro posterior"),("biceps","Bíceps"),("triceps","Tríceps"),("cuadriceps","Cuádriceps"),
          ("isquios","Isquios"),("gluteos","Glúteos"),("gemelos","Gemelos"),("abdomen","Abdomen"),
          ("aductores","Aductores"),("lumbar","Lumbar"),("antebrazo","Antebrazo")]

DESC = {  # descripciones de día sin notas de cambios respecto a la guía
 "dia1":"Pecho, espalda, hombros y brazos con pesos pesados.",
 "dia2":"Parte delantera del muslo, isquios, gemelos y abdomen.",
 "dia3":"Pecho, hombros y tríceps.",
 "dia4":"Espalda, parte trasera del hombro y bíceps.",
 "dia5":"Glúteos, parte trasera del muslo, cuádriceps, gemelos y abdomen.",
}
ORDEN_TIPO = {"m":0,"d":1,"a":2}
# Movilidad del calentamiento según el día (claves de programa.json → calentamiento.movilidad)
CALENTAMIENTO = {"dia1":"torso","dia2":"pierna","dia3":"torso","dia4":"torso","dia5":"pierna"}

def main():
    # lee MUSCLES y DAYS del index.html de la v1.2 (raíz del repo) con Node
    html = open(REPO + "/index.html", encoding="utf-8").read()
    code = html[html.index("const MUSCLES"):html.index("/* ---------- helpers")]
    js = code + ";process.stdout.write(JSON.stringify({MUSCLES,DAYS}))"
    data = json.loads(subprocess.check_output(["node", "-e", js]))
    ids = {e["id"] for e in EX}
    assert len(ids) == len(EX), "ids repetidos"
    assert set(V1.values()) <= ids, set(V1.values()) - ids
    ENUM = dict(
        equipo={"barra","barra_z","mancuernas","kettlebell","maquina_selector","maquina_discos","polea","smith","peso_corporal","banda","fitball","otro"},
        patron={"empuje_horizontal","empuje_vertical","tiron_horizontal","tiron_vertical","sentadilla","bisagra","zancada","empuje_cadera","aislamiento","core","gemelo"},
        mecanica={"compuesto","aislamiento"}, lateralidad={"bilateral","unilateral","alterno"},
        tipoRegistro={"peso","peso_corporal","lastrado","asistido","tiempo"},
        posicion={"de_pie","sentado","acostado","boca_abajo","inclinado","colgado","de_rodillas","apoyo_manos"},
        nivel={"principiante","intermedio","avanzado"})
    CARGA = {"hombro","codo","muneca","lumbar","cadera","rodilla"}
    for e in EX:
        for k, ok in ENUM.items():
            assert e[k] in ok, (e["id"], k, e[k])
        assert set(e["cargaArticular"]) <= CARGA, e["id"]
        assert (e["incrementoKg"] is None) == (e["tipoRegistro"] in ("peso_corporal","tiempo")), (e["id"], "incrementoKg")
    by_id = {e["id"]: e for e in EX}
    for n, i in V1.items():          # conserva el nombre de la v1 como alias si cambió
        if by_id[i]["nombre"] != n and n not in by_id[i]["alias"]:
            by_id[i]["alias"].append(n)
    # Términos de búsqueda en inglés para los botones de Imágenes y Video (H12.1):
    # con el nombre en español, Google mezcla máquinas distintas (por ejemplo,
    # "press de pecho en máquina" muestra poleas).
    BUSQUEDA = {
        "press-pecho-maquina": "seated chest press machine selectorized",
        "press-inclinado-maquina": "incline chest press machine selectorized",
        "fondos-asistidos-paralelas": "assisted dip machine",
        "aperturas-maquina": "pec deck fly machine",
        "remo-maquina-apoyo-pecho": "chest supported row machine",
        "remo-t": "t-bar row",
        "dominadas-asistidas": "assisted pull up machine",
        "press-hombro-maquina": "seated shoulder press machine selectorized",
        "elevaciones-laterales-maquina": "lateral raise machine",
        "pajaros-maquina": "reverse pec deck machine rear delt",
        "curl-predicador-maquina": "preacher curl machine",
        "sentadilla-hack": "hack squat machine",
        "prensa-piernas": "45 degree leg press machine",
        "extension-cuadriceps": "leg extension machine",
        "curl-femoral-sentado": "seated leg curl machine",
        "curl-femoral-acostado": "lying leg curl machine",
        "hip-thrust-maquina": "hip thrust machine glute drive",
        "gemelos-de-pie-maquina": "standing calf raise machine",
        "gemelos-prensa": "calf press on leg press machine",
        "gemelos-sentado-maquina": "seated calf raise machine",
        "press-pecho-maquina-discos": "plate loaded chest press machine",
        "press-inclinado-maquina-discos": "plate loaded incline chest press machine",
        "press-supino-maquina-discos": "plate loaded supine press machine",
        "remo-alto-maquina": "plate loaded high row machine",
        "remo-maquina-discos": "plate loaded chest supported row machine",
        "remo-inclinado-maquina-discos": "chest supported incline t-bar row machine",
        "encogimientos-maquina": "shrug machine",
        "press-hombros-maquina-discos": "plate loaded shoulder press machine",
        "fondos-maquina": "seated dip machine triceps",
        "extension-triceps-maquina": "triceps extension machine",
        "extension-cuadriceps-una-pierna": "single leg extension machine",
        "curl-femoral-de-pie": "standing leg curl machine",
        "patada-gluteo-maquina": "glute kickback machine",
        "abduccion-maquina": "hip abduction machine",
        "aduccion-maquina": "hip adduction machine",
        "crunch-maquina": "ab crunch machine",
    }
    assert set(BUSQUEDA) <= ids, set(BUSQUEDA) - ids
    for e in EX:
        if e["id"] in BUSQUEDA:
            e["busqueda"] = BUSQUEDA[e["id"]]
    # H17 (C-14): animaciones. Rutas relativas a v2/ que empiezan con "media/".
    # miniatura = 2D en la tarjeta (SVG en línea); video = 3D (la de 480 se elige
    # sola en pantallas angostas); poster = primer cuadro del 3D mientras carga.
    # Los archivos están en v2/media/ejercicios/<id>/ (una sola copia en el repo).
    MEDIA = {
        "press-banca-barra": dict(
            miniatura="media/ejercicios/press-banca-barra/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/press-banca-barra/animacion-3d-720.webm",
            poster="media/ejercicios/press-banca-barra/poster-3d.webp"),
        "remo-inclinado-maquina-discos": dict(
            miniatura="media/ejercicios/remo-inclinado-maquina-discos/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/remo-inclinado-maquina-discos/animacion-3d-720.webm",
            poster="media/ejercicios/remo-inclinado-maquina-discos/poster-3d.webp"),
        "press-hombros-maquina-discos": dict(
            miniatura="media/ejercicios/press-hombros-maquina-discos/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/press-hombros-maquina-discos/animacion-3d-720.webm",
            poster="media/ejercicios/press-hombros-maquina-discos/poster-3d.webp"),
        "jalon-supino": dict(
            miniatura="media/ejercicios/jalon-supino/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/jalon-supino/animacion-3d-720.webm",
            poster="media/ejercicios/jalon-supino/poster-3d.webp"),
        "sentadilla-hack": dict(
            miniatura="media/ejercicios/sentadilla-hack/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/sentadilla-hack/animacion-3d-720.webm",
            poster="media/ejercicios/sentadilla-hack/poster-3d.webp"),
        "peso-muerto-rumano-smith": dict(
            miniatura="media/ejercicios/peso-muerto-rumano-smith/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/peso-muerto-rumano-smith/animacion-3d-720.webm",
            poster="media/ejercicios/peso-muerto-rumano-smith/poster-3d.webp"),
        "prensa-piernas": dict(
            miniatura="media/ejercicios/prensa-piernas/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/prensa-piernas/animacion-3d-720.webm",
            poster="media/ejercicios/prensa-piernas/poster-3d.webp"),
        "press-inclinado-maquina-discos": dict(
            miniatura="media/ejercicios/press-inclinado-maquina-discos/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/press-inclinado-maquina-discos/animacion-3d-720.webm",
            poster="media/ejercicios/press-inclinado-maquina-discos/poster-3d.webp"),
        "press-banca-smith": dict(
            miniatura="media/ejercicios/press-banca-smith/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/press-banca-smith/animacion-3d-720.webm",
            poster="media/ejercicios/press-banca-smith/poster-3d.webp"),
        "cruces-polea-baja": dict(
            miniatura="media/ejercicios/cruces-polea-baja/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/cruces-polea-baja/animacion-3d-720.webm",
            poster="media/ejercicios/cruces-polea-baja/poster-3d.webp"),
        "press-frances-barra-z": dict(
            miniatura="media/ejercicios/press-frances-barra-z/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/press-frances-barra-z/animacion-3d-720.webm",
            poster="media/ejercicios/press-frances-barra-z/poster-3d.webp"),
        "elevaciones-laterales-maquina": dict(
            miniatura="media/ejercicios/elevaciones-laterales-maquina/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/elevaciones-laterales-maquina/animacion-3d-720.webm",
            poster="media/ejercicios/elevaciones-laterales-maquina/poster-3d.webp"),
        "fondos-maquina": dict(
            miniatura="media/ejercicios/fondos-maquina/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/fondos-maquina/animacion-3d-720.webm",
            poster="media/ejercicios/fondos-maquina/poster-3d.webp"),
        "remo-alto-maquina": dict(
            miniatura="media/ejercicios/remo-alto-maquina/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/remo-alto-maquina/animacion-3d-720.webm",
            poster="media/ejercicios/remo-alto-maquina/poster-3d.webp"),
        "remo-mancuernas-inclinado": dict(
            miniatura="media/ejercicios/remo-mancuernas-inclinado/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/remo-mancuernas-inclinado/animacion-3d-720.webm",
            poster="media/ejercicios/remo-mancuernas-inclinado/poster-3d.webp"),
        "remo-polea-baja": dict(
            miniatura="media/ejercicios/remo-polea-baja/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/remo-polea-baja/animacion-3d-720.webm",
            poster="media/ejercicios/remo-polea-baja/poster-3d.webp"),
        "pajaros-polea": dict(
            miniatura="media/ejercicios/pajaros-polea/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/pajaros-polea/animacion-3d-720.webm",
            poster="media/ejercicios/pajaros-polea/poster-3d.webp"),
        "curl-polea-alta": dict(
            miniatura="media/ejercicios/curl-polea-alta/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/curl-polea-alta/animacion-3d-720.webm",
            poster="media/ejercicios/curl-polea-alta/poster-3d.webp"),
        "curl-martillo-cruzado": dict(
            miniatura="media/ejercicios/curl-martillo-cruzado/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/curl-martillo-cruzado/animacion-3d-720.webm",
            poster="media/ejercicios/curl-martillo-cruzado/poster-3d.webp"),
        "elevacion-lateral-inclinada": dict(
            miniatura="media/ejercicios/elevacion-lateral-inclinada/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/elevacion-lateral-inclinada/animacion-3d-720.webm",
            poster="media/ejercicios/elevacion-lateral-inclinada/poster-3d.webp"),
        "press-supino-maquina-discos": dict(
            miniatura="media/ejercicios/press-supino-maquina-discos/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/press-supino-maquina-discos/animacion-3d-720.webm",
            poster="media/ejercicios/press-supino-maquina-discos/poster-3d.webp"),
        "curl-muneca-mancuernas": dict(
            miniatura="media/ejercicios/curl-muneca-mancuernas/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/curl-muneca-mancuernas/animacion-3d-720.webm",
            poster="media/ejercicios/curl-muneca-mancuernas/poster-3d.webp"),
        "sentadilla-bulgara-smith": dict(
            miniatura="media/ejercicios/sentadilla-bulgara-smith/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/sentadilla-bulgara-smith/animacion-3d-720.webm",
            poster="media/ejercicios/sentadilla-bulgara-smith/poster-3d.webp"),
        "puente-gluteo-barra": dict(
            miniatura="media/ejercicios/puente-gluteo-barra/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/puente-gluteo-barra/animacion-3d-720.webm",
            poster="media/ejercicios/puente-gluteo-barra/poster-3d.webp"),
        "extension-cuadriceps-una-pierna": dict(
            miniatura="media/ejercicios/extension-cuadriceps-una-pierna/animacion-2d.svg",
            imagenes=[],
            video="media/ejercicios/extension-cuadriceps-una-pierna/animacion-3d-720.webm",
            poster="media/ejercicios/extension-cuadriceps-una-pierna/poster-3d.webp"),
    }
    assert set(MEDIA) <= ids, set(MEDIA) - ids
    import os
    for i, m in MEDIA.items():
        for r in [m["miniatura"], m["video"], m["poster"], *m["imagenes"]]:
            assert r.startswith("media/") and os.path.isfile(REPO + "/v2/" + r), (i, r)
    for e in EX:
        if e["id"] in MEDIA:
            e["media"] = dict(MEDIA[e["id"]])
    # Ejercicios con UNA sola mancuerna (se anota su peso, no "kg c/u"). H10.
    UNA_MANCUERNA = {"pullover-mancuerna", "extension-tras-nuca-mancuerna", "sentadilla-goblet",
                     "sentadilla-goblet-talones-elevados", "curl-femoral-mancuerna", "hip-thrust-mancuerna",
                     "crunch-suelo-mancuerna", "crunch-banco-declinado", "sentadilla-sumo-mancuerna"}
    assert UNA_MANCUERNA <= ids, UNA_MANCUERNA - ids
    for e in EX:
        if e["id"] in UNA_MANCUERNA:
            e["unaMancuerna"] = True
    # H12.3: máquinas cuyo nombre ya dice "de placas" o "de discos": la carga es
    # fija (no se pregunta "¿Cómo se carga esta máquina?"). Las parejas apuntan a
    # su otra versión para el botón "Cambiar a máquina de discos/placas".
    PAREJAS = [("press-pecho-maquina", "press-pecho-maquina-discos"),
               ("press-inclinado-maquina", "press-inclinado-maquina-discos"),
               ("press-hombro-maquina", "press-hombros-maquina-discos"),
               ("remo-maquina-apoyo-pecho", "remo-maquina-discos")]
    CARGA_FIJA = {x for p in PAREJAS for x in p} | {"press-supino-maquina-discos", "remo-inclinado-maquina-discos"}
    assert CARGA_FIJA <= ids, CARGA_FIJA - ids
    por_id = {e["id"]: e for e in EX}
    for placas, discos in PAREJAS:
        assert por_id[placas]["equipo"] == "maquina_selector" and por_id[discos]["equipo"] == "maquina_discos"
        assert por_id[placas]["patron"] == por_id[discos]["patron"], (placas, discos)
        assert por_id[placas]["musculoPrincipal"] == por_id[discos]["musculoPrincipal"], (placas, discos)
        por_id[placas]["pareja"] = discos
        por_id[discos]["pareja"] = placas
    for i in CARGA_FIJA:
        por_id[i]["cargaFija"] = True
    for e in EX:
        assert e["musculoPrincipal"] in MUSCULOS and all(m in MUSCULOS for m in e["musculosSecundarios"]), e["id"]

    dias, mig = [], {"version":"1.2", "dias":{}, "opciones":V1}
    for di, d in enumerate(data["DAYS"]):
        bloques = []
        for si, s in enumerate(d["slots"]):
            m = re.match(r"(\d+)\s*×\s*(\d+)\s*[–-]\s*(\d+)", s["sets"])
            bid = f"d{di+1}-b{si+1}"
            opts = sorted(s["opts"], key=lambda o: ORDEN_TIPO[o["k"]])
            bloques.append(dict(id=bid, nombre=s["role"], grupo=GRUPO_V1[s["m"]],
                secundarios=[GRUPO_V1[x] for x in s.get("sec",[])],
                series=int(m.group(1)), repsMin=int(m.group(2)), repsMax=int(m.group(3)),
                descanso=s["rest"], nota=s.get("ss"),
                opciones=[V1[o["n"]] for o in opts]))
            mig["dias"][f"{d['id']}-{si}"] = dict(bloque=bid, opcionesPorIndice=[V1[o["n"]] for o in s["opts"]])
        cardio = re.sub(r"<[^>]+>", "", d["cardio"]).replace("Cardio: ", "")
        dias.append(dict(id=f"d{di+1}", v1Id=d["id"], corto=d["short"], nombre=d["name"], desc=DESC[d["id"]],
                         tiempo=d["time"], cardio=cardio, calentamiento=CALENTAMIENTO[d["id"]], bloques=bloques))
    rutina = dict(id="rutina-5-dias", nombre="Rutina 5 Días", version=1,
                  semanaTipo=["d1","d2",None,"d3","d4","d5",None], dias=dias)

    # coherencia: series directas por grupo y semana
    series = {}
    for d in dias:
        for b in d["bloques"]:
            series[b["grupo"]] = series.get(b["grupo"], 0) + b["series"]
    # H11 (músculos listos): horas de recuperación orientativas por grupo, después de
    # una sesión normal (3–8 series efectivas). Grupos grandes 72 h; pequeños 48 h.
    RECUPERACION = {"pecho":72,"espalda":72,"cuadriceps":72,"isquios":72,"gluteos":72,"lumbar":72}
    # H11.1 (vista simple del gráfico de araña): cada grupo pertenece a una región.
    REGIONES = [("pecho","Pecho"),("espalda","Espalda"),("hombros","Hombros"),
                ("brazos","Brazos"),("piernas","Piernas"),("core","Core")]
    REGION = {"pecho":"pecho","espalda":"espalda","lumbar":"espalda",
              "hombro_frontal":"hombros","hombro_lateral":"hombros","hombro_posterior":"hombros",
              "biceps":"brazos","triceps":"brazos","antebrazo":"brazos",
              "cuadriceps":"piernas","isquios":"piernas","gluteos":"piernas","gemelos":"piernas","aductores":"piernas",
              "abdomen":"core"}
    assert set(REGION) == {g for g, _ in GRUPOS}, {g for g, _ in GRUPOS} ^ set(REGION)
    assert set(REGION.values()) == {r for r, _ in REGIONES}
    # H11.1: cómo se cuenta el volumen semanal. Las series indirectas (el músculo es
    # secundario del ejercicio) valen media serie (método "fraccional", Pelland 2024).
    # minimo: por debajo, casi no hay estímulo (Iversen 2021: ≥ 4 series por semana);
    # rango: lo recomendado para crecer (Schoenfeld 2017; Baz-Valle 2022: 12–20).
    VOLUMEN = dict(indirectas=0.5, minimo=4, rango=[10, 20])
    musc = dict(volumen=VOLUMEN, regiones=[dict(id=r, nombre=n) for r, n in REGIONES],
                grupos=[dict(id=g, nombre=n, region=REGION[g], recuperacionHoras=RECUPERACION.get(g, 48)) for g, n in GRUPOS],
                musculos=[dict(id=k, nombre=v[0], grupo=v[1], mapaFrente=v[2], mapaEspalda=v[3]) for k, v in MUSCULOS.items()])

    import os
    os.makedirs(OUT, exist_ok=True)
    def w(name, obj):
        with open(OUT+name, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=1); f.write("\n")
    w("ejercicios.json", dict(version=1, esquema="docs/plan_v2.md#5", total=len(EX), ejercicios=EX))
    w("rutina.json", rutina)
    w("musculos.json", musc)
    w("migracion_v1.json", mig)
    print(len(EX), "ejercicios;", sum(len(d["bloques"]) for d in dias), "bloques")
    print("Series directas por semana:", series)

main()
