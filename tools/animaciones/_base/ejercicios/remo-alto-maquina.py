# Ejercicio: Remo alto en máquina de discos (remo-alto-maquina)
# Referencias: free-exercise-db "Leverage High Row" (dominio público, fotos de inicio y fin) y guías de técnica (Hammer Strength high row).
# Máquina genérica de discos: asiento, cojín para el pecho, una palanca por brazo con el eje arriba y atrás, manijas arriba y adelante.
# Técnica: sentado con el pecho apoyado en el cojín y los pies planos. Agarre neutro arriba y adelante, brazos casi estirados.
# Tira de arriba hacia abajo y atrás (entre un jalón y un remo) hasta llevar las manos al costado del pecho, con los hombros
# abajo y sin despegar el pecho; vuelve con control. Muñecas rectas (C-24) y el brazo no gira sobre su eje.
EJ=dict(id="remo-alto-maquina", principal="dorsal", secundarios=["espalda_media","biceps"],
        blend="escena_remo_alto_maquina.blend",
        luces=[("key",(2.4,1.6,3.0),2.0,150),("fill",(-2.6,0.4,1.8),3,40),("rim",(-1.2,-2.2,2.4),1.5,90)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
# ---------- Cuerpo sentado, apenas inclinado hacia el cojín ----------
SEAT_Z=0.48; LEAN=math.radians(float(os.environ.get("LEAN","8")))
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(LEAN,0,0); R=rig.rotation_euler.to_matrix()
PELVIS=Vector((0,0.10,SEAT_Z+0.10))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
ARRIBA=Vector((0,0,1)); ABAJO=-ARRIBA; FRENTE=Vector((0,-1,0)); ATRAS=-FRENTE; X=Vector((1,0,0))
ANKZ=rig.data.bones["foot.L"].head_local.z+0.003
HIP=rig.matrix_world@pb["upperleg01.L"].head
def colocar_piernas():
    for s_,sg in (("L",1),("R",-1)):
        A_=Vector((sg*0.17,HIP.y-0.46,ANKZ)); Rf=rot_pie(s_,8)
        poner_pie_rigido(s_,A_,Rf,rodilla=A_+Vector((sg*float(os.environ.get('RODX','0.04')),-0.6,0.9)))
    bpy.context.view_layer.update()
colocar_piernas()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
def _nalgas():
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in ("pelvis.L","pelvis.R","upperleg01.L","upperleg01.R") if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>.3 for g in v.groups)]
    he.to_mesh_clear(); return [p for p in ps if abs(p.x)<0.2 and p.y>HIP.y-0.15]
SEAT_Z=min(p.z for p in _nalgas())
# ---------- Recorrido de las manijas: arco alrededor del eje de la palanca (arriba y atrás) ----------
INI=S+X*float(os.environ.get("IX","0.06"))+FRENTE*float(os.environ.get("IY","0.36"))+ARRIBA*float(os.environ.get("IZ","0.46"))   # arriba y adelante
FIN=S+X*float(os.environ.get("FX","0.08"))+FRENTE*float(os.environ.get("FY","0.24"))+ABAJO*float(os.environ.get("FZ","0.24")) # al costado del pecho
PZ=S.z+float(os.environ.get("PZ","0.20"))
mid=(INI+FIN)/2; dd=FIN-INI; nrm=Vector((0,-dd.z,dd.y)).normalized()
if nrm.y<0: nrm=-nrm                                          # el eje queda atrás de la recta inicio–fin
k=(PZ-mid.z)/nrm.z if abs(nrm.z)>1e-3 else 0.5; PIV=mid+nrm*k
RAD=(INI-PIV).length
def ang_yz(v): return math.atan2(v.z,v.y)
TH0=ang_yz(INI-PIV); TH1=ang_yz(FIN-PIV)
TH1=TH0+((TH1-TH0+math.pi)%(2*math.pi)-math.pi)          # el arco corto (sin dar la vuelta)
def manija(t,sg,base):
    th=TH0+(TH1-TH0)*t
    return Vector((sg*base.x, PIV.y+RAD*math.cos(th), PIV.z+RAD*math.sin(th))), th-TH0
# ---------- Máquina ----------
box("asiento",(0.38,0.40,0.07),(0,0.12,SEAT_Z-0.035),MPAD)
box("poste_asiento",(0.07,0.07,SEAT_Z-0.10),(0,0.14,(SEAT_Z-0.10)/2))
box("base",(0.12,1.6,0.05),(0,-0.25,0.025))
def _pecho():
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in ("spine01","spine02","spine03","spine04","breast.L","breast.R") if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>.3 for g in v.groups)]
    he.to_mesh_clear()
    return [p for p in ps if abs(p.x)<0.13 and S.z-0.36<p.z<S.z-0.08]
_pc=_pecho(); _zc=sum(p.z for p in _pc)/len(_pc)
CH=Vector((0,min(p.y+(p.z-_zc)*math.tan(LEAN) for p in _pc)+0.002,_zc))   # el cojín toca el pecho (inclinado como el tronco)
box("cojin_pecho",(0.30,0.075,0.30),(CH.x,CH.y-0.0375,CH.z),MPAD,rot=(LEAN,0,0))
tubo("brazo_cojin",(0,CH.y-0.09,CH.z-0.05),(0,CH.y-0.20,0.05),0.03)
# columna y eje de las palancas, arriba y atrás (por fuera de los hombros)
for sg in (1,-1):
    tubo("poste",(sg*0.50,PIV.y,0.05),(sg*0.50,PIV.y,PIV.z+0.06),0.045)
tubo("travesano",(-0.50,PIV.y,PIV.z+0.06),(0.50,PIV.y,PIV.z+0.06),0.04)
LEV={}; HL={}
for s,sg in (("L",1),("R",-1)):
    base=Vector((sg*INI.x,0,0))
    e=emp("palanca"+s,Vector((sg*INI.x,PIV.y,PIV.z))); e.rotation_mode='XYZ'; LEV[s]=e
    hloc=Vector((0,INI.y-PIV.y,INI.z-PIV.z))
    sal=Vector((sg*0.13,0,0))                                   # la palanca va por fuera de la mano
    tubo("palanca_tubo"+s,sal,hloc+sal+hloc.normalized()*0.0,0.03,parent=e)
    tubo("eje"+s,Vector((0,0,0)),Vector((sg*(0.50-INI.x),0,0)),0.035,parent=None) if False else None
    HL[s]=hloc
    cuerno=hloc*0.35+sal
    tubo("cuerno"+s,cuerno,cuerno+Vector((sg*0.26,0,0)),0.025,parent=e)
    discos("disco"+s,cuerno+Vector((sg*0.14,0,0)),(sg,0,0),parent=e,n=2)
    tubo("eje"+s,Vector((sg*0.0,0,0)),Vector((sg*(0.50-INI.x),0,0)),0.035,parent=e)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
MANG=math.radians(float(os.environ.get("MANG","0")))
MAN={}
for s,sg in (("L",1),("R",-1)):
    MAN[s]=emp("manija"+s,HL[s].copy()); MAN[s].parent=LEV[s]; MAN[s].rotation_mode='XYZ'
    cyl("manija_mango"+s,0.016,0.15,(0,0,0),m=MGRIP,parent=MAN[s])
    # horquilla: sale de las dos puntas de la manija hacia afuera y gira con ella sobre un eje lateral (por fuera del dorso de la mano)
    for z_ in (-0.085,0.085): tubo("horquilla"+s,(0,0,z_),(sg*0.09,0,z_),0.010,parent=MAN[s])
    tubo("horquilla"+s,(sg*0.09,0,-0.085),(sg*0.09,0,0.085),0.010,parent=MAN[s])
    tubo("union"+s,HL[s]+Vector((sg*0.09,0,0)),HL[s]+Vector((sg*0.13,0,0)),0.016,parent=LEV[s])
def pose(t):
    colocar_piernas()
    b=math.radians(70)*t
    for s,sg in (("L",1),("R",-1)):
        G,dth=manija(t,sg,INI); LEV[s].rotation_euler=(dth,0,0)
        # manija vertical (en reposo) que gira con la palanca: el índice arriba
        I0=Vector((0,-math.sin(MANG),math.cos(MANG)))
        I=Matrix.Rotation(dth,3,'X')@I0
        P=Vector((-sg,0,0))                                     # palmas enfrentadas (agarre neutro)
        D=(ABAJO*math.cos(b)+ATRAS*math.sin(b)+Vector((sg*float(os.environ.get("DLAT","0.05")),0,0))).normalized()   # hacia donde mira la punta del codo
        for _ in range(3):                                      # manija giratoria (gira sobre su eje en la palanca): queda perpendicular al antebrazo
            W,E=poner_mano(s,G,P,I,D,alinear=True)
            f_=(W-E).normalized(); I=(ARRIBA-f_*ARRIBA.dot(f_)); I=(I-P*I.dot(P)).normalized()
        W,E=poner_mano(s,G,P,I,D,alinear=True)                   # la mano con la orientación final de la manija
        q=(Matrix.Rotation(-dth,3,'X')@I)                       # orientación de la manija relativa a la palanca
        MAN[s].rotation_euler=Vector((0,0,1)).rotation_difference(q).to_euler()
        A[s]["pole"].location=E+D*0.6
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR": LEV[s].keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    print("PROBE eje",tuple(round(v,3) for v in PIV),"radio",round(RAD,3),"arco°",round(math.degrees(TH1-TH0)))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"hombro",tuple(round(v,3) for v in S),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),
              "flex codo",round(180-math.degrees((S-e).angle(w-e))),"lat codo",round(e.x-S.x,3),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("upperleg01.L","asiento","apoyado"),("upperleg01.R","asiento","apoyado"),("spine02","cojin_pecho","apoyado")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,-0.05,1.05),2.3,[i/(NP-1) for i in range(NP)],giro=math.radians(20),ocultar=("discoL","cuernoL","palanca_tuboL","ejeL","unionL","poste","travesano")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.4,-2.2,1.9),(0,-0.05,1.1)),"lado":((3.3,-0.1,1.2),(0,-0.05,1.1)),"frente":((0.5,-3.3,1.4),(0,-0.05,1.1)),
      "atras":((1.4,2.8,1.9),(0,0.0,1.1)),"pies":((0.9,-1.2,0.45),(0.15,-0.4,0.15))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.05,1.0))
render(EJ["blend"])
