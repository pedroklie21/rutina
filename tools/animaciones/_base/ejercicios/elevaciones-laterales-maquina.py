# Ejercicio: Elevaciones laterales en máquina (elevaciones-laterales-maquina)
# Referencias: guías de técnica de la máquina de elevaciones laterales sentado (deltoides lateral).
# Máquina genérica de selector: dos palancas con el eje delante de cada hombro (en línea con la articulación),
# almohadilla por fuera del brazo, cerca del codo, y manija vertical adelante.
# Técnica: sentado con la espalda en el respaldo, pies planos. Codos doblados a ~90° con los antebrazos hacia adelante,
# agarre neutro. Sube los codos hacia los lados hasta la altura de los hombros, sin encogerlos, y baja con control.
# Las muñecas no se doblan (C-24): todo el brazo gira como una pieza alrededor del hombro.
EJ=dict(id="elevaciones-laterales-maquina", principal="hombro_lateral", secundarios=["trapecio"],
        blend="escena_elevaciones_laterales_maquina.blend",
        luces=[("key",(2.6,-1.8,3.2),2.0,150),("fill",(-2.6,-1.4,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True   # la mano en línea con el antebrazo sin oscilar entre dos posturas
# === ESCENA ===
import numpy as np
pies_rigidos()
REC=math.radians(6)                          # tronco casi vertical, apoyado en el respaldo
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(-REC,0,0)
R=rig.rotation_euler.to_matrix()
ARRIBA=R@Vector((0,0,1)); FRENTE=R@Vector((0,-1,0)); X=Vector((1,0,0)); ATRAS=-FRENTE
PELVIS=Vector((0,0.10,0.47))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
def verts(grupos,peso=.4,filtro=None):
    """vértices (mundo) de los grupos, en la pose actual"""
    grupos=[grupos] if isinstance(grupos,str) else grupos
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear()
    return [p for p in ps if filtro(p)] if filtro else ps
# ---------- Piernas: rodillas a ~95°, pies planos en el piso, un poco por delante de las rodillas ----------
ANKZ=rig.data.bones["foot.L"].head_local.z+0.003
def colocar_piernas():
    # pies planos y quietos en el piso (pie rígido, C-22), rodillas a ~90°
    bpy.context.view_layer.update()
    HIP=rig.matrix_world@pb["upperleg01.L"].head
    for s_,sg in (("L",1),("R",-1)):
        A_=Vector((sg*0.17,HIP.y-0.47,ANKZ)); Rf=rot_pie(s_,10)
        poner_pie_rigido(s_,A_,Rf,rodilla=A_+Vector((sg*float(os.environ.get('RODX','0.04')),-0.6,0.9)))
colocar_piernas()
bpy.context.view_layer.update()
# ---------- Asiento y respaldo calculados desde el cuerpo (tangentes a glúteos/muslos y a la espalda) ----------
# pecho arriba: un poco de extensión en la espalda alta (la cabeza queda más cerca del respaldo)
PECHO=float(os.environ.get("PECHO","-4"))
for bn in ("spine01","spine02"): pb[bn].rotation_mode='XYZ'; pb[bn].rotation_euler=(math.radians(PECHO),0,0)
bpy.context.view_layer.update()
RODILLA=rig.matrix_world@pb["lowerleg01.L"].head
Y_FRENTE=RODILLA.y+0.14                                   # el asiento termina 14 cm antes de la rodilla (detrás del hueco de la rodilla)
HIPY=(rig.matrix_world@pb["upperleg01.L"].head).y
nalgas=verts(["pelvis.L","pelvis.R","upperleg01.L","upperleg01.R","upperleg02.L","upperleg02.R"],.3,filtro=lambda p: abs(p.x)<0.20)
gl=[p for p in nalgas if p.y>HIPY-0.03]                    # glúteos (atrás de la cadera)
mu=[p for p in nalgas if Y_FRENTE<p.y<HIPY-0.15]           # parte de abajo del muslo, sobre el asiento
mejor=None
for t10 in range(-80,121,5):                              # inclinación del asiento que toca a la vez glúteos y muslos
    t_=math.radians(t10/10); n_=Vector((0,math.sin(t_),math.cos(t_)))
    d=min(p.dot(n_) for p in gl)-min(p.dot(n_) for p in mu)
    if mejor is None or abs(d)<abs(mejor[1]): mejor=(t_,d)
TILT=mejor[0]
NS=Vector((0,math.sin(TILT),math.cos(TILT)))             # normal del asiento (hacia arriba)
hs=min(p.dot(NS) for p in gl+mu)                          # plano del asiento: p·NS = hs
def plano_respaldo():
    """ángulo del respaldo (desde la vertical) que toca a la vez la espalda alta y los glúteos"""
    alta=verts(["spine01","spine02","spine03"],filtro=lambda p: abs(p.x)<0.12)
    baja=verts(["pelvis.L","pelvis.R","spine04","spine05"],filtro=lambda p: abs(p.x)<0.14)
    mejor=None
    for a10 in range(0,401,5):
        a=math.radians(a10/10); n=Vector((0,math.cos(a),-math.sin(a)))
        d=max(p.dot(n) for p in alta)-max(p.dot(n) for p in baja)
        if mejor is None or abs(d)<abs(mejor[1]): mejor=(a,d)
    a=mejor[0]; n=Vector((0,math.cos(a),-math.sin(a)))
    return a,n,max(p.dot(n) for p in alta+baja)
ANG,NB,hb=plano_respaldo()                                # plano del respaldo: p·NB = hb (NB hacia atrás)
UB=Vector((0,math.sin(ANG),math.cos(ANG)))                 # a lo largo del respaldo, hacia arriba
log("Respaldo a",round(math.degrees(ANG),1),"° de la vertical · asiento a",round(math.degrees(TILT),1),"° (+ = sube hacia adelante)")
# ---------- Cabeza: mirada al frente (el respaldo llega a la espalda alta; la cabeza no se apoya) ----------
NECK=["neck01","neck02","neck03","head"]
for bn in NECK: pb[bn].rotation_mode='XYZ'
def _cab(a):
    for bn in NECK: pb[bn].rotation_euler=(math.radians(a/4),0,0)
    bpy.context.view_layer.update()
    return (rig.matrix_world.to_3x3()@pb["head"].matrix.to_3x3().col[1]).angle(Vector((0,0,1)))
a=min(range(-30,31,2),key=_cab); _cab(a)
log("Cabeza: giro del cuello",a,"° para mirar al frente")
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
# ---------- Recorrido: todo el brazo gira alrededor de un eje que pasa por el hombro y apunta adelante ----------
AB0=math.radians(float(os.environ.get('AB0','14'))); AB1=math.radians(float(os.environ.get('AB1','84')))
def mirror(v): return Vector((-v.x,v.y,v.z))
def eje(s):
    a=FRENTE.copy(); return a if (Matrix.Rotation(0.3,3,a)@(-ARRIBA)).x*(1 if s=="L" else -1)>0 else -a
AXE={s:eje(s) for s in "LR"}
SG={"L":1,"R":-1}
def brazo(s,ab):
    Rr=Matrix.Rotation(ab,3,AXE[s])
    UA=Rr@(-ARRIBA); FA=Rr@FRENTE; P=Rr@(-X*SG[s]); I=Rr@ARRIBA
    E=SHW[s]+UA*L1; W=E+FA*L2; G=W+FA*HB+P*WY
    return Rr,UA,FA,P,I,E,W,G
def ang(t): return AB0+(AB1-AB0)*t
def pose(t):
    for s in "LR":
        Rr,UA,FA,P,I,E,W,G=brazo(s,ang(t))
        LEV[s].rotation_quaternion=Matrix.Rotation(ang(t)-AB0,3,AXE[s]).to_quaternion()
        poner_mano(s,G,P,I,UA,alinear=True)
# ---------- Máquina ----------
Y_ATRAS=PELVIS.y+0.16
c_seat=Vector((0,(Y_FRENTE+Y_ATRAS)/2,0)); c_seat.z=(hs-c_seat.y*NS.y)/NS.z
box("asiento",(0.38,(Y_ATRAS-Y_FRENTE)/math.cos(TILT),0.07),c_seat-NS*0.035,MPAD,rot=(-TILT,0,0))
p_low=c_seat+Vector((0,0.20,0.02)); p_low=p_low+NB*(hb-p_low.dot(NB))
LB=float(os.environ.get('LB','0.70'))
c_back=p_low+UB*(LB/2)+NB*0.04
box("respaldo",(0.24,0.08,LB),c_back,MPAD,rot=(-ANG,0,0))
box("base_central",(0.08,0.90,0.05),(0,c_seat.y+0.05,0.025))
tubo("poste_asiento",(0,c_seat.y,0.05),(0,c_seat.y,c_seat.z-0.07),0.035)
tubo("soporte_respaldo",c_back+NB*0.05-UB*0.15,Vector((0,c_back.y+0.25,0.05)),0.03)
DPIV=float(os.environ.get('DPIV','0.60'))                # el eje de cada palanca, delante del hombro
LEV={}
for s in "LR":
    sg=SG[s]; S_=SHW[s]; P0=S_+AXE[s]*0*0+FRENTE*DPIV
    e=emp("palanca"+s,P0.copy()); e.rotation_mode='QUATERNION'; LEV[s]=e
    Rr,UA,FA,P,I,E,W,G=brazo(s,AB0)
    AFU=-P                                                  # hacia afuera del brazo
    pad=E-UA*0.06+AFU*0.075                                  # almohadilla por fuera del brazo, cerca del codo
    tubo("almohadilla"+s,(pad-FA*0.06)-P0,(pad+FA*0.13)-P0,0.045,m=MPAD,parent=e)
    q=pad+FA*0.13                                           # de la almohadilla sale el travesaño hacia adelante
    k=P0+UA*(P0-q).dot(-UA)*0+ (q-P0)-FA*(q-P0).dot(FA)     # codo de la palanca: a la altura del eje, en la línea radial
    tubo("travesano"+s,q-P0,k-P0,0.028,parent=e)
    tubo("radio"+s,k-P0,Vector((0,0,0)),0.032,parent=e)
    hp=G+AFU*0.0                                            # manija vertical en la palma
    tubo("manija"+s,(hp-I*0.075)-P0,(hp+I*0.085)-P0,0.016,m=MGRIP,parent=e)
    top=hp+I*0.085; tubo("union"+s,top-P0,(top+AFU*(0.075+0.03))-P0,0.016,parent=e)
    tubo("union2"+s,(top+AFU*0.105)-P0,(top+AFU*0.105-FA*((top+AFU*0.105-q).dot(FA)))-P0,0.016,parent=e)
    # eje: cubo en el pivote, sostenido por un poste inclinado que baja hacia adelante (lejos del brazo y de la palanca)
    tubo("cubo"+s,P0-FRENTE*0.03,P0+FRENTE*0.07,0.042)
    base=Vector((sg*(abs(P0.x)+0.06),P0.y-0.42,0.05))
    tubo("poste"+s,P0+FRENTE*0.07,base,0.035)
tubo("travesano_piso",Vector((-(abs(SHW["L"].x)+0.06),SHW["L"].y-DPIV-0.42,0.04)),Vector(((abs(SHW["L"].x)+0.06),SHW["L"].y-DPIV-0.42,0.04)),0.035)
box("pila_placas",(0.26,0.16,0.62),Vector((0,c_back.y+0.40,0.42)),MDISC)
box("torre_pila",(0.36,0.24,1.55),Vector((0,c_back.y+0.56,0.78)))
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR": LEV[s].keyframe_insert("rotation_quaternion",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head; s_=rig.matrix_world@pb["upperarm01.L"].head
        log("PROBE",t,"abd°",round(math.degrees(ang(t))),"codo",tuple(round(v,3) for v in e),"altura codo-hombro cm",round((e-s_).z*100,1),
            "flex codo",round(180-math.degrees((s_-e).angle(w-e))),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("spine02","respaldo","apoyado"),("upperleg01.L","asiento","apoyado"),("upperleg01.R","asiento","apoyado")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.05,1.0),2.2,[i/(NP-1) for i in range(NP)],giro=math.radians(-90),ocultar=("pila_placas","torre_pila","posteL","posteR","travesano_piso","cuboL","cuboR","radioL","radioR")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.3,-2.0,2.25),(0,0.05,0.95)),"frente":((0.0,-3.4,1.25),(0,0.0,1.05)),"lado":((3.2,0.0,1.15),(0,0.0,0.95)),
      "atras":((0.9,3.0,2.4),(0,0.0,1.1)),"pies":((0.9,-1.4,0.45),(0.15,-0.4,0.15)),"arriba":((1.2,-1.0,3.3),(0,0.1,1.1))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.0,1.0))
render(EJ["blend"])
