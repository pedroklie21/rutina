# Ejercicio: Peso muerto rumano en máquina Smith (peso-muerto-rumano-smith)
# Referencias: StrengthLog, Rep Fitness y Garage Gym Reviews (guías de Smith RDL / stiff-leg). Smith genérica de guía vertical.
# Técnica: de pie, pies a la anchura de la cadera debajo de la barra, agarre prono justo por fuera de las piernas.
# Tibias verticales; las rodillas se doblan un poco empujando muslos y glúteos hacia atrás y el tronco se inclina con la
# espalda recta (corrección de Pedro, 7 dic). La barra baja pegada a las piernas, por la guía vertical, hasta debajo de las rodillas,
# y la cadera vuelve adelante para subir. Brazos colgando, pies planos y quietos.
EJ=dict(id="peso-muerto-rumano-smith", principal="isquios", secundarios=["gluteos","lumbar"],
        blend="escena_peso_muerto_rumano_smith.blend",
        luces=[("key",(2.6,-1.4,3.2),2.0,150),("fill",(-2.6,-1.2,1.8),3,40),("rim",(-0.6,2.6,2.6),1.5,110)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
Bn=rig.data.bones
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2      # centro de las caderas en reposo
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length    # muslo
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length          # tibia
AX=0.135; ABRE=8.0                                   # tobillos a la anchura de la cadera, puntas un poco afuera
ANK_Z=Bn["foot.L"].head_local.z
ANK=Vector((0,0.0,ANK_Z+0.003))
Y_BAR=float(os.environ.get("YBAR","-0.168"))          # la guía de la barra: pegada a las piernas (se ajusta abajo con la malla)
GX=0.235                                              # agarre justo por fuera de las piernas
# Corrección de Pedro (7 dic): de la rodilla para abajo la pierna queda vertical; las rodillas se doblan
# empujando muslos y glúteos hacia atrás de forma natural, y la barra pasa muy cerca de las piernas.
A_MAX=math.radians(float(os.environ.get("AMAX","76")))   # inclinación del tronco abajo
K0,K1=math.radians(5),math.radians(28)               # rodillas: casi estiradas → dobladas ~28°
S0,S1=math.radians(1),math.radians(3)                # tibia: vertical (apenas adelante)
def cadera(a,k,s_):
    K=ANK+Vector((0,-math.sin(s_),math.cos(s_)))*LS
    return K+Vector((0,math.sin(k-s_),math.cos(k-s_)))*LT, s_
def colocar(a,k,s_):
    H,_=cadera(a,k,s_)
    rig.matrix_world=Matrix.Translation(H)@Matrix.Rotation(a,4,'X')@Matrix.Translation(-HIPR)
    for s,sg in (("L",1),("R",-1)):
        A_=Vector((sg*AX,ANK.y,ANK.z)); K_=A_+Vector((sg*0.02,-0.6,0.45))
        poner_pie_rigido(s,A_,rot_pie(s,ABRE),rodilla=K_)
    bpy.context.view_layer.update()
    return H,s_
# ---------- Máquina Smith genérica ----------
RX=0.62                                               # guías a los costados
for sg in (1,-1):
    cyl("guia",0.022,2.10,(sg*RX,Y_BAR,1.05))
    box("poste",(0.07,0.07,2.15),(sg*(RX+0.10),Y_BAR+0.02,1.075))
    box("base",(0.08,0.95,0.06),(sg*(RX+0.10),Y_BAR+0.02,0.03))
box("techo",(2*RX+0.27,0.08,0.07),(0,Y_BAR+0.02,2.18))
BAR=emp("barra",(0,Y_BAR,1.0))
cyl("barra_tubo",0.0145,2.0,(0,0,0),rot=(0,math.radians(90),0),parent=BAR)
for sg in (1,-1):
    box("carro",(0.07,0.06,0.10),(sg*RX,0,0.0),parent=BAR)
    cyl("manga",0.025,0.30,(sg*0.85,0,0),rot=(0,math.radians(90),0),parent=BAR)
    discos("disco",(sg*0.74,0,0),(sg,0,0),parent=BAR,n=1,r=0.165)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
PALMA=Vector((0,1,0))
def pose(t):
    a=A_MAX*t; k=K0+(K1-K0)*t; s_=S0+(S1-S0)*t
    colocar(a,k,s_)
    for s in "LR": SHW[s]=hombro(s)
    # altura de la barra: los brazos cuelgan casi estirados desde los hombros
    def dist(z):
        mx=0
        for s,sg in (("L",1),("R",-1)):
            W,E=poner_mano(s,(sg*GX,Y_BAR,z),PALMA,Vector((-sg,0,0)),Vector((sg*0.3,1,0)),alinear=False)
            mx=max(mx,(W-SHW[s]).length)
        return mx
    LMAX=(L1+L2)*0.997
    lo,hi=0.05,1.4
    for _ in range(30):
        m_=(lo+hi)/2
        if dist(m_)>LMAX: lo=m_
        else: hi=m_
    z=(lo+hi)/2; BAR.location.z=z
    for s,sg in (("L",1),("R",-1)):
        poner_mano(s,(sg*GX,Y_BAR,z),PALMA,Vector((-sg,0,0)),Vector((sg*0.3,1,0)),alinear=True)
    return z
SHW={}
def keys(fr):
    key_brazos(fr); key_pies(fr); BAR.keyframe_insert("location",frame=fr)
    rig.keyframe_insert("location",frame=fr); rig.keyframe_insert("rotation_euler",frame=fr)
rig.rotation_mode='XYZ'
def fijar_rig():
    """matrix_world → location/rotation (para poder poner claves)"""
    loc,rot,sca=rig.matrix_world.decompose(); rig.location=loc; rig.rotation_euler=rot.to_euler('XYZ')
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); fijar_rig(); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="holgura":
    gi={h.vertex_groups[g].index for g in h.vertex_groups.keys() if g.startswith(("upperleg","lowerleg"))}
    for t in [i/10 for i in range(11)]:
        z=pose(t); bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
        ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>.3 for g in v.groups)]
        he.to_mesh_clear()
        cerca=[p.y for p in ps if abs(p.z-z)<0.02 and abs(abs(p.x)-0.13)<0.10]
        print("HOLGURA t",t,"barra z",round(z,3),"frente pierna y",round(min(cerca),3) if cerca else None)
    raise SystemExit
if MODE=="probe":
    for t in (0,0.25,0.5,0.75,1):
        z=pose(t); bpy.context.view_layer.update(); a=A_MAX*t; k=K0+(K1-K0)*t; H,s_=cadera(a,k,S0+(S1-S0)*t)
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"barra z",round(z,3),"tronco°",round(math.degrees(a)),"rodilla°",round(math.degrees(k)),"tibia°",round(math.degrees(s_),1),
              "cadera",tuple(round(v,3) for v in H),"hombro",tuple(round(v,3) for v in SHW["L"]),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[],trayectoria=lambda t: (pose(t),BAR.location.copy())[1])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.05,0.85),2.1,[i/(NP-1) for i in range(NP)],giro=math.radians(15),ocultar=("disco","manga","guia","poste","base","techo","carro")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.7,2.1,1.75),(0,0.02,0.72)),"lado":((3.4,0.0,0.85),(0,0.05,0.75)),
      "frente":((0.5,-3.4,1.0),(0,0,0.75)),"pies":((0.75,-0.9,0.35),(0.08,0.0,0.15)),"pies_lado":((1.2,-0.05,0.25),(0.1,-0.02,0.12))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0,0.8))
render(EJ["blend"])
