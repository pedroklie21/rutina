# Ejercicio: Remo inclinado con apoyo en el pecho en máquina de discos (remo-inclinado-maquina-discos)
# Técnica: boca abajo sobre el cojín inclinado (~40°), pecho apoyado todo el recorrido, pies firmes en la plataforma.
# Una palanca (T) con manijas neutras a los costados del cojín: desde los brazos colgando, lleva los codos
# hacia atrás y arriba pegados al cuerpo, aprieta la espalda 1 s y baja con control. Muñeca recta.
EJ=dict(id="remo-inclinado-maquina-discos", principal="espalda_media", secundarios=["dorsal","hombro_posterior","biceps"],
        blend="escena_remo_inclinado_maquina_discos.blend",
        luces=[("key",(2.4,2.0,3.2),2.0,150),("fill",(-2.6,0.6,1.8),3,40),("rim",(-1.2,-2.4,2.6),1.5,90)])
# === ESCENA ===
INC=math.radians(40)                      # inclinación del cojín respecto del piso
ROT=math.radians(90)-INC
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(ROT,0,0)
R=rig.rotation_euler.to_matrix()
ARRIBA=R@Vector((0,0,1)); FRENTE=R@Vector((0,-1,0))      # dirección del tronco y hacia donde mira el pecho
PELVIS=Vector((0,0.34,0.95))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
# piernas apenas dobladas, pies apoyados atrás (talón arriba, planta contra la plataforma)
HIPW=rig.matrix_world@pb["upperleg02.L"].head
TOB=HIPW-ARRIBA*0.775
PIE_DIR=(FRENTE*0.97+ARRIBA*0.26).normalized()      # el pie casi a 90° de la pierna, apoyado en la plataforma inclinada
poner_pies((0.13,TOB.y,TOB.z),(0.16,TOB.y-0.5,TOB.z-0.8),(0.13,TOB.y+PIE_DIR.y*0.15,TOB.z+PIE_DIR.z*0.15))
# ---------- Cojín ----------
def contacto(grupo,direc):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi=h.vertex_groups[grupo].index
    ps=[h.matrix_world@v.co for v in me.vertices if any(g.group==gi and g.weight>.5 for g in v.groups)]
    he.to_mesh_clear(); return max(ps,key=lambda p:p.dot(direc))
NIP=contacto("nipple",FRENTE)
PAD_T=0.07; PAD_L=0.46                    # del pecho al abdomen: las piernas y los brazos quedan libres
pad_c=NIP+FRENTE*(PAD_T/2+0.008)-ARRIBA*0.15
box("cojin",(0.26,PAD_T,PAD_L),pad_c,MPAD,rot=(ROT,0,0))
base_pad=pad_c-ARRIBA*(PAD_L/2-0.10)
for sx in (-0.11,0.11): tubo("soporte_cojin",pad_c+FRENTE*0.04+Vector((sx,0,0)),Vector((sx,pad_c.y,0.05)),0.03)   # dos postes: la palanca pasa entre ellos
# plataformas de los pies (una por pie, la palanca pasa entre las dos), alineadas con la planta
import numpy as np
def planta(s,n0):
    """centro y normal de la planta del pie (los vértices más de abajo del pie, ajustados a un plano)"""
    for m_ in h.modifiers:
        if m_.type=='SUBSURF': m_.show_viewport=False
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gs={h.vertex_groups[n_].index for n_ in [f"foot.{s}"]+[g.name for g in h.vertex_groups if g.name.startswith("toe") and g.name.endswith("."+s)]}
    P=np.array([tuple(h.matrix_world@me.vertices[v.index].co) for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gs and g.weight>.5 for g in v.groups)])
    he.to_mesh_clear()
    n=np.array(tuple(n0))
    for _ in range(3):
        d=P@n; Q=P[d>d.max()-0.012]; c=Q.mean(0); w,V=np.linalg.eigh(np.cov((Q-c).T))
        nn=V[:,0]; n=nn if nn@n>0 else -nn
    d=P@n; c=P[d>d.max()-0.004].mean(0)
    return Vector(tuple(c)), Vector(tuple(n)).normalized()
bpy.context.view_layer.update()
for s,sg in (("L",1),("R",-1)):
    A_=rig.matrix_world@pb[f"foot.{s}"].head; T_=rig.matrix_world@pb[f"foot.{s}"].tail; K_=rig.matrix_world@pb[f"lowerleg02.{s}"].head
    f=(T_-A_).normalized(); u=(A_-K_).normalized(); n0=(u-f*u.dot(f)).normalized()     # n0: sale de la planta (aprox.)
    cs,n=planta(s,n0)                                     # plano real de la planta, ajustado a la malla del pie
    c=cs+n*0.016
    fl=(f-n*f.dot(n)).normalized(); X_=n.cross(fl).normalized()
    Mt=Matrix((X_,n,X_.cross(n))).transposed()
    pl=box("plataforma"+s,(0.15,0.03,0.30),c,MMET,rot=Mt.to_euler(),bevel=0.006)
    if MODE=='probe': print('PIEDBG',s,tuple(round(v,3) for v in A_),tuple(round(v,3) for v in T_),tuple(round(v,3) for v in n),tuple(round(v,3) for v in c))
    tubo("poste_plataforma"+s,c+n*0.02,Vector((c.x,c.y+0.10,0.05)),0.022)
box("base",(0.40,0.06,0.04),(0,pad_c.y,0.02)); box("base2",(0.06,0.06,0.04),(0,TOB.y+0.80,0.02))
# ---------- Palanca en T: eje atrás en el piso, manijas adelante; el recorrido de las manos es casi recto ----------
GX=S.x+0.07
INI=Vector((GX, S.y+0.03, S.z-0.60))            # brazos colgando, manos debajo de los hombros
PIV=Vector((0,TOB.y+0.80,0.05))                  # eje lejos atrás en el piso: arco de radio largo = línea casi recta
RAD=math.hypot(INI.y-PIV.y,INI.z-PIV.z)
TH0=math.atan2(INI.z-PIV.z,INI.y-PIV.y)
DZ=0.32                                           # recorrido de las manijas: de brazos colgando al pecho
th1=math.asin(max(-1,min(1,(INI.z+DZ-PIV.z)/RAD)))
TH1=math.pi-th1 if math.cos(TH0)<0 else th1
def manija(t):
    th=TH0+(TH1-TH0)*t
    return Vector((0,PIV.y+RAD*math.cos(th),PIV.z+RAD*math.sin(th))), th-TH0
LEV=emp("palanca",PIV.copy())
loc0=INI-Vector((INI.x,PIV.y,PIV.z))
TZ=loc0.z-0.14                                   # travesaño por debajo de las manijas: nunca toca el cojín
tubo("palanca_tubo",(0,0,0),(0,loc0.y,TZ),0.03,parent=LEV)
tubo("travesano",(-GX,loc0.y,TZ),(GX,loc0.y,TZ),0.022,parent=LEV)
for sg in (1,-1):
    tubo("subida",(sg*GX,loc0.y,TZ),(sg*GX,loc0.y+0.115,loc0.z-0.01),0.018,parent=LEV)   # se une a la manija detrás del meñique
    tubo("manija",(sg*GX,loc0.y+0.125,loc0.z),(sg*GX,loc0.y-0.09,loc0.z),0.016,m=MGRIP,parent=LEV)
tubo("manga",(0,loc0.y,TZ),(0,loc0.y-0.34,TZ),0.026,parent=LEV)
discos("disco",(0,loc0.y-0.16,TZ),(0,-1,0),parent=LEV,n=2)
piso()
def pose(t):
    c,dth=manija(t); LEV.rotation_euler=(dth,0,0)
    Rl=Matrix.Rotation(dth,3,'X')
    for s,sg in (("L",1),("R",-1)):
        G=PIV+Rl@(Vector((sg*GX,loc0.y,loc0.z)))
        I=Rl@Vector((0,-1,0))                      # manija hacia adelante, gira con la palanca
        poner_mano(s,G,Vector((-sg,0,0)),I,Vector((sg*0.25,0.7,1.0)),alinear=True)
def keys(fr):
    key_brazos(fr); LEV.keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        hy=(rig.matrix_world@pb["wrist.L"].matrix).col[1].xyz; fa=(w-e).normalized()
        G_,_=manija(t)
        print("PROBE",t,"manija",tuple(round(v,3) for v in G_),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"hombro",tuple(round(v,3) for v in S),"mano-antebrazo°",round(math.degrees(hy.angle(fa)),1),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("nipple","cojin","apoyado"),("foot.L","plataformaL","apoyado"),("foot.R","plataformaR","apoyado")],trayectoria=lambda t: manija(t)[0]); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))   # posturas de la 2D
    render_plano(pose,(0,0.25,0.62),2.15,[i/(NP-1) for i in range(NP)],giro=math.radians(20)); raise SystemExit
# ---------- Cámaras ----------
HAND=manija(float(argv[1]) if len(argv)>1 and MODE!="anim" else 0.0)[0]+Vector((GX,0,0))
CAMS={"still":((2.5,2.3,2.2),(0,0.05,0.72)),"lado":((3.2,0.15,0.9),(0,0.15,0.75)),
      "frente":((0.6,-3.0,1.3),(0,0.0,0.8)),"atras":((0.0,3.0,2.2),(0,0.0,0.8)),
      "cerca":(HAND+Vector((0.45,-0.25,0.10)),HAND),"pies":(Vector((0.9,TOB.y-0.25,0.45)),Vector((0.1,TOB.y+0.05,TOB.z-0.05)))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.05,0.8))
render(EJ["blend"])
