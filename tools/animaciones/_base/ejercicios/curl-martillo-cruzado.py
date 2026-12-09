# Ejercicio: Curl martillo cruzado (curl-martillo-cruzado)
# Referencias: free-exercise-db "Cross Body Hammer Curl" (dominio público, fotos de inicio y fin) y guías de técnica.
# Técnica: de pie, erguido, una mancuerna en cada mano a los costados con agarre neutro (palmas hacia el cuerpo).
# Alternando los brazos, sube la mancuerna en diagonal hacia el hombro contrario sin girar el brazo (la palma sigue mirando
# hacia el cuerpo); el brazo queda junto al costado y solo se mueve el codo. Baja con control por el mismo camino.
# Muñeca recta (C-24), el brazo no gira sobre su eje (codo con dirección fija) y pies planos y quietos.
EJ=dict(id="curl-martillo-cruzado", principal="biceps", secundarios=["antebrazo"],
        blend="escena_curl_martillo_cruzado.blend",
        luces=[("key",(2.6,-1.6,3.2),2.0,150),("fill",(-2.6,-1.4,1.8),3,40),("rim",(-0.6,2.6,2.6),1.5,110)])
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
A_T=math.radians(float(os.environ.get("ATRONCO","2")))    # de pie, erguido
K_R=math.radians(float(os.environ.get("KROD","6")))        # rodillas sin trabar
S_T=math.radians(float(os.environ.get("STIB","2")))        # tibia vertical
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
    e=emp("mancuerna"+s); MAN[s]=e; e.rotation_mode='QUATERNION'
    tubo("mango"+s,(0,-0.075,0),(0,0.075,0),0.016,m=MGRIP,parent=e)
    for k_ in (-1,1):
        cyl(f"pesa{s}{k_}",0.058,0.05,(0,k_*0.105,0),rot=(math.radians(90),0,0),m=MDISC,parent=e,bevel=0.01)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
SHW={}
ABAJO=Vector((0,0,-1)); ARRIBA=Vector((0,0,1)); ATRAS=Vector((0,1,0)); FRENTE=Vector((0,-1,0)); X=Vector((1,0,0))
PSI0=math.radians(float(os.environ.get("PSI0","6"))); PSI1=math.radians(float(os.environ.get("PSI1","38")))   # abajo la mancuerna cuelga paralela al muslo; al subir, el brazo rota hacia adentro y el antebrazo va en diagonal al hombro contrario
FMAX=math.radians(float(os.environ.get("FMAX","128")))      # flexión del codo arriba (la mancuerna cerca del hombro contrario)
FMIN=math.radians(float(os.environ.get("FMIN","8")))        # abajo: brazo casi estirado, sin trabar
UAF=math.radians(float(os.environ.get("UAF","14")))          # el brazo apenas adelante del costado
def brazo(s,sg,t):
    psi=PSI0+(PSI1-PSI0)*min(1.0,t*1.4)
    Rz=Matrix.Rotation(-sg*psi,3,'Z')
    d=Rz@FRENTE; P=(Rz@Vector((-sg,0,0))).normalized()        # hacia dónde sube el antebrazo / palma hacia el cuerpo
    ua=(ABAJO*math.cos(UAF)+d*math.sin(UAF)+Vector((sg*float(os.environ.get('ULAT','0.14')),0,0))).normalized()
    E=SHW[s]+ua*L1
    th=FMIN+(FMAX-FMIN)*t
    dperp=(d-ua*d.dot(ua)).normalized()
    fa=(ua*math.cos(th)+dperp*math.sin(th)).normalized()       # el antebrazo gira en el plano del codo (sin girar el brazo)
    I=(-ua*math.sin(th)+dperp*math.cos(th)).normalized()      # el pulgar: adelante abajo, arriba al subir
    P=(P-fa*P.dot(fa)-I*P.dot(I)).normalized()
    W=E+fa*L2; G=W+fa*HB+P*WY
    return ua,E,fa,I,P,G,-dperp
def pose(tL,tR=0.0):
    colocar(A_T,K_R,S_T)
    for s in "LR": SHW[s]=hombro(s)
    for (s,sg),t in ((("L",1),tL),(("R",-1),tR)):
        ua,E,fa,I,P,G,post=brazo(s,sg,t)
        poner_mano(s,G,P,I,ua,alinear=True)
        A[s]["pole"].location=E+post*0.6                       # la punta del codo mira siempre atrás: el brazo no gira sobre su eje
        MAN[s].location=G; MAN[s].rotation_quaternion=Vector((0,1,0)).rotation_difference(I)
    return tL
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR": MAN[s].keyframe_insert("location",frame=fr); MAN[s].keyframe_insert("rotation_quaternion",frame=fr)
    rig.keyframe_insert("location",frame=fr); rig.keyframe_insert("rotation_euler",frame=fr)
rig.rotation_mode='XYZ'
def fijar_rig():
    loc,rot,sca=rig.matrix_world.decompose(); rig.location=loc; rig.rotation_euler=rot.to_euler('XYZ')
def alterno(u):
    """u en [0,1): primera mitad sube y baja la izquierda; segunda mitad, la derecha"""
    return (fase(u*2),0.0) if u<0.5 else (0.0,fase((u-0.5)*2))
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(*alterno(fr/N)); fijar_rig(); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"hombro",tuple(round(v,3) for v in SHW["L"]),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),
              "flex codo",round(180-math.degrees((SHW["L"]-e).angle(w-e))),"hombro R",tuple(round(v,3) for v in SHW["R"]),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(lambda t: pose(t,0.0),contactos=[])
    revisar(lambda t: pose(0.0,t),contactos=[])
    revisar_piernas(lambda t: pose(t,0.0),{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    # la 2D muestra el brazo de adelante (derecha del muñeco, vista de frente y un poco de lado); el otro queda abajo
    render_plano(lambda t: pose(0.0,t),(0,0.0,1.0),2.1,[i/(NP-1) for i in range(NP)],lado=-1,giro=math.radians(float(os.environ.get("GIRO2D","-35"))),ocultar=()); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((1.3,-3.0,1.6),(0,0.0,1.0)),"lado":((3.4,0.0,1.1),(0,0.0,1.0)),
      "frente":((0.0,-3.4,1.25),(0,0,1.05)),"cerca":((0.6,-1.4,1.4),(0,0,1.2)),"pies":((0.75,-0.9,0.35),(0.08,0.0,0.15))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0,1.0))
render(EJ["blend"])
