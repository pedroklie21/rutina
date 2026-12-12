# Ejercicio: Puente de glúteo con barra (puente-gluteo-barra)
# Referencias: free-exercise-db "Barbell Glute Bridge" (dominio público) y guías de técnica (StrengthLog, Bret Contreras,
# ACE): acostado boca arriba en el piso, rodillas dobladas y pies planos a la anchura de la cadera, barra sobre el pliegue
# de la cadera con una almohadilla y las manos sujetándola a los lados.
# Técnica: sube la cadera empujando con los talones hasta que hombros, cadera y rodillas quedan en línea (rodillas a ~90°),
# aprieta un segundo y baja con control hasta casi tocar el piso. La espalda alta y la cabeza siguen apoyadas en el piso.
# Rango más corto que el hip thrust. Pies planos y quietos; muñecas rectas.
EJ=dict(id="puente-gluteo-barra", principal="gluteos", secundarios=["isquios"],
        blend="escena_puente_gluteo_barra.blend",
        luces=[("key",(2.6,-1.4,3.2),2.0,150),("fill",(-2.6,-1.0,1.8),3,40),("rim",(-0.6,2.6,2.4),1.5,110)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
Bn=rig.data.bones
ARRIBA=Vector((0,0,1)); X=Vector((1,0,0))
rig.rotation_mode='XYZ'
ANKZ=Bn["foot.L"].head_local.z+0.003
def verts(grupos,peso=.4,filtro=None):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear(); return [p for p in ps if (filtro is None or filtro(p))]
NECK=["neck01","neck02","neck03","head"]
for bn in NECK: pb[bn].rotation_mode='XYZ'
def cuello(a):
    for bn in NECK: pb[bn].rotation_euler=(math.radians(a/4),0,0)
# acostado boca arriba con la cabeza hacia +y; el pivote es la espalda alta (base del cuello, en el piso)
R0=Matrix.Rotation(math.radians(-90),4,'X')
rig.matrix_world=R0
bpy.context.view_layer.update()
_esp=verts(("spine01","spine02","spine03","spine04","spine05","pelvis.L","pelvis.R"),.3)
Z0=-min(p.z for p in _esp)                                  # la espalda toca el piso
N1=rig.matrix_world@pb["neck01"].head
PIV=Vector((0,N1.y-0.05,0.0))                               # el giro es sobre la espalda alta, justo bajo los hombros
BETA0=math.radians(float(os.environ.get("B0","2"))); BETA1=math.radians(float(os.environ.get("B1","24")))
NECKA=float(os.environ.get("NECKA","-18"))
def cuerpo(beta):
    """cuerpo acostado, cadera levantada un ángulo beta alrededor de la espalda alta"""
    M=Matrix.Translation(PIV)@Matrix.Rotation(-beta,4,'X')@Matrix.Translation(-PIV)@Matrix.Translation((0,0,Z0))@R0
    rig.matrix_world=M
    cuello(NECKA+math.degrees(beta)*float(os.environ.get("NK","2.0")))
    bpy.context.view_layer.update()
cuerpo(BETA1)
HIPT=(rig.matrix_world@pb["upperleg01.L"].head+rig.matrix_world@pb["upperleg01.R"].head)/2
AX=float(os.environ.get("AX","0.11"))
PY=float(os.environ.get("PY","0.58"))                       # tobillos delante de la cadera (arriba la tibia queda casi vertical)
KXT=[0.4]                                                   # cuánto se abre el punto al que mira la rodilla (cambia con la altura de la cadera)
def piernas():
    for s,sg in (("L",1),("R",-1)):
        A_=Vector((sg*AX,HIPT.y-PY,ANKZ))
        Rf=rot_pie(s,0); f=Rf@Vector((0,-1,0))             # pies paralelos, a la anchura de la cadera
        # la rodilla apunta arriba dentro del plano vertical del pie (tobillo + punta): queda en la línea del pie
        poner_pie_rigido(s,A_,Rf,rodilla=A_-f*0.3+ARRIBA*0.8+Vector((sg*KXT[0],0,0)))
    bpy.context.view_layer.update()
# ---------- Barra sobre el pliegue de la cadera, con almohadilla ----------
def apoyo_barra():
    Hc=(rig.matrix_world@pb["upperleg01.L"].head+rig.matrix_world@pb["upperleg01.R"].head)/2
    M3=rig.matrix_world.to_3x3()
    up=(M3@Vector((0,-1,0))).normalized()                    # el frente del cuerpo (mira arriba)
    ax=(M3@Vector((0,0,1))).normalized()                      # hacia la cabeza
    c=Hc+ax*float(os.environ.get("BAX","0.05"))               # el pliegue de la cadera, un poco arriba del eje de la cadera
    vs=verts(("pelvis.L","pelvis.R","spine05"),.3,lambda p: abs(p.x)<0.14 and abs((p-c).dot(ax))<0.035)
    top=max((p-c).dot(up) for p in vs)
    return c+up*(top+0.045)                                   # radio de la almohadilla
cuerpo(BETA0); piernas()
B0=apoyo_barra()
Mi0=rig.matrix_world.inverted(); BL=Mi0@B0                    # la barra va con la cadera
BAR=emp("barra",B0); BAR.rotation_mode='XYZ'
cyl("barra_tubo",0.0145,2.0,(0,0,0),rot=(0,math.radians(90),0),parent=BAR)
cyl("almohadilla",0.045,0.42,(0,0,0),rot=(0,math.radians(90),0),m=MPAD,parent=BAR)
RD=float(os.environ.get("RD","0.0"))
for sg in (1,-1):
    lad="L" if sg>0 else "R"
    cyl("manga"+lad,0.025,0.30,(sg*0.85,0,0),rot=(0,math.radians(90),0),parent=BAR)
    discos("disco"+lad,(sg*0.74,0,0),(sg,0,0),parent=BAR,n=1,r=min(0.225,B0.z-0.006))
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
GX=float(os.environ.get("GX","0.42"))
def pose(t):
    beta=BETA0+(BETA1-BETA0)*t
    KXT[0]=float(os.environ.get("KXA","0.0"))+float(os.environ.get("KXB","0.0"))*t*t        # rodillas sobre los pies; abajo, con la cadera casi en el piso, la medida automática exagera (ver la vista de frente)
    cuerpo(beta); piernas()
    for s in "LR": SHW[s]=hombro(s)
    B=rig.matrix_world@BL; BAR.location=B
    for s,sg in (("L",1),("R",-1)):
        G=B+Vector((sg*GX,0,0))
        Pv=Vector((0,0,-1))                                    # palmas hacia abajo, sobre la barra
        D=Vector((sg*float(os.environ.get("DX","0.6")),float(os.environ.get("DY","-0.2")),float(os.environ.get("DZ","-0.3"))))   # codos abajo y afuera, hacia el piso (pose natural)
        poner_mano(s,G,Pv,Vector((-sg,0,0)),D,alinear=True)
    return B
SHW={}
def keys(fr):
    key_brazos(fr); key_pies(fr); BAR.keyframe_insert("location",frame=fr)
    rig.keyframe_insert("location",frame=fr); rig.keyframe_insert("rotation_euler",frame=fr)
    for bn in NECK: pb[bn].keyframe_insert("rotation_euler",frame=fr)
def fijar_rig():
    loc,rot,sca=rig.matrix_world.decompose(); rig.location=loc; rig.rotation_euler=rot.to_euler('XYZ')
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); fijar_rig(); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    log("PROBE Z0",round(Z0,3),"pivote",tuple(round(v,3) for v in PIV),"barra abajo",tuple(round(v,3) for v in B0))
    for t in (0,0.5,1):
        B=pose(t); bpy.context.view_layer.update()
        Hh=rig.matrix_world@pb["upperleg01.L"].head; K=rig.matrix_world@pb["lowerleg01.L"].head; A_=rig.matrix_world@pb["foot.L"].head
        hd=verts(("head",),.6); es=verts(("spine02","spine03"),.3)
        log("PROBE",t,"rodilla x",round(K.x,3),"tobillo x",round(A_.x,3),"cadera x",round(Hh.x,3),"cadera z",round(Hh.z,3),"rodilla°",round(180-math.degrees((Hh-K).angle(A_-K))),"tibia°",round(math.degrees(math.atan2((K-A_).y,(K-A_).z))),
            "cabeza min z",round(min(p.z for p in hd),3),"codo z",round((rig.matrix_world@pb["lowerarm01.L"].head).z,3),"espalda alta min z",round(min(p.z for p in es),3),"barra",tuple(round(v,3) for v in B),torsiones(),munecas_rectas(1))
    raise SystemExit
if MODE=="piernas":
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[])     # el apoyo de la cabeza y la espalda en el piso se mide en probe (cabeza y espalda alta a ≤1 cm)
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,1.0,0.32),2.1,[i/(NP-1) for i in range(NP)],ocultar=("discoL","mangaL")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"brazos":((1.6,0.6,0.9),(0.1,1.15,0.2)),"brazos2":((1.4,2.2,0.7),(0.1,1.15,0.2)),"still":((2.5,-0.4,1.5),(0,1.0,0.22)),"lado":((3.4,1.0,0.45),(0,1.0,0.28)),"frente":((0.4,-1.2,0.9),(0,0.9,0.3)),
      "cabeza":((0.9,2.6,0.6),(0,1.2,0.2)),"pies":((0.9,-0.2,0.35),(0.1,0.4,0.12))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,1.0,0.3))
render(EJ["blend"])
