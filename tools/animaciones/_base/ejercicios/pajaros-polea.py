# Ejercicio: Pájaros en polea, cruce inverso (pajaros-polea)
# Referencias: free-exercise-db "Cable Rear Delt Fly" (dominio público, fotos de inicio y fin) y guías de técnica.
# Máquina genérica: dos torres de polea con la polea a la altura de los hombros, a los costados y un poco adelante.
# Técnica: de pie entre las poleas, cables cruzados (la mano izquierda toma el cable de la derecha y al revés). Con los brazos
# casi estirados a la altura de los hombros, ábrelos hacia atrás hasta quedar en cruz, sin encoger los hombros, y vuelve con control.
# Codos apenas doblados y fijos, muñeca recta (C-24) y el brazo no gira sobre su eje.
EJ=dict(id="pajaros-polea", principal="hombro_posterior", secundarios=["espalda_media","trapecio"],
        blend="escena_pajaros_polea.blend",
        luces=[("key",(2.4,1.6,3.2),2.0,150),("fill",(-2.6,-1.6,1.8),3,40),("rim",(-0.8,-2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
Bn=rig.data.bones
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
AX=0.13; ABRE=8.0
ANK=Vector((0,0.0,Bn["foot.L"].head_local.z+0.003))
KF=math.radians(10); SH=math.radians(4)               # rodillas apenas dobladas, tibia un poco adelante
LEAN=math.radians(float(os.environ.get("LEAN","0")))  # tronco erguido
K=ANK+Vector((0,-math.sin(SH),math.cos(SH)))*LS
H=K+Vector((0,math.sin(KF-SH),math.cos(KF-SH)))*LT
rig.matrix_world=Matrix.Translation(H)@Matrix.Rotation(LEAN,4,'X')@Matrix.Translation(-HIPR)
for s,sg in (("L",1),("R",-1)):
    A_=Vector((sg*AX,ANK.y,ANK.z)); poner_pie_rigido(s,A_,rot_pie(s,ABRE),rodilla=A_+Vector((sg*0.03,-0.6,0.45)))
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
ARRIBA=Vector((0,0,1)); FRENTE=Vector((0,-1,0)); X=Vector((1,0,0))
A0=math.radians(float(os.environ.get("A0","-4"))); A1=math.radians(float(os.environ.get("A1","84")))   # de adelante (apenas hacia adentro) a la cruz
BAJA=math.radians(float(os.environ.get("BAJAUA","6")))      # brazos apenas por debajo de la horizontal
FLEX=math.radians(float(os.environ.get("FLEX","14")))       # codos apenas doblados y fijos
def brazo(s,sg,t):
    a=A0+(A1-A0)*t
    ua=(FRENTE*math.cos(a)+Vector((sg,0,0))*math.sin(a)); ua=(ua*math.cos(BAJA)-ARRIBA*math.sin(BAJA)).normalized()
    E=SHW[s]+ua*L1
    m=Matrix.Rotation(-sg*math.pi/2,3,'Z')@Vector((ua.x,ua.y,0)); m=(m-ua*m.dot(ua)).normalized()   # hacia adentro/adelante, en el plano del brazo
    fa=(ua*math.cos(FLEX)+m*math.sin(FLEX)).normalized()      # el codo se dobla apenas en el plano horizontal (la punta del codo mira afuera y atrás)
    P=(-ARRIBA-fa*(-ARRIBA).dot(fa)).normalized()              # palmas hacia abajo
    I=(m-fa*m.dot(fa)-P*m.dot(P)).normalized()                 # el índice hacia adentro, a lo largo de la manija
    W=E+fa*L2; G=W+fa*HB+P*WY
    return ua,E,fa,P,I,G,-m
# ---------- Torres de polea (polea alta) ----------
PX=float(os.environ.get("PX","1.00")); PY=S.y-float(os.environ.get("PY","0.60")); PZ=S.z-float(os.environ.get("PZ","0.04"))
POL={"L":Vector((-PX,PY,PZ)),"R":Vector((PX,PY,PZ))}     # cables cruzados: cada mano toma el de la torre del otro lado
for s,sg in (("L",1),("R",-1)):
    P=POL[s]
    tg=-sg
    box("torre"+s,(0.16,0.20,2.25),Vector((tg*(PX+0.12),PY+0.02,1.125)))
    box("base_torre"+s,(0.40,0.60,0.06),Vector((tg*(PX+0.12),PY+0.02,0.03)))
    cyl("polea"+s,0.045,0.03,P+Vector((tg*0.02,0,0)),rot=(0,math.radians(90),0))
    tubo("soporte_polea"+s,P+Vector((tg*0.02,0,0)),Vector((tg*(PX+0.06),PY,PZ)),0.015)
box("travesano",(2*PX+0.40,0.10,0.08),Vector((0,PY+0.02,2.29)))
CAB={}; MAN={}
for s in "LR":
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0035,depth=1.0,location=(0,0,0.5),vertices=12); c=bpy.context.object; c.name="cable"+s
    c.data.materials.append(MMET)
    for v in c.data.vertices: v.co.z+=0.5
    CAB[s]=c
    e=emp("manija"+s); e.rotation_mode='QUATERNION'; MAN[s]=e
    tubo("manija_tubo"+s,(-0.065,0,0),(0.065,0,0),0.015,m=MGRIP,parent=e)
    tubo("manija_lado"+s+"a",(-0.065,0,0),(-0.03,0,0.07),0.008,parent=e)
    tubo("manija_lado"+s+"b",(0.065,0,0),(0.03,0,0.07),0.008,parent=e)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
def pose(t):
    for s,sg in (("L",1),("R",-1)):
        ua,E,fa,P,I,G,post=brazo(s,sg,t)
        W,E2=poner_mano(s,G,P,I,ua,alinear=True)
        A[s]["pole"].location=E+post*0.6                        # la punta del codo mira siempre afuera: el brazo no gira sobre su eje
        e=MAN[s]; Xm=I; Zm=(POL[s]-G).normalized(); Zm=(Zm-Xm*Zm.dot(Xm)).normalized(); Ym=Zm.cross(Xm)
        e.location=G; e.rotation_quaternion=Matrix((Xm,Ym,Zm)).transposed().to_quaternion()
        top=G+Zm*0.07
        c=CAB[s]; v=top-POL[s]; c.location=POL[s]; c.rotation_euler=v.to_track_quat('Z','Y').to_euler(); c.scale=(1,1,v.length)
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR":
        MAN[s].keyframe_insert("location",frame=fr); MAN[s].keyframe_insert("rotation_quaternion",frame=fr)
        for k in ("location","rotation_euler","scale"): CAB[s].keyframe_insert(k,frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"flexion codo°",round(180-math.degrees((S-e).angle(w-e))),"hombro",tuple(round(v,3) for v in S),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[],ignorar=("cable",))
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.0,1.25),2.6,[i/(NP-1) for i in range(NP)],giro=math.radians(90),ocultar=("torre","base_torre","travesano","polea","soporte_polea","cable")); raise SystemExit
CAMS={"still":((1.6,3.2,2.1),(0,-0.1,1.25)),"lado":((3.2,-0.4,1.5),(0,-0.1,1.25)),"frente":((0.0,-3.8,1.45),(0,0.0,1.3)),"atras":((0.9,1.6,1.7),(0,0,1.35)),"arriba":((0.4,-0.3,3.6),(0,-0.2,1.3)),
      "pies":((0.8,-0.9,0.35),(0.08,0.0,0.12))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.0,1.2))
render(EJ["blend"])
