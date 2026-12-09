# Ejercicio: Remo con dos mancuernas inclinado (remo-mancuernas-inclinado)
# Referencias: free-exercise-db "Bent Over Two-Dumbbell Row" (dominio público, fotos de inicio y fin) y guías de técnica.
# Técnica: de pie, pies a la anchura de la cadera, rodillas apenas dobladas; el tronco se inclina hacia adelante desde la cadera
# (~50°) con la espalda recta y queda quieto. Brazos colgando debajo de los hombros con una mancuerna en cada mano, agarre neutro
# (palmas hacia el cuerpo). Tira de las mancuernas hacia la cintura con los codos cerca del cuerpo; el antebrazo queda vertical
# todo el recorrido (la mano debajo del codo) y la muñeca recta (C-24). Pies planos y quietos.
EJ=dict(id="remo-mancuernas-inclinado", principal="espalda_media", secundarios=["dorsal","hombro_posterior","biceps"],
        blend="escena_remo_mancuernas_inclinado.blend",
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
A_T=math.radians(float(os.environ.get("ATRONCO","50")))   # inclinación del tronco (fija)
K_R=math.radians(float(os.environ.get("KROD","22")))       # rodillas apenas dobladas
S_T=math.radians(float(os.environ.get("STIB","4")))        # tibia casi vertical: la cadera va atrás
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
# ---------- Mancuernas ----------
MAN={}
for s,sg in (("L",1),("R",-1)):
    e=emp("mancuerna"+s); MAN[s]=e
    tubo("mango"+s,(0,-0.075,0),(0,0.075,0),0.016,m=MGRIP,parent=e)
    for k_ in (-1,1):
        cyl(f"pesa{s}{k_}",0.063,0.05,(0,k_*0.105,0),rot=(math.radians(90),0,0),m=MDISC,parent=e,bevel=0.01)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
SHW={}
ANG1=math.radians(float(os.environ.get("ANG1","74")))     # el brazo sube hacia atrás hasta pasar la línea del tronco
ABD0=math.radians(float(os.environ.get("ABD0","4"))); ABD1=math.radians(float(os.environ.get("ABD1","22")))   # brazos colgando rectos; al subir, los codos se abren apenas para pasar junto a la cadera
ABAJO=Vector((0,0,-1)); ATRAS=Vector((0,1,0)); FRENTE=Vector((0,-1,0))
def pose(t):
    colocar(A_T,K_R,S_T)
    for s in "LR": SHW[s]=hombro(s)
    ang=ANG1*t
    for s,sg in (("L",1),("R",-1)):
        ua=(ABAJO*math.cos(ang)+ATRAS*math.sin(ang)); abd=ABD0+(ABD1-ABD0)*t; ua=(ua*math.cos(abd)+Vector((sg,0,0))*math.sin(abd)).normalized()
        E=SHW[s]+ua*L1
        post=(ATRAS*math.cos(ang)+Vector((0,0,1))*math.sin(ang)); post=(post-ua*post.dot(ua)).normalized()   # punta del codo
        # el antebrazo solo se dobla en el plano del codo (hacia adelante, lejos de la punta del codo), lo más vertical posible
        fl=min((math.radians(d) for d in range(6,151)),key=lambda f_:(ua*math.cos(f_)-post*math.sin(f_)).angle(ABAJO))
        fa=(ua*math.cos(fl)-post*math.sin(fl)).normalized()
        W=E+fa*L2                                              # antebrazo lo más vertical que permite el codo: la mancuerna cuelga
        P=Vector((-sg,0,0))                                   # palma hacia el cuerpo (agarre neutro)
        G=W+fa*HB+P*WY
        poner_mano(s,G,P,FRENTE,ua,alinear=True)
        A[s]["pole"].location=E+post*0.6     # fija la dirección del codo: con el brazo casi estirado el brazo no gira sobre su eje
        MAN[s].location=G
    return t
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR": MAN[s].keyframe_insert("location",frame=fr)
    rig.keyframe_insert("location",frame=fr); rig.keyframe_insert("rotation_euler",frame=fr)
rig.rotation_mode='XYZ'
def fijar_rig():
    loc,rot,sca=rig.matrix_world.decompose(); rig.location=loc; rig.rotation_euler=rot.to_euler('XYZ')
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); fijar_rig(); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"hombro",tuple(round(v,3) for v in SHW["L"]),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),
              "flex codo",round(180-math.degrees((SHW["L"]-e).angle(w-e))),"mancuerna",tuple(round(v,3) for v in MAN["L"].location),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.0,0.85),2.1,[i/(NP-1) for i in range(NP)],giro=math.radians(15),ocultar=("mancuernaR","mangoR","pesaR-1","pesaR1")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.5,2.3,2.1),(0,-0.12,0.9)),"lado":((3.4,0.0,0.95),(0,0.0,0.85)),
      "frente":((0.4,-3.4,1.1),(0,0,0.85)),"atras":((1.2,3.0,1.6),(0,0,0.9)),"pies":((0.75,-0.9,0.35),(0.08,0.0,0.15))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0,0.8))
render(EJ["blend"])
