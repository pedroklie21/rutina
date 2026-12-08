# Ejercicio: Sentadilla hack en máquina (sentadilla-hack)
# Referencias: Coach (coachweb: "acostado a unos 45° con los pies en la plataforma y almohadillas sobre los hombros"),
# Bodybuilding.com, PureGym, Gymshark y Men's Fitness (técnica). Máquina genérica: carro sobre rieles a 45°,
# respaldo, almohadillas de hombros con manijas y plataforma inclinada.
# Técnica: espalda pegada al respaldo, hombros debajo de las almohadillas, pies a la anchura de los hombros en el medio
# de la plataforma con las puntas un poco afuera. Baja doblando rodillas y cadera hasta que el muslo quede a 90° del
# tronco (corrección de Pedro, 7 dic; foto de referencia: free-exercise-db "Hack Squat"), sin despegar los talones ni la cadera del respaldo; sube empujando con todo el pie.
# Rodillas en la dirección de las puntas. No trabar las rodillas arriba.
EJ=dict(id="sentadilla-hack", principal="cuadriceps", secundarios=["gluteos","aductores"],
        blend="escena_sentadilla_hack.blend",
        luces=[("key",(2.6,-1.6,3.2),2.0,150),("fill",(-2.6,-1.4,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
os.environ.setdefault("APRIETE","0.85")   # dedos un poco menos cerrados: la manija es más gruesa que una barra
# === ESCENA ===
import numpy as np
pies_rigidos()
REC=math.radians(float(os.environ.get("REC","32")))       # el carro y el respaldo, a 45° de la vertical
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
def _rest_pts():
    rig.data.pose_position='REST'; bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g].index for g in ("spine01","spine02","spine03")}
    hz=Bn["upperleg01.L"].head_local.z
    ar=[me.vertices[v.index].co.copy() for v in h.data.vertices if v.index<len(me.vertices) and abs(me.vertices[v.index].co.x)<0.10 and any(g.group in gi and g.weight>.3 for g in v.groups)]
    gl=[v.co.copy() for v in me.vertices if abs(v.co.x)<0.14 and hz-0.14<v.co.z<hz+0.02 and v.co.y>0.03]
    he.to_mesh_clear(); rig.data.pose_position='POSE'; bpy.context.view_layer.update(); return ar,gl
Bn=rig.data.bones
_ar,_gl=_rest_pts()
mejor=None
for b10 in range(-200,201,2):                       # plano de la espalda en el reposo: toca espalda alta y glúteos
    b=math.radians(b10/10); n=Vector((0,math.cos(b),-math.sin(b)))
    d=max(p.dot(n) for p in _ar)-max(p.dot(n) for p in _gl)
    if mejor is None or abs(d)<abs(mejor[1]): mejor=(b,d)
BETA=mejor[0]                                       # inclinación de ese plano en el reposo (desde la vertical)
RT=Matrix.Rotation(-(REC-BETA),3,'X')
ARRIBA=Matrix.Rotation(-REC,3,'X')@Vector((0,0,1)); FRENTE=Matrix.Rotation(-REC,3,'X')@Vector((0,-1,0)); X=Vector((1,0,0))
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
K0=math.radians(float(os.environ.get("K0","12")))          # rodillas arriba: casi estiradas, sin trabar
PHI0=math.radians(float(os.environ.get("PHI","44")))       # la línea cadera–tobillo arriba, desde la vertical (pies adelante)
TILT=math.radians(float(os.environ.get("TILT","12")))      # plataforma: punta de los pies más alta
AX=0.15; ABRE=10.0
H0=Vector((0,0.0,1.05))
LL0=math.sqrt(LT*LT+LS*LS+2*LT*LS*math.cos(K0))
ANK=H0+Vector((0,-math.sin(PHI0),-math.cos(PHI0)))*LL0     # tobillo (centro, en el plano medio)
RF=Matrix.Rotation(-TILT,3,'X')                             # pie apoyado en la plataforma inclinada
NPL=RF@Vector((0,0,1)); FPL=RF@Vector((0,-1,0))            # normal y frente de la plataforma
def rodilla2d(H,A):
    """rodilla en el plano sagital (hacia adelante)"""
    d=(H-A); L=d.length; u=d/L
    a=(LS*LS-LT*LT+L*L)/(2*L); r=math.sqrt(max(0,LS*LS-a*a))
    perp=Vector((0,-u.z,u.y))
    if perp.y>0: perp=-perp
    return A+u*a+perp*r
def angulos(d):
    H=H0-ARRIBA*d; K=rodilla2d(H,ANK)
    kf=180-math.degrees((H-K).angle(ANK-K))
    muslo_pl=math.degrees(math.asin(max(-1,min(1,(H-K).normalized().dot(NPL)))))    # muslo respecto del plano de la plataforma
    u=(K-ANK).normalized(); dors=math.degrees(Vector((0,-1,0)).angle(Vector((0,0,1))))-math.degrees(FPL.angle(u))
    return kf,muslo_pl,dors,H,K
# profundidad (corrección de Pedro, 7 dic): bajar hasta que el muslo quede a 90° del tronco
def cadera_tronco(d):
    H=H0-ARRIBA*d; K=rodilla2d(H,ANK); return math.degrees(ARRIBA.angle(K-H))
lo,hi=0.0,0.75
for _ in range(40):
    m_=(lo+hi)/2
    if cadera_tronco(m_)>90: lo=m_
    else: hi=m_
D=float(os.environ.get("D",str((lo+hi)/2)))
def colocar(t):
    d=D*t; H=H0-ARRIBA*d
    rig.matrix_world=Matrix.Translation(H)@RT.to_4x4()@Matrix.Translation(-HIPR)
    for s,sg in (("L",1),("R",-1)):
        A_=Vector((sg*AX,ANK.y,ANK.z)); Rf=rot_pie(s,ABRE,RF); f=Rf@Vector((0,-1,0))
        poner_pie_rigido(s,A_,Rf,rodilla=A_+(H+Vector((sg*AX,0,0))-A_)*0.5+f*0.7)
    bpy.context.view_layer.update()
    return d
# ---------- Respaldo y almohadillas desde el cuerpo (en la pose de arriba) ----------
colocar(0.0)
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
def verts(grupos,peso=.4,filtro=None):
    grupos=[grupos] if isinstance(grupos,str) else grupos
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear()
    return [p for p in ps if filtro(p)] if filtro else ps
ATRAS=-FRENTE
HIPW=H0
SH=hombro("L")
espalda=verts(["spine01","spine02","spine03","spine04","spine05","pelvis.L","pelvis.R"],.3,filtro=lambda p: abs(p.x)<0.13)
dback=max(p.dot(ATRAS) for p in espalda)                  # plano del respaldo: p·ATRAS = dback
PB=lambda a,extra=0.0: HIPW+ARRIBA*a+ATRAS*(dback-HIPW.dot(ATRAS)+extra)   # punto sobre el plano del respaldo
cabeza=verts(["head","neck01","neck02","neck03"],.3)
dhead=max(p.dot(ATRAS) for p in cabeza)
along=lambda p: (p-HIPW).dot(ARRIBA)
SLED=emp("carro",(0,0,0))
PAD_T=0.07
def pad(name,a0,a1,ancho,dplano,parent=SLED):
    c=HIPW+ARRIBA*((a0+a1)/2)+ATRAS*(dplano-HIPW.dot(ATRAS)+PAD_T/2+0.004)
    c=Vector((0,c.y,c.z)) if abs(c.x)<1e-6 else c
    return box(name,(ancho,PAD_T,a1-a0),c,MPAD,rot=(-REC,0,0),parent=parent)
pad("respaldo",-0.12,0.58,0.36,dback)
ahead=along(Vector((0,0,0))+max(cabeza,key=lambda p: p.dot(ARRIBA)))
pad("cabezal",0.60,0.80,0.20,max(dback,dhead)-0.0)
# almohadillas de hombros: apoyadas arriba de los hombros, por fuera del cuello, salen hacia adelante
hom=verts(["shoulder01.L","clavicle.L","upperarm01.L","spine01","neck01"],.2)
for sg in (1,-1):
    S_=hombro("L" if sg>0 else "R"); cx=sg*0.155
    foot_=[p for p in hom if abs(abs(p.x)-0.155)<0.06 and abs((p-S_).dot(FRENTE))<0.11]
    top=max(along(p) for p in foot_)
    c=HIPW+ARRIBA*(top+0.045+0.004)+FRENTE*((S_-HIPW).dot(FRENTE)+0.01)
    c=Vector((cx,c.y,c.z))
    box("almohadilla",(0.09,0.22,0.09),c,MPAD,rot=(-REC,0,0),parent=SLED)
    tubo("brazo_almohadilla",c+ATRAS*0.04,c+ATRAS*(dback-c.dot(ATRAS)+0.12),0.02,parent=SLED)
# manijas: a los costados de las almohadillas, verticales sobre el carro
GRIP={}
for s,sg in (("L",1),("R",-1)):
    S_=hombro(s)
    G=S_+X*(sg*0.155)+FRENTE*0.17-ARRIBA*0.12
    GRIP[s]=G.copy()
    tubo("manija",G-FRENTE*0.08,G+FRENTE*0.10,0.015,m=MGRIP,parent=SLED)
    tubo("soporte_manija",G-FRENTE*0.08,PB((G-HIPW).dot(ARRIBA),0.03)+X*(sg*(abs(G.x)-0.0)),0.016,parent=SLED)
# discos a los costados del carro, detrás del respaldo
for sg in (1,-1):
    c=PB(0.15,0.16)
    tubo("travesano_carro",c,c+X*(sg*0.26),0.025,parent=SLED)
    cyl("manga",0.025,0.24,c+X*(sg*0.34),rot=(0,math.radians(90),0),parent=SLED)
    discos("disco",c+X*(sg*0.27),(sg,0,0),parent=SLED,n=2,r=0.165)
for a_ in (-0.05,0.45):
    tubo("puente_carro",PB(a_,PAD_T),PB(a_,0.15),0.02,parent=SLED)
# rieles: detrás del carro, paralelos al respaldo, desde la base hasta arriba de la cabeza
for sg in (1,-1):
    b=PB(1.05,0.15)+X*(sg*0.12); a=b-ARRIBA*((b.z-0.04)/ARRIBA.z)     # del piso hasta arriba de la cabeza
    tubo("riel",a,b,0.028)
    tubo("pata",b,Vector((b.x,b.y,0.0)),0.035)
    box("pie_riel",(0.08,0.30,0.05),Vector((a.x,a.y,0.025)))
# plataforma: plano de la planta de los pies en la pose de arriba
PR=_planta_rest()
dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh(); NV=len(me.vertices)
planta=[h.matrix_world@me.vertices[i].co for s in "LR" for z in ("talon","delante") for i in PR[s][z] if i<NV]
he.to_mesh_clear()
dpl=min(p.dot(NPL) for p in planta)
cen=sum(planta,Vector())/len(planta)
cpl=cen+NPL*(dpl-cen.dot(NPL))-NPL*0.015
box("plataforma",(0.70,0.03,0.50),cpl,MMET,rot=(math.radians(90)-TILT,0,0),bevel=0.006)
box("base_plataforma",(0.70,0.30,0.06),Vector((0,cpl.y+0.02,0.03)))
tubo("soporte_plataforma",cpl-NPL*0.03,Vector((0,cpl.y+0.05,0.05)),0.035)
_b=PB(1.05,0.15); tubo("larguero",Vector((0,cpl.y+0.05,0.04)),Vector((0,(_b-ARRIBA*((_b.z-0.04)/ARRIBA.z)).y,0.04)),0.03)
piso()
def pose(t):
    d=colocar(t); SLED.location=-ARRIBA*d
    for s in "LR": SHW[s]=hombro(s)
    for s,sg in (("L",1),("R",-1)):
        poner_mano(s,GRIP[s]-ARRIBA*d,X*(-sg),FRENTE,-ARRIBA+X*(sg*0.6)+FRENTE*0.3,alinear=True)
    return d
SHW={}
rig.rotation_mode='XYZ'
def fijar_rig():
    loc,rot,sca=rig.matrix_world.decompose(); rig.location=loc; rig.rotation_euler=rot.to_euler('XYZ')
def keys(fr):
    key_brazos(fr); key_pies(fr); SLED.keyframe_insert("location",frame=fr)
    rig.keyframe_insert("location",frame=fr); rig.keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); fijar_rig(); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    print("PROBE D",round(D,3),"LL0",round(LL0,3),"tobillo",tuple(round(v,3) for v in ANK),"plataforma",tuple(round(v,3) for v in cpl))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update(); kf,mp,dors,H,K=angulos(D*t)
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"rodilla°",round(kf),"cadera-tronco°",round(cadera_tronco(D*t)),"tobillo°",round(dors),"cadera",tuple(round(v,3) for v in H),
              "codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("spine02","respaldo","apoyado")],ignorar=())
    revisar_piernas(pose,{"L":"plataforma","R":"plataforma"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.0,0.85),2.2,[i/(NP-1) for i in range(NP)],giro=math.radians(15),ocultar=("disco","manga","travesano_carro")); raise SystemExit
CAMS={"still":((2.9,-2.2,1.9),(0,-0.05,0.75)),"lado":((3.4,0.0,0.9),(0,0.0,0.8)),
      "frente":((0.5,-3.4,1.1),(0,0,0.8)),"pies":((0.8,ANK.y-0.7,ANK.z+0.25),(0.1,ANK.y-0.05,ANK.z-0.02)),
      "pies_lado":((1.3,ANK.y-0.05,ANK.z+0.1),(0.12,ANK.y-0.03,ANK.z-0.02))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0,0.8))
render(EJ["blend"])
