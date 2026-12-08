# Ejercicio: Cruces en polea baja (cruces-polea-baja)
# Referencias: free-exercise-db "Low Cable Crossover" (dominio público, fotos de inicio y fin) y guías de técnica.
# Máquina genérica: dos torres de polea con la polea abajo, a los costados y un poco por detrás.
# Técnica: de pie entre las poleas, pies a la anchura de la cadera, rodillas apenas dobladas, pecho arriba.
# Desde los brazos abajo a los costados, sube las manos en arco hacia adelante y hacia adentro hasta juntarlas frente al
# pecho alto, con los codos un poco doblados y fijos (el movimiento es del hombro), y baja con control.
EJ=dict(id="cruces-polea-baja", principal="pecho", secundarios=["hombro_frontal"],
        blend="escena_cruces_polea_baja.blend",
        luces=[("key",(2.4,-2.0,3.2),2.0,150),("fill",(-2.6,-1.6,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
os.environ.setdefault("APRIETE","0.85")
# === ESCENA ===
pies_rigidos()
Bn=rig.data.bones
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
AX=0.13; ABRE=8.0
ANK=Vector((0,0.0,Bn["foot.L"].head_local.z+0.003))
KF=math.radians(10); SH=math.radians(4)               # rodillas apenas dobladas, tibia un poco adelante
LEAN=math.radians(float(os.environ.get("LEAN","6")))  # tronco apenas inclinado hacia adelante
K=ANK+Vector((0,-math.sin(SH),math.cos(SH)))*LS
H=K+Vector((0,math.sin(KF-SH),math.cos(KF-SH)))*LT
rig.matrix_world=Matrix.Translation(H)@Matrix.Rotation(LEAN,4,'X')@Matrix.Translation(-HIPR)
for s,sg in (("L",1),("R",-1)):
    A_=Vector((sg*AX,ANK.y,ANK.z)); poner_pie_rigido(s,A_,rot_pie(s,ABRE),rodilla=A_+Vector((sg*0.03,-0.6,0.45)))
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
# ---------- Recorrido de las manos: arco alrededor del hombro con el codo fijo (un poco doblado) ----------
REACH=(L1+L2)*0.93+HB                                 # del hombro al agarre: codos un poco doblados
D0=Vector((0.42,-0.20,-0.88)).normalized()            # abajo: brazos a los costados, un poco adelante y afuera
D1=Vector((-0.22,-0.97,-0.04)).normalized()           # arriba: frente al pecho alto, a la altura de los hombros; las manos se juntan
def direc(t,s):
    q0=D0.to_track_quat('Z','Y'); q1=D1.to_track_quat('Z','Y')
    d=(q0.slerp(q1,t)@Vector((0,0,1))).normalized()
    return d if s=="L" else Vector((-d.x,d.y,d.z))
DW=math.sqrt(L1*L1+L2*L2+2*L1*L2*math.cos(math.radians(20)))   # codo fijo a ~20° de flexión en todo el recorrido
_cache={}
def agarre(t,s):
    k=(round(t,5),s)
    if k in _cache: return _cache[k]
    sg=1 if s=="L" else -1; P=palma(t,s); I=Vector((-sg,0,0)); I=(I-P*I.dot(P)).normalized(); D=Vector((sg*0.7,0.4,-0.6))
    lo,hi=0.3,0.8
    for _ in range(25):                                 # largo del brazo hasta el agarre que deja el codo a 20°
        r=(lo+hi)/2; W,E=poner_mano(s,SHW[s]+direc(t,s)*r,P,I,D,alinear=True)
        if (W-SHW[s]).length>DW: hi=r
        else: lo=r
    _cache[k]=SHW[s]+direc(t,s)*((lo+hi)/2); return _cache[k]
def palma(t,s):
    sg=1 if s=="L" else -1
    p0=Vector((-sg*float(os.environ.get('P0X','1.0')),-float(os.environ.get('P0Y','0.2')),0)); p1=Vector((-sg*float(os.environ.get('P1X','1.0')),-0.2,float(os.environ.get('P1Z','0.6'))))
    p=p0*(1-t)+p1*t   # abajo: palmas adentro y un poco adelante; arriba: hacia adentro y arriba
    d=direc(t,s); p=p-d*p.dot(d); return p.normalized()
# ---------- Torres de polea ----------
PX=0.95; PY=0.05; PZ=0.14
POL={"L":Vector((PX,PY,PZ)),"R":Vector((-PX,PY,PZ))}
for s,sg in (("L",1),("R",-1)):
    P=POL[s]
    box("torre"+s,(0.16,0.20,2.10),Vector((sg*(PX+0.12),PY+0.02,1.05)))
    box("base_torre"+s,(0.40,0.60,0.06),Vector((sg*(PX+0.12),PY+0.02,0.03)))
    cyl("polea"+s,0.045,0.03,P+Vector((sg*0.02,0,0)),rot=(0,math.radians(90),0))
    tubo("soporte_polea"+s,P+Vector((sg*0.02,0,0)),Vector((sg*(PX+0.06),PY,PZ)),0.015)
box("travesano",(2*PX+0.40,0.10,0.08),Vector((0,PY+0.02,2.14)))
# cable (cilindro de largo 1 que se estira cada cuadro) y manija en D
CAB={}; MAN={}
for s in "LR":
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0035,depth=1.0,location=(0,0,0.5),vertices=12); c=bpy.context.object; c.name="cable"+s
    c.data.materials.append(MMET)
    for v in c.data.vertices: v.co.z+=0.5                # de 0 a 1 en z: el origen queda en la polea
    CAB[s]=c
    e=emp("manija"+s); e.rotation_mode='QUATERNION'; MAN[s]=e
    tubo("manija_tubo"+s,(-0.06,0,0),(0.06,0,0),0.015,m=MGRIP,parent=e)
    tubo("manija_lado"+s+"a",(-0.06,0,0),(-0.06,0,0.07),0.008,parent=e)
    tubo("manija_lado"+s+"b",(0.06,0,0),(0.06,0,0.07),0.008,parent=e)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
def pose(t):
    for s,sg in (("L",1),("R",-1)):
        G=agarre(t,s); P=palma(t,s); I=Vector((-sg,0,0))
        I=(I-P*I.dot(P)).normalized()
        D=Vector((sg*0.7,0.4,-0.6))                        # codos afuera y un poco atrás-abajo
        W,E=poner_mano(s,G,P,I,D,alinear=True)
        # la manija sigue a la mano: su eje es el del agarre; el cable sale del centro de la manija hacia la polea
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
        codo=180-math.degrees((S-e).angle(w-e))
        print("PROBE t",t,"agarre",tuple(round(v,3) for v in agarre(t,"L")),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"flexion codo°",round(codo),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[],ignorar=("cable",))
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,-0.10,1.0),2.1,[i/(NP-1) for i in range(NP)],giro=math.radians(-30),ocultar=("torre","base_torre","travesano","polea","soporte_polea","cableL")); raise SystemExit
CAMS={"still":((2.3,-3.0,1.75),(0,-0.10,1.0)),"lado":((3.4,-0.1,1.1),(0,-0.1,1.0)),"frente":((0.3,-3.6,1.3),(0,-0.1,1.0)),
      "pies":((0.8,-0.9,0.35),(0.08,0.0,0.12))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.1,1.0))
render(EJ["blend"])
