# Ejercicio: Jalón con agarre supino (jalon-supino)
# Referencia: free-exercise-db "Underhand Cable Pulldowns" (dominio público) y guías de técnica del jalón al pecho.
# Versión genérica de la máquina de jalón: asiento, rodillos sobre los muslos, columna adelante y polea alta.
# Técnica: sentado con los muslos bajo los rodillos y los pies planos, tronco algo inclinado atrás (~15°) y quieto.
# Agarre supino (palmas hacia ti) al ancho de los hombros. Desde los brazos estirados, lleva la barra al pecho alto
# bajando los codos pegados al cuerpo, aprieta la espalda y vuelve con control hasta estirar los brazos.
# La barra baja en línea recta siguiendo el cable.
EJ=dict(id="jalon-supino", principal="dorsal", secundarios=["biceps","espalda_media"],
        blend="escena_jalon_supino.blend",
        luces=[("key",(2.6,-1.4,3.2),2.0,150),("fill",(-2.6,-1.2,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=int(os.environ.get("ITA","30")); ALINEAR_SUAVE=True   # más vueltas y suaves: la mano queda en línea con el antebrazo
# === ESCENA ===
INC=math.radians(15)                         # el tronco inclinado un poco hacia atrás, quieto todo el recorrido
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(-INC,0,0)
R=rig.rotation_euler.to_matrix()
ARRIBA=R@Vector((0,0,1)); FRENTE=R@Vector((0,-1,0)); X=Vector((1,0,0))
PELVIS=Vector((0,0.10,0.47))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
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
# ---------- Piernas: muslos casi horizontales, rodillas a ~90°, pies planos ----------
def colocar_piernas():
    bpy.context.view_layer.update()
    HIP=rig.matrix_world@pb["upperleg02.L"].head
    poner_pies((0.15,HIP.y-0.46,0.085),(0.20,HIP.y-1.3,0.95),(0.15,HIP.y-0.62,0.02))
colocar_piernas()
bpy.context.view_layer.update()
RODILLA=rig.matrix_world@pb["lowerleg01.L"].head
HIPY=(rig.matrix_world@pb["upperleg01.L"].head).y
# ---------- Asiento plano bajo glúteos y muslos ----------
Y_FRENTE=RODILLA.y+0.14
nalgas=verts(["pelvis.L","pelvis.R","upperleg01.L","upperleg01.R","upperleg02.L","upperleg02.R"],.3,filtro=lambda p: abs(p.x)<0.20)
gl=[p for p in nalgas if p.y>HIPY-0.03]; mu=[p for p in nalgas if Y_FRENTE<p.y<HIPY-0.15]
mejor=None
for t10 in range(-60,61,5):
    t_=math.radians(t10/10); n_=Vector((0,math.sin(t_),math.cos(t_)))
    d=min(p.dot(n_) for p in gl)-min(p.dot(n_) for p in mu)
    if mejor is None or abs(d)<abs(mejor[1]): mejor=(t_,d)
TILT=mejor[0]; NS=Vector((0,math.sin(TILT),math.cos(TILT))); hs=min(p.dot(NS) for p in gl+mu)
Y_ATRAS=PELVIS.y+0.16
c_seat=Vector((0,(Y_FRENTE+Y_ATRAS)/2,0)); c_seat.z=(hs-c_seat.y*NS.y)/NS.z
box("asiento",(0.38,(Y_ATRAS-Y_FRENTE)/math.cos(TILT),0.07),c_seat-NS*0.035,MPAD,rot=(-TILT,0,0))
# ---------- Rodillos sobre los muslos, cerca de las rodillas ----------
RR_=0.05
Y_ROD=RODILLA.y+0.10
arriba_muslo=verts(["upperleg02.L","upperleg02.R","lowerleg01.L","lowerleg01.R"],.3,filtro=lambda p: abs(p.y-Y_ROD)<0.03)
Z_ROD=max(p.z for p in arriba_muslo)+RR_+0.004
for sg in (1,-1):
    cyl("rodillo",RR_,0.20,(sg*0.13,Y_ROD,Z_ROD),rot=(0,math.radians(90),0),m=MPAD)
log("Asiento a",round(math.degrees(TILT),1),"° · rodillos a",round(Z_ROD,3),"m")
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]; SC=Vector((0,S.y,S.z))
# ---------- Recorrido de la barra: recto, a lo largo del cable ----------
pecho=verts(["spine01","spine02","clavicle.L","clavicle.R","breast.L","breast.R"],.3,filtro=lambda p: abs(p.x)<0.14 and S.z-0.14<p.z<S.z+0.01)
CF=max(pecho,key=lambda p:p.dot(FRENTE))
RB=0.0145
B1=Vector((0,0,0)); B1.z=S.z-float(os.environ.get('BDZ','0.07'))
B1.y=CF.y-(RB+float(os.environ.get('BGAP','0.025')))/abs(FRENTE.y)                         # barra abajo: frente al pecho alto, sin tocarlo
U=Vector((0,-0.22,1.0)).normalized()                        # el cable sube casi vertical, un poco hacia adelante
GX=S.x+0.035                                                # agarre al ancho de los hombros
ALC=L1+L2+HB-0.035
def alcance(L):
    b=B1+U*L; return (Vector((GX,b.y,b.z))-S).length
lo,hi=0.0,1.2
for _ in range(40):
    mid=(lo+hi)/2
    if alcance(mid)<ALC: lo=mid
    else: hi=mid
LTOP=lo; B0=B1+U*LTOP
POLEA=B1+U*(LTOP+0.55)
def barra(t): return B0.lerp(B1,t)
# ---------- Máquina ----------
bar=emp("barra",B0.copy())
cyl("barra_tubo",RB,1.20,(0,0,0),rot=(0,math.radians(90),0),m=MMET,parent=bar)
for sg in (1,-1): cyl("barra_puno",RB+0.0008,0.16,(sg*GX,0,0),rot=(0,math.radians(90),0),m=MGRIP,parent=bar)
cab=emp("cable",POLEA.copy()); cab.rotation_mode='QUATERNION'
cyl("cable_hilo",0.004,1.0,(0,0,-0.5),m=MGRIP,parent=cab)
cyl("polea",0.055,0.03,POLEA+Vector((0,0,0.055)),rot=(0,math.radians(90),0))
Y_COL=min(RODILLA.y-0.45,POLEA.y-0.30)
TOPZ=POLEA.z+0.12
box("columna",(0.12,0.12,TOPZ),(0,Y_COL,TOPZ/2))
box("pesas",(0.36,0.16,1.10),(0,Y_COL-0.16,0.60),MDISC)
box("viga",(0.10,abs(POLEA.y-Y_COL)+0.14,0.10),(0,(POLEA.y+Y_COL)/2,TOPZ))
tubo("soporte_rodillos",Vector((0,Y_ROD,Z_ROD)),Vector((0,Y_COL+0.06,Z_ROD+0.05)),0.03)
tubo("brazo_rodillos",Vector((-0.24,Y_ROD,Z_ROD)),Vector((0.24,Y_ROD,Z_ROD)),0.018)
tubo("poste_asiento",Vector((0,c_seat.y,0.05)),Vector((0,c_seat.y,c_seat.z-0.07)),0.035)
box("base",(0.08,abs(c_seat.y-Y_COL)+0.30,0.05),(0,(c_seat.y+Y_COL)/2+0.05,0.025))
box("pie_base",(0.70,0.08,0.05),(0,Y_COL-0.05,0.025))
piso()
def elegir_codo(s,G,I,fr,dir_ant):
    """codo que deja el antebrazo en la línea del cable y la muñeca recta, sin ir detrás del tronco"""
    S_=SHW[s]; W_=G-dir_ant*HB-fr*WY
    u=(W_-S_).normalized(); e1=(FRENTE-u*FRENTE.dot(u)).normalized(); e2=u.cross(e1)
    mejor=None
    for k in range(72):
        a=2*math.pi*k/72; Dk=e1*math.cos(a)+e2*math.sin(a); E=_codo(s,W_,Dk)
        fa=(W_-E).normalized(); lat=(E-S_).dot(X)*(1 if s=="L" else -1)
        c=fa.angle(dir_ant)+1.5*abs(fa.dot(I))+(3 if (E-S_).dot(FRENTE)<-0.06 else 0)+(3 if lat<0.02 else 0)+(2 if (E-S_).dot(ARRIBA)>0.25 else 0)
        if mejor is None or c<mejor[0]: mejor=(c,Dk)
    return mejor[1]
WE={}
CODO_AFUERA=float(os.environ.get('CAF','0.2')); CODO_ATRAS=float(os.environ.get('CAT','0.0'))
def pose(t):
    b=barra(t); bar.location=b
    d=b-POLEA; cab.rotation_quaternion=d.to_track_quat('-Z','Y'); cab.scale=(1,1,d.length)
    for s,sg in (("L",1),("R",-1)):
        G=Vector((sg*GX,b.y,b.z))
        P=-FRENTE                                            # palmas hacia la persona
        I=Vector((sg,0,0))                                   # supino: el índice hacia afuera a lo largo de la barra
        # codos: adelante-abajo con los brazos arriba; abajo y un poco atrás, pegados a los costados, al final
        D=(-ARRIBA+X*sg*CODO_AFUERA+FRENTE*(0.5*(1-t)-CODO_ATRAS*t)).normalized()
        WE[s]=poner_mano(s,G,P,I,D,alinear=True)
def keys(fr):
    key_brazos(fr); bar.keyframe_insert("location",frame=fr)
    cab.keyframe_insert("rotation_quaternion",frame=fr); cab.keyframe_insert("scale",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    log("PROBE hombro",tuple(round(v,3) for v in S),"pecho",tuple(round(v,3) for v in CF),"B0",tuple(round(v,3) for v in B0),"B1",tuple(round(v,3) for v in B1),"polea",tuple(round(v,3) for v in POLEA),"recorrido",round(LTOP,3))
    pies=verts(["foot.L","toe1-1.L","toe2-1.L"],.5); log("PROBE pie z min",round(min(p.z for p in pies),3))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        hy=(rig.matrix_world@pb["wrist.L"].matrix).col[1].xyz; fa=(w-e).normalized()
        log("PROBE",t,"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),
            "E calc",tuple(round(v,3) for v in WE["L"][1]),"W calc",tuple(round(v,3) for v in WE["L"][0]),"Yc-fa°",round(math.degrees((A["L"]["aim"].location-A["L"]["hand"].location).angle(WE["L"][0]-WE["L"][1])),1),"Yc-hy°",round(math.degrees((A["L"]["aim"].location-A["L"]["hand"].location).angle(hy)),1),"antebrazo vs cable°",round(math.degrees(fa.angle(U)),1),"codo lat",round((e-S).dot(X),3),"codo atrás",round(-(e-S).dot(FRENTE),3),"codo bajo hombro",round(-(e-S).dot(ARRIBA),3),"mano-antebrazo°",round(math.degrees(hy.angle(fa)),1),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("upperleg01.L","asiento","apoyado"),("upperleg01.R","asiento","apoyado"),("upperleg02.L","rodillo","apoyado"),("upperleg02.R","rodillo","apoyado")],
            trayectoria=barra); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))   # posturas de la 2D
    render_plano(pose,(0,-0.05,1.05),2.3,[i/(NP-1) for i in range(NP)],giro=math.radians(15)); raise SystemExit
# ---------- Cámaras ----------
BAR=barra(float(argv[1]) if len(argv)>1 and MODE!="anim" else 0.0)
CAMS={"still":((2.3,2.8,2.0),(0,-0.1,1.15)),"frente34":((2.9,-2.2,2.0),(0,-0.15,1.15)),"lado":((3.0,-0.1,1.35),(0,-0.1,1.25)),
      "frente":((0.4,-3.0,1.3),(0,0.0,1.1)),"atras":((1.0,2.8,2.1),(0,0.0,1.1)),
      "cerca":(BAR+Vector((GX+0.22,-0.40,0.05)),BAR+Vector((GX,0,0)))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.0,1.0))
render(EJ["blend"])
