# Ejercicio: Prensa de piernas a 45° (prensa-piernas)
# Referencias: PureGym (45 Degree Leg Press), WebMD, Garage Gym Reviews, Gravitus y GymGeek (técnica).
# Máquina genérica: asiento reclinado, carro con plataforma que sube por rieles a 45°, manijas a los costados del asiento.
# Técnica: espalda baja y glúteos pegados al respaldo, pies a la anchura de la cadera, altos en la plataforma,
# puntas un poco afuera. Baja con control acercando las rodillas al pecho (muslo a ~55° del tronco) sin despegar la espalda baja
# (corrección de Pedro, 7 dic; foto de referencia: free-exercise-db "Leg Press"),
# y empuja con todo el pie sin trabar las rodillas arriba. Rodillas en la dirección de las puntas; pies quietos sobre la plataforma.
EJ=dict(id="prensa-piernas", principal="cuadriceps", secundarios=["gluteos","aductores"],
        blend="escena_prensa_piernas.blend",
        luces=[("key",(2.6,-1.4,3.2),2.0,150),("fill",(-2.6,-1.4,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
os.environ.setdefault("APRIETE","0.85")
# === ESCENA ===
import numpy as np
Bn=rig.data.bones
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
_ar,_gl=_rest_pts()
mejor=None
for b10 in range(-200,201,2):
    b=math.radians(b10/10); n=Vector((0,math.cos(b),-math.sin(b)))
    d=max(p.dot(n) for p in _ar)-max(p.dot(n) for p in _gl)
    if mejor is None or abs(d)<abs(mejor[1]): mejor=(b,d)
BETA=mejor[0]
pies_rigidos()
B_RESP=math.radians(float(os.environ.get("BRESP","25")))   # respaldo, desde el piso
REC=math.radians(90)-B_RESP
RT=Matrix.Rotation(-(REC-BETA),3,'X')
ARRIBA=Matrix.Rotation(-REC,3,'X')@Vector((0,0,1)); FRENTE=Matrix.Rotation(-REC,3,'X')@Vector((0,-1,0)); X=Vector((1,0,0)); ATRAS=-FRENTE
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
K0=math.radians(15)
PHI=math.radians(float(os.environ.get("PHI","45")))        # línea cadera–tobillo arriba, desde el piso
GAM=math.radians(float(os.environ.get("GAM","80")))        # hacia dónde apuntan los dedos (desde el frente horizontal, hacia arriba y atrás)
RIEL=math.radians(45); U=Vector((0,-math.cos(RIEL),math.sin(RIEL)))   # el carro sube a 45°
AX=0.135; ABRE=10.0
H=Vector((0,0.0,0.62))
LL0=math.sqrt(LT*LT+LS*LS+2*LT*LS*math.cos(K0))
ANK0=H+Vector((0,-math.cos(PHI),math.sin(PHI)))*LL0
CAD=math.radians(float(os.environ.get("CAD","55")))       # abajo: el muslo a 55° del tronco (rodillas cerca del pecho, corrección de Pedro)
def _rod2d(Hh,A):
    d=(A-Hh); L=d.length; u=d/L; a=(LT*LT-LS*LS+L*L)/(2*L); r=math.sqrt(max(0,LT*LT-a*a))
    perp=Vector((0,-u.z,u.y))
    if perp.z<0: perp=-perp
    return Hh+u*a+perp*r
S_=0.0
while ARRIBA.angle(_rod2d(H,ANK0-U*S_)-H)>CAD and S_<0.7: S_+=0.001
RECORRIDO=S_
RF=Matrix.Rotation(-(math.radians(180)-GAM),3,'X')        # pie apoyado en la plataforma
NPL=RF@Vector((0,0,1))
rig.matrix_world=Matrix.Translation(H)@RT.to_4x4()@Matrix.Translation(-HIPR)
bpy.context.view_layer.update()
def colocar(t):
    for s,sg in (("L",1),("R",-1)):
        A_=ANK0-U*(RECORRIDO*t)+Vector((sg*AX,0,0)); Rf=rot_pie(s,ABRE,RF); f=Rf@Vector((0,-1,0))
        Hs=H+Vector((sg*0.10,0,0)); m=(Hs+A_)/2; ln=(A_-Hs).normalized()
        arriba=(Vector((0,0,1))-ln*ln.z).normalized()
        poner_pie_rigido(s,A_,Rf,rodilla=m+arriba*0.6+Vector((sg*float(os.environ.get('RODX','0.18')),0,0)))
    bpy.context.view_layer.update()
def verts(grupos,peso=.4,filtro=None):
    grupos=[grupos] if isinstance(grupos,str) else grupos
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear()
    return [p for p in ps if filtro(p)] if filtro else ps
colocar(1.0)          # el asiento se calcula con las rodillas dobladas (la pelvis no se mueve)
espalda=verts(["spine01","spine02","spine03","spine04","spine05","pelvis.L","pelvis.R"],.3,filtro=lambda p: abs(p.x)<0.13)
dback=max(p.dot(ATRAS) for p in espalda)
PB=lambda a,extra=0.0: H+ARRIBA*a+ATRAS*(dback-H.dot(ATRAS)+extra)
cabeza=verts(["head","neck01","neck02","neck03"],.3); dhead=max(p.dot(ATRAS) for p in cabeza)
PAD_T=0.07
def pad(name,a0,a1,ancho,dplano):
    c=H+ARRIBA*((a0+a1)/2)+ATRAS*(dplano-H.dot(ATRAS)+PAD_T/2+0.004)
    return box(name,(ancho,PAD_T,a1-a0),c,MPAD,rot=(-REC,0,0))
pad("respaldo",-0.10,0.62,0.40,dback)
pad("cabezal",0.64,0.84,0.22,max(dback,dhead))
# asiento: debajo de la pelvis, perpendicular al respaldo
along=lambda p: (p-H).dot(ARRIBA)
nal=verts(["pelvis.L","pelvis.R","spine04","spine05","upperleg01.L","upperleg01.R","upperleg02.L","upperleg02.R"],.3,filtro=lambda p: abs(p.x)<0.18 and (p-H).dot(ATRAS)>-0.02)
colocar(0.0)            # con las piernas estiradas los muslos bajan más: el asiento debe librar las dos posturas
nal0=verts(["pelvis.L","pelvis.R","spine04","spine05","upperleg01.L","upperleg01.R","upperleg02.L","upperleg02.R"],.3,filtro=lambda p: abs(p.x)<0.18 and (p-H).dot(ATRAS)>-0.02)
amin=min(along(p) for p in nal+nal0)
cs=H+ARRIBA*(amin-0.035-0.004)+ATRAS*(dback-H.dot(ATRAS)-0.10)
box("asiento",(0.40,0.24,0.07),cs,MPAD,rot=(-REC,0,0))
box("base_asiento",(0.30,0.50,0.30),Vector((0,cs.y+0.05,0.15)))
tubo("poste_asiento",Vector((0,cs.y,0.30)),cs-ARRIBA*0.035,0.04)
tubo("poste_respaldo",PB(0.30,PAD_T),Vector((0,PB(0.30).y+0.05,0.30)),0.035)
# manijas a los costados del asiento
GRIP={}
for s,sg in (("L",1),("R",-1)):
    G=H+X*(sg*0.27)+ARRIBA*0.02+FRENTE*0.02
    GRIP[s]=G
    tubo("manija",G-FRENTE*0.06,G+FRENTE*0.10,0.015,m=MGRIP)
    tubo("soporte_manija",G-FRENTE*0.06,Vector((G.x,G.y+0.10,0.30)),0.018)
# carro: plataforma en el plano de la planta (con las piernas estiradas)
colocar(0.0)
PR=_planta_rest()
dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh(); NV=len(me.vertices)
planta=[h.matrix_world@me.vertices[i].co for s in "LR" for z in ("talon","delante") for i in PR[s][z] if i<NV]
he.to_mesh_clear()
dpl=min(p.dot(NPL) for p in planta)
cen=sum(planta,Vector())/len(planta)
cpl=cen+NPL*(dpl-cen.dot(NPL))-NPL*0.015
SLED=emp("carro",(0,0,0))
eul=Matrix((X,NPL,X.cross(NPL))).transposed().to_euler()
box("plataforma",(0.72,0.03,0.62),cpl,MMET,rot=eul,parent=SLED,bevel=0.006)
# cuerpo del carro: detrás de la plataforma, sobre los rieles
cc=cpl-NPL*0.13
box("carro_cuerpo",(0.60,0.10,0.40),cc,MMET,rot=eul,parent=SLED)
for sg in (1,-1): tubo("brazo_carro",cc+X*(sg*0.22),cc+X*(sg*0.22)+Vector((0,-math.sin(RIEL),-math.cos(RIEL)))*0.24,0.025,parent=SLED)
tubo("union_plataforma",cpl-NPL*0.02,cc,0.03,parent=SLED)
for sg in (1,-1):
    c=cc+X*(sg*0.30)
    cyl("manga",0.025,0.26,c+X*(sg*0.13),rot=(0,math.radians(90),0),parent=SLED)
    discos("disco",c+X*(sg*0.06),(sg,0,0),parent=SLED,n=2,r=0.165)
# rieles a 45°, debajo del carro, del piso hacia arriba
NR=Vector((0,-math.sin(RIEL),-math.cos(RIEL)))          # perpendicular al riel, hacia abajo
r0=cc+NR*0.24
for sg in (1,-1):
    top=r0+U*0.45+X*(sg*0.22); bot=top-U*((top.z-0.04)/U.z)
    tubo("riel",bot,top,0.03)
    tubo("pata_riel",top-U*0.05,Vector((top.x,top.y,0.0)),0.035)
    box("pie_riel",(0.08,0.30,0.05),Vector((bot.x,bot.y,0.025)))
box("larguero",(0.10,abs(bot.y-(cs.y+0.05))+0.30,0.05),Vector((0,(bot.y+cs.y)/2,0.025)))
piso()
def pose(t):
    colocar(t); SLED.location=-U*(RECORRIDO*t)
    for s in "LR": SHW[s]=hombro(s)
    for s,sg in (("L",1),("R",-1)):
        poner_mano(s,GRIP[s],X*(-sg),FRENTE,X*(sg*0.6)+ATRAS*0.3-ARRIBA*0.2,alinear=True)
SHW={}
def keys(fr):
    key_brazos(fr); key_pies(fr); SLED.keyframe_insert("location",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    print("PROBE recorrido",round(RECORRIDO,3),"tobillo0",tuple(round(v,3) for v in ANK0),"BETA",round(math.degrees(BETA),1))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        K=rig.matrix_world@pb["lowerleg01.L"].head; Hh=rig.matrix_world@pb["upperleg02.L"].head; A_=rig.matrix_world@pb["foot.L"].head
        kf=180-math.degrees((Hh-K).angle(A_-K)); hf=180-math.degrees(ARRIBA.angle(K-Hh))
        print("PROBE t",t,"rodilla°",round(kf),"muslo-tronco°",round(math.degrees(ARRIBA.angle(K-Hh))),"rodilla",tuple(round(v,3) for v in K))
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("spine02","respaldo","apoyado")])
    revisar_piernas(pose,{"L":"plataforma","R":"plataforma"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,-0.25,0.85),2.3,[i/(NP-1) for i in range(NP)],giro=math.radians(15),ocultar=("disco","manga","manija","soporte_manija")); raise SystemExit
CAMS={"still":((3.4,0.5,1.9),(0,-0.35,0.85)),"lado":((3.9,-0.35,1.0),(0,-0.35,0.85)),
      "frente":((0.6,-3.4,1.4),(0,-0.3,0.8)),"pies":((1.0,ANK0.y+0.45,ANK0.z+0.30),(0.1,ANK0.y,ANK0.z-0.05))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.2,0.8))
render(EJ["blend"])
