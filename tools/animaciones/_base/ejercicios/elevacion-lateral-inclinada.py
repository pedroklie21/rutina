# Ejercicio: Elevación lateral inclinada a un brazo (elevacion-lateral-inclinada)
# Referencias: free-exercise-db "One-Arm Incline Lateral Raise" (dominio público) y guías de técnica (bodybuilding.com,
# ExRx "Dumbbell Incline Lateral Raise", NFPT, exercise.com): banco con el respaldo a 30–55°, de lado contra el respaldo
# con la axila sobre el borde de arriba, el brazo que trabaja cruzado delante del cuerpo con la palma cerca del ombligo.
# Técnica: sentado de lado en el banco, el costado izquierdo apoyado en el respaldo inclinado y los pies planos en el piso.
# El brazo derecho sube por el costado (abducción, no rotación) desde delante del ombligo hasta quedar perpendicular
# al tronco, con el codo apenas doblado y la palma mirando hacia abajo; baja con control hasta el estiramiento.
# La cabeza va en línea con el tronco (no se apoya). El brazo izquierdo cuelga sobre el borde del respaldo y se sujeta.
# Muñeca recta (C-24), el brazo no gira sobre su eje (codo con dirección fija) y pies planos y quietos.
EJ=dict(id="elevacion-lateral-inclinada", principal="hombro_lateral", secundarios=[], lado="R",
        blend="escena_elevacion_lateral_inclinada.blend",
        luces=[("key",(-1.6,-2.6,3.2),2.0,150),("fill",(2.4,-2.0,1.8),3,40),("rim",(0.6,2.6,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
Bn=rig.data.bones
ARRIBA=Vector((0,0,1)); ABAJO=-ARRIBA; FRENTE=Vector((0,-1,0)); ATRAS=-FRENTE; X=Vector((1,0,0))
INC=math.radians(float(os.environ.get("INC","45")))      # inclinación del respaldo (y del tronco) respecto de la vertical
RB=Matrix.Rotation(INC,3,'Y')                             # el muñeco se recuesta hacia su izquierda (+x)
U=RB@ARRIBA; LFT=RB@X; RGT=-LFT                            # arriba, izquierda y derecha del tronco
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2
PEL=Vector((0,0,float(os.environ.get("PELZ","0.58"))))
rig.matrix_world=Matrix.Translation(PEL)@RB.to_4x4()@Matrix.Translation(-HIPR)
loc_,rot_,_=rig.matrix_world.decompose(); rig.location=loc_; rig.rotation_mode='XYZ'; rig.rotation_euler=rot_.to_euler('XYZ')
bpy.context.view_layer.update()
def verts(grupos,peso=.4,filtro=None):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear(); return [p for p in ps if (filtro is None or filtro(p))]
# ---------- Piernas: sentado de lado, muslos hacia adelante y pies planos ----------
ANKZ=Bn["foot.L"].head_local.z+0.003
HIPW={s:rig.matrix_world@pb[f"upperleg01.{s}"].head for s in "LR"}
PIEY=float(os.environ.get("PIEY","0.50"))
LPX=float(os.environ.get("LPX","0.40")); LPY=float(os.environ.get("LPY","0.34")); RPX=float(os.environ.get("RPX","0.45")); RPY=float(os.environ.get("RPY","-0.40"))
def colocar_piernas():
    # a horcajadas del asiento, como en las referencias: la pierna izquierda (la de abajo) baja por delante del asiento
    # y la derecha por detrás; las dos van hacia el lado del asiento, fuera del camino de la mancuerna
    # las puntas de los pies y las rodillas miran hacia adelante, como el tronco
    Hh=HIPW["L"]; A_=Vector((Hh.x-LPX,-LPY,ANKZ))
    poner_pie_rigido("L",A_,rot_pie("L",float(os.environ.get("ABL","8"))),rodilla=(A_+Hh)/2+FRENTE*0.7)
    Hh=HIPW["R"]; A_=Vector((Hh.x-RPX,RPY,ANKZ))
    poner_pie_rigido("R",A_,rot_pie("R",float(os.environ.get("ABR","8"))),rodilla=(A_+Hh)/2+FRENTE*float(os.environ.get("RKF","0.7"))+X*float(os.environ.get("RKX","0")))
    bpy.context.view_layer.update()
colocar_piernas()
# ---------- Asiento (debajo del glúteo izquierdo) y respaldo (contra el costado izquierdo) ----------
_g=verts(("pelvis.L","pelvis.R","upperleg01.L","upperleg01.R"),.3,lambda p: p.y>HIPW["L"].y-0.10)
SEAT_Z=min(p.z for p in _g); _gl=min(_g,key=lambda p:p.z)
NB=RB@Vector((-1,0,0))                                     # normal del respaldo (sale hacia el muñeco): arriba y a la derecha
NB=Vector((-math.cos(INC),0,math.sin(INC)))
SHW={s:hombro(s) for s in "LR"}
AXILA=SHW["L"]-U*0.10                                      # el borde de arriba del respaldo queda bajo la axila
LB=float(os.environ.get("LB","0.62"))
_t=verts(("spine01","spine02","spine03","spine04","spine05","pelvis.L","breast.L","shoulder01.L","clavicle.L"),.2,
         lambda p: (p-AXILA).dot(U)<0.0 and (p-AXILA).dot(U)>-LB and abs(p.y-SHW["L"].y)<0.18)
CB=min(p.dot(NB) for p in _t)                               # plano del respaldo: p·NB = CB
TOPU=(AXILA-Vector((0,0,0))).dot(U)
def en_respaldo(u_,y_):
    """punto de la cara del respaldo a la altura u_ (a lo largo de U) y con y=y_"""
    # p = U*u_ + NB*CB + y  (U y NB son perpendiculares y no tienen y)
    return U*u_+NB*CB+Vector((0,y_,0))
cB=en_respaldo(TOPU-LB/2,SHW["L"].y)-NB*0.04
box("respaldo",(LB,0.30,0.08),cB,MPAD,rot=(0,-INC,0))
SX0=_gl.x+0.10                                             # el asiento sale del pie del respaldo hacia el lado de las piernas
SL=float(os.environ.get("SL","0.34"))
box("asiento",(SL,float(os.environ.get("SW","0.22")),0.07),(SX0-SL/2,0.0,SEAT_Z-0.035),MPAD)
tubo("poste_asiento",(SX0-SL*0.6,0.0,0.05),(SX0-SL*0.6,0.0,SEAT_Z-0.07),0.035)
bajo=en_respaldo(TOPU-LB+0.08,SHW["L"].y+0.0)-NB*0.10
tubo("soporte_respaldo",bajo,Vector((bajo.x+0.10,bajo.y,0.05)),0.03)
box("base",(1.10,0.08,0.05),(SX0+0.05,0.0,0.025))
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
# ---------- Brazo izquierdo: cuelga sobre el borde del respaldo y se sujeta del armazón ----------
UAL=Vector((float(os.environ.get("ULX","0.30")),-0.10,-1)).normalized()
FLL=math.radians(float(os.environ.get("FLL","35")))
def brazo_izq():
    S_=SHW["L"]; E=S_+UAL*L1
    Fp=(FRENTE-UAL*FRENTE.dot(UAL)).normalized()
    fa=(UAL*math.cos(FLL)+Fp*math.sin(FLL)).normalized()
    W=E+fa*L2
    P=(-X-fa*(-X).dot(fa)).normalized()                     # la palma hacia el cuerpo (agarre neutro)
    I=(FRENTE-fa*FRENTE.dot(fa)-P*FRENTE.dot(P)).normalized()   # el pulgar hacia adelante: el tubo va de adelante hacia atrás
    G=W+fa*HB+P*WY
    return E,fa,P,I,G,-Fp
EL,FAL,PL,IL,GL,POSTL=brazo_izq()
tubo("agarre",GL-IL*0.10,GL+IL*0.10,0.016,m=MGRIP)
tubo("agarre_union",GL+IL*0.10,GL+IL*0.10+(en_respaldo(TOPU-0.10,GL.y)-NB*0.08-GL-IL*0.10),0.016)
# ---------- Mancuerna (mano derecha) ----------
MAN=emp("mancuerna"); MAN.rotation_mode='QUATERNION'
tubo("mango",(0,-0.075,0),(0,0.075,0),0.016,m=MGRIP,parent=MAN)
for k_ in (-1,1):
    cyl(f"pesa{k_}",0.050,0.04,(0,k_*0.097,0),rot=(math.radians(90),0,0),m=MDISC,parent=MAN,bevel=0.008)
A0=math.radians(float(os.environ.get("A0","-30")))      # abajo: el brazo cuelga delante del cuerpo (cruzado, cerca del ombligo)
A1=math.radians(float(os.environ.get("A1","92")))       # arriba: perpendicular al tronco
FADEL=math.radians(float(os.environ.get("FADEL","30")))  # el brazo un poco adelante del plano del tronco (pasa delante del abdomen)
FLEX=math.radians(float(os.environ.get("FLEX","14")))    # codo apenas doblado
def brazo_der(t):
    a=A0+(A1-A0)*t
    arm=(-U*math.cos(a)+RGT*math.sin(a))
    ua=(arm*math.cos(FADEL)+FRENTE*math.sin(FADEL)).normalized()
    E=SHW["R"]+ua*L1
    Fp=(FRENTE-ua*FRENTE.dot(ua)).normalized()
    fa=(ua*math.cos(FLEX)+Fp*math.sin(FLEX)).normalized()
    W=E+fa*L2
    P=-(U*math.sin(a)+RGT*math.cos(a))                     # la palma mira al revés del movimiento (abajo al subir)
    P=(P-fa*P.dot(fa)).normalized()
    I=(FRENTE-fa*FRENTE.dot(fa)-P*FRENTE.dot(P)).normalized()   # el pulgar hacia adelante, a lo largo del mango
    G=W+fa*HB+P*WY
    return ua,E,fa,P,I,G,-Fp
def pose(t):
    colocar_piernas()
    poner_mano("L",GL,PL,IL,UAL,alinear=True); A["L"]["pole"].location=EL+POSTL*0.6
    ua,E,fa,P,I,G,post=brazo_der(t)
    poner_mano("R",G,P,I,ua,alinear=True)
    A["R"]["pole"].location=E+post*0.6                      # la punta del codo mira atrás: el brazo no gira sobre su eje
    MAN.location=G; MAN.rotation_quaternion=Vector((0,1,0)).rotation_difference(I)
    return t
def keys(fr):
    key_brazos(fr); key_pies(fr)
    MAN.keyframe_insert("location",frame=fr); MAN.keyframe_insert("rotation_quaternion",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    log("PROBE asiento",round(SEAT_Z,3),"hombros",tuple(round(v,3) for v in SHW["L"]),tuple(round(v,3) for v in SHW["R"]),"respaldo CB",round(CB,3))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.R"].head; w=rig.matrix_world@pb["wrist.R"].head
        log("PROBE",t,"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"flex",round(180-math.degrees((SHW["R"]-e).angle(w-e))),torsiones("R"),torsiones("L"))
    raise SystemExit
if MODE=="dbg":
    for m in h.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
    pose(0); bpy.context.view_layer.update()
    for o in [o for o in sc.objects if o.name in ("asiento","pesa-1")]:
        for s_ in "LR":
            vs=verts((f"upperleg02.{s_}",f"upperleg01.{s_}"),.4)
            bb=[o.matrix_world@Vector(c) for c in o.bound_box]
            mn=Vector((min(b.x for b in bb),min(b.y for b in bb),min(b.z for b in bb))); mx=Vector((max(b.x for b in bb),max(b.y for b in bb),max(b.z for b in bb)))
            dentro=[v for v in vs if all(mn[i]<v[i]<mx[i] for i in range(3))]
            log("DBG",o.name,s_,len(dentro),tuple(round(c,3) for c in (sum((v for v in dentro),Vector())/len(dentro))) if dentro else "")
    raise SystemExit
if MODE=="piernas":
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"},ts=(0,)); raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("upperleg01.L","asiento","apoyado"),("spine02","respaldo","apoyado")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0.05,0.0,0.95),2.0,[i/(NP-1) for i in range(NP)],lado=-1,giro=math.radians(float(os.environ.get("GIRO2D","-90"))),ocultar=()); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((-1.75,-3.35,1.55),(-0.04,-0.1,0.80)),"frente":((0.0,-3.4,1.05),(0.05,0,0.95)),"lado":((-3.4,-0.2,1.0),(0,0,0.9)),
      "atras":((0.8,3.0,1.6),(0.05,0,0.95)),"cerca":((-0.9,-1.5,1.4),(-0.1,-0.1,1.1)),"pies":((-0.6,-1.4,0.4),(0.0,-0.4,0.15))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0.05,0,0.9))
render(EJ["blend"])
