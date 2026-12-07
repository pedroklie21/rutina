# Ejercicio: Remo con apoyo en el pecho en máquina de discos (remo-maquina-discos)
# Técnica: sentado de frente al cojín, pecho apoyado todo el recorrido, pies planos y rodillas a ~90°.
# Manijas neutras (palmas enfrentadas, pulgar arriba). Lleva los codos hacia atrás pegados al cuerpo,
# muñeca recta, sin despegar el pecho; aprieta la espalda arriba (1 s) y vuelve con control.
EJ=dict(id="remo-maquina-discos", principal="espalda_media", secundarios=["dorsal","hombro_posterior","biceps"],
        blend="escena_remo_maquina_discos.blend",
        luces=[("key",(2.4,1.6,3.0),2.0,150),("fill",(-2.6,0.4,1.8),3,40),("rim",(-1.2,-2.2,2.4),1.5,90)])
# === ESCENA ===
# ---------- Cuerpo sentado, inclinado hacia el cojín ----------
SEAT_Z=0.51; LEAN=math.radians(12)
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(LEAN,0,0)
R=rig.rotation_euler.to_matrix()
PELVIS=Vector((0,0.10,SEAT_Z+0.10))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
poner_pies((0.16,-0.30,0.085),(0.22,-1.2,0.9),(0.17,-0.46,0.02))
dedos("L"); dedos("R")

# ---------- Trayectoria de las manijas (arco alrededor del eje de la palanca) ----------
S=SHW["L"]
INI=Vector((S.x+0.03, S.y-0.56, S.z-0.15))     # brazos estirados al frente
FIN=Vector((S.x+0.05, S.y-0.10, S.z-0.21))     # manos al costado de las costillas, codos atrás
PZ=S.z+0.36
mid=(INI+FIN)/2; dd=FIN-INI; nrm=Vector((0,-dd.z,dd.y)).normalized()
if nrm.z<0: nrm=-nrm
k=(PZ-mid.z)/nrm.z; PIV=mid+nrm*k                 # eje de la palanca, en la bisectriz
RAD=(INI-PIV).length
def ang_yz(v): return math.atan2(v.z,v.y)
TH0=ang_yz(INI-PIV); TH1=ang_yz(FIN-PIV)
def manija(t,sg):
    th=TH0+(TH1-TH0)*t
    p=Vector((sg*INI.x, PIV.y+RAD*math.cos(th), PIV.z+RAD*math.sin(th)))
    return p, th-TH0
# ---------- Máquina ----------
mpad=MPAD
box("asiento",(0.36,0.38,0.07),(0,0.12,SEAT_Z-0.035),mpad)
box("poste_asiento",(0.07,0.07,SEAT_Z-0.10),(0,0.14,(SEAT_Z-0.10)/2))
box("base",(0.12,1.45,0.05),(0,-0.45,0.025))
PF=pecho_frente(); CH=Vector((0,PF.y-0.005,PF.z-0.02))
box("cojin_pecho",(0.30,0.075,0.34),(CH.x,CH.y-0.0375,CH.z),mpad,rot=(LEAN,0,0))
tubo("brazo_cojin",(0,CH.y-0.09,CH.z-0.05),(0,CH.y-0.16,0.05),0.03)
tubo("columna",(0,PIV.y-0.02,0.05),(0,PIV.y-0.02,PIV.z+0.06),0.045)
tubo("eje",( -0.32,PIV.y,PIV.z),(0.32,PIV.y,PIV.z),0.03)
LEV={}
for s,sg in (("L",1),("R",-1)):
    e=emp("palanca"+s,PIV.copy()); e.location.x=sg*INI.x; LEV[s]=e
    hloc=INI-Vector((INI.x,PIV.y,PIV.z))    # manija relativa al eje (en el plano yz)
    tubo("palanca_tubo"+s,(0,0,0),(0,hloc.y,hloc.z+0.08),0.028,parent=e)
    cyl("manija"+s,0.016,0.15,(0,hloc.y,hloc.z),m=MGRIP,parent=e)          # manija vertical
    hz=hloc*0.45                                   # cuerno de los discos a media palanca, lejos de la mano
    tubo("cuerno"+s,(0,hz.y,hz.z),(sg*0.30,hz.y,hz.z),0.025,parent=e)
    discos("disco"+s,(sg*0.15,hz.y,hz.z),(sg,0,0),parent=e,n=2)
piso()
def pose(t):
    for s,sg in (("L",1),("R",-1)):
        G,dth=manija(t,sg); LEV[s].rotation_euler=(dth,0,0)
        I=Vector((0,-math.sin(dth),math.cos(dth)))          # la manija gira con la palanca
        poner_mano(s,G,Vector((-sg,0,0)),I,Vector((sg*0.25,1.0,-0.7)))
def keys(fr):
    key_brazos(fr)
    for s in "LR": LEV[s].keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=24; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE",t,"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"hombro",tuple(round(v,3) for v in S),torsiones())
    raise SystemExit
if MODE=="plano":
    render_plano(pose,(0,-0.22,0.78),1.75,[i/6 for i in range(7)],giro=math.radians(35),ocultar=("discoL","cuernoL")); raise SystemExit
# ---------- Cámaras ----------
HAND=manija(float(argv[1]) if len(argv)>1 and MODE!="anim" else 0.0,1)[0]
CAMS={"still":((2.3,1.9,2.05),(0,-0.18,0.92)),"lado":((3.0,-0.15,1.05),(0,-0.15,0.92)),
      "frente":((0.4,-3.0,1.4),(0,-0.15,0.95)),"atras":((0.0,2.8,1.5),(0,-0.1,0.95)),
      "cerca":(HAND+Vector((-0.30,0.28,0.22)),HAND+Vector((0,0,-0.02))),"cerca2":(HAND+Vector((0.35,-0.05,-0.25)),HAND)}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.1,0.9))
render(EJ["blend"])
