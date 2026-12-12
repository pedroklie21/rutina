# Ejercicio: Extensión de cuádriceps a una pierna (extension-cuadriceps-una-pierna)
# Referencias: free-exercise-db "Single-Leg Leg Extension" (dominio público) y guías de técnica de la máquina de
# extensión de cuádriceps (ACE, StrengthLog): eje de la palanca alineado con la rodilla, rodillo sobre la parte baja
# de la tibia, espalda apoyada y manos en las manijas del asiento.
# Técnica: sentado con la espalda en el respaldo; la pierna izquierda estira la rodilla desde ~90° hasta casi recta
# (sin trabar), aprieta y baja con control. La pierna derecha descansa detrás del rodillo. El muslo no se despega del
# asiento y el pie acompaña la tibia (tobillo neutro). Muñecas rectas.
EJ=dict(id="extension-cuadriceps-una-pierna", principal="cuadriceps", secundarios=[], lado="L",
        blend="escena_extension_cuadriceps_una_pierna.blend",
        luces=[("key",(2.6,-1.8,3.2),2.0,150),("fill",(-2.6,-1.4,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
Bn=rig.data.bones
ARRIBA=Vector((0,0,1)); FRENTE=Vector((0,-1,0)); ATRAS=-FRENTE; X=Vector((1,0,0))
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
REC=math.radians(float(os.environ.get("REC","14")))         # respaldo reclinado
root_local=Bn["root"].head_local.copy()
rig.rotation_mode='XYZ'; rig.rotation_euler=(-REC,0,0)
R=rig.rotation_euler.to_matrix()
PELVIS=Vector((0,0.10,0.66))                      # asiento alto: el pie no toca el piso abajo
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
def verts(grupos,peso=.4,filtro=None):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear(); return [p for p in ps if (filtro is None or filtro(p))]
HIP={s:rig.matrix_world@pb[f"upperleg01.{s}"].head for s in "LR"}
SL=math.radians(float(os.environ.get("SLOPE","4")))          # el muslo baja apenas hacia la rodilla
KN={s:HIP[s]+Vector((0,-math.cos(SL),-math.sin(SL)))*LT for s in "LR"}
TH0=math.radians(float(os.environ.get("TH0","2"))); TH1=math.radians(float(os.environ.get("TH1","78")))   # tibia: casi vertical → casi recta
THR=math.radians(float(os.environ.get("THR","-22")))          # pierna derecha: tibia un poco hacia atrás, detrás del rodillo
def tibia(th): return Vector((0,-math.sin(th),-math.cos(th)))
def piernas(th):
    for s,a in (("L",th),("R",THR)):
        K=KN[s]; A_=K+tibia(a)*LS
        Rf=Matrix.Rotation(-a,3,'X')                              # el pie acompaña la tibia (tobillo neutro)
        pole=K+Vector((0,-math.cos(a),math.sin(a)))*0.05+(K-HIP[s]).normalized()*0.6+ARRIBA*0.3
        poner_pie_rigido(s,A_,Rf,rodilla=pole)
    bpy.context.view_layer.update()
piernas(TH0)
# ---------- Asiento y respaldo desde el cuerpo ----------
_m=verts(("pelvis.L","pelvis.R","upperleg01.L","upperleg01.R","upperleg02.L","upperleg02.R"),.3,lambda p: abs(p.x)<0.22 and p.y>KN["L"].y+0.12)
SEAT_Z=min(p.z for p in _m)
Y_FR=KN["L"].y+0.20                                         # el asiento termina antes del hueco de la rodilla
Y_AT=max(p.y for p in _m)
box("asiento",(0.46,Y_AT-Y_FR+0.04,0.08),(0,(Y_AT+Y_FR)/2,SEAT_Z-0.04),MPAD)
NB=R@ATRAS
_e=verts(("spine01","spine02","spine03","spine04","spine05"),.3,lambda p: abs(p.x)<0.12)
CB=max(p.dot(NB) for p in _e)
UP=R@ARRIBA
cR=NB*(CB+0.04)+UP*(UP.dot(Vector((0,0,SEAT_Z+0.40)))-UP.dot(NB*(CB+0.04)))+Vector((0,0,0))
cR=Vector((0,cR.y,cR.z))
box("respaldo",(0.42,0.08,0.62),cR,MPAD,rot=(-REC,0,0))
tubo("poste",(0,(Y_AT+Y_FR)/2,0.05),(0,(Y_AT+Y_FR)/2,SEAT_Z-0.08),0.05)
box("base",(0.10,0.95,0.05),(0,(Y_AT+Y_FR)/2-0.15,0.025))
SHW={}
# ---------- Palanca: eje en línea con la rodilla, por fuera (lado derecho), rodillo sobre la tibia ----------
KL=KN["L"]
PX=-0.30
PIV=Vector((PX,KL.y,KL.z))
RROD=0.045                                                     # radio del rodillo
def rodillo(th):
    d=tibia(th); fw=Vector((0,-math.cos(th),math.sin(th)))
    return KL+d*(LS-0.075)+fw*(0.034+RROD)
LEV=emp("palanca",PIV); LEV.rotation_mode='XYZ'
P0=rodillo(0.0)-KL
tubo("palanca_tubo",Vector((0,0,0)),Vector((0,P0.y,P0.z)),0.028,parent=LEV)
cyl("rodillo",RROD,0.46,Vector((-PX+0.03,P0.y,P0.z)),rot=(0,math.radians(90),0),m=MPAD,parent=LEV)
tubo("eje",Vector((PX-0.10,KL.y,KL.z)),Vector((PX+0.04,KL.y,KL.z)),0.035)
tubo("torre",Vector((PX-0.10,KL.y,0.05)),Vector((PX-0.10,KL.y,KL.z)),0.045)
box("pata_torre",(0.08,0.50,0.05),(PX-0.10,KL.y,0.025))
for sg in (1,-1):
    tubo("manija_soporte",Vector((sg*0.26,HIP["L"].y+0.02,SEAT_Z-0.02)),Vector((sg*0.26,HIP["L"].y-0.06,SEAT_Z+0.06)),0.018)
MAN={}; IMAN={}
for s in "LR": SHW[s]=hombro(s)
for s,sg in (("L",1),("R",-1)):
    c=Vector((sg*0.27,HIP["L"].y-0.10,SEAT_Z+0.08)); MAN[s]=c
    # la manija queda perpendicular al antebrazo (mano en línea con el antebrazo, C-24)
    W,E=poner_mano(s,c,Vector((-sg,0,0)),FRENTE,Vector((sg*0.4,0.8,-0.3)),alinear=False)
    fa=(W-E).normalized(); I=(FRENTE-fa*FRENTE.dot(fa)).normalized(); IMAN[s]=I
    tubo("manija"+s,c+I*0.06,c-I*0.06,0.016,m=MGRIP)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
def pose(t):
    th=TH0+(TH1-TH0)*t
    piernas(th); LEV.rotation_euler=(-th,0,0)
    for s in "LR": SHW[s]=hombro(s)
    for s,sg in (("L",1),("R",-1)):
        poner_mano(s,MAN[s],Vector((-sg,0,0)),IMAN[s],Vector((sg*0.4,0.8,-0.3)),alinear=True)
    return th
def keys(fr):
    key_brazos(fr); key_pies(fr); LEV.keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    log("PROBE asiento",round(SEAT_Z,3),"rodilla",tuple(round(v,3) for v in KL))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        for s in "LR":
            Hh=rig.matrix_world@pb[f"upperleg01.{s}"].head; K=rig.matrix_world@pb[f"lowerleg01.{s}"].head; A_=rig.matrix_world@pb[f"foot.{s}"].head
            log("PROBE",t,s,"rodilla real",tuple(round(v,3) for v in K),"obj",tuple(round(v,3) for v in KN[s]),"flex°",round(180-math.degrees((Hh-K).angle(A_-K))))
        log("PROBE",t,torsiones(),munecas_rectas(1))
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("upperleg01.L","asiento","apoyado"),("lowerleg02.L","rodillo","apoyado"),("spine02","respaldo","apoyado")])
    revisar_piernas(pose,{"L":None,"R":None}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,-0.05,0.75),1.9,[i/(NP-1) for i in range(NP)],ocultar=("manijaL","manija_soporte")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.4,-2.0,1.5),(0,-0.10,0.65)),"lado":((3.2,-0.15,0.75),(0,-0.10,0.70)),"frente":((0.3,-3.0,1.0),(0,-0.1,0.65)),
      "cerca":((1.1,-1.3,0.6),(0,-0.45,0.45)),"atras":((-1.6,-1.6,0.8),(-0.1,-0.3,0.4))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.1,0.6))
render(EJ["blend"])
