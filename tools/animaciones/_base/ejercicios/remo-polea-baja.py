# Ejercicio: Remo en polea baja (remo-polea-baja)
# Referencias: free-exercise-db "Seated Cable Rows" (dominio público, fotos de inicio y fin) y guías de técnica.
# Máquina genérica de remo en polea baja: banco bajo, plataforma para los pies (una por pie) y polea baja adelante, en el centro.
# Técnica: sentado con el tronco vertical, rodillas apenas dobladas y pies apoyados. Manija en V (triángulo) con agarre neutro,
# manos juntas. Empieza con los brazos casi estirados y los hombros estirados hacia adelante; tira hacia el abdomen con los codos
# pegados al cuerpo, sin balancear el tronco. Muñecas rectas (C-24) y el brazo no gira sobre su eje.
EJ=dict(id="remo-polea-baja", principal="espalda_media", secundarios=["dorsal","hombro_posterior","biceps"],
        blend="escena_remo_polea_baja.blend",
        luces=[("key",(2.4,1.0,3.0),2.0,150),("fill",(-2.6,-0.6,1.8),3,40),("rim",(-1.0,2.4,2.4),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
# === ESCENA ===
pies_rigidos()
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
# ---------- Cuerpo: sentado, tronco vertical, piernas casi estiradas hacia la plataforma ----------
LEAN=math.radians(float(os.environ.get("LEAN","0")))      # tronco vertical (90° con las piernas)
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(LEAN,0,0); R=rig.rotation_euler.to_matrix()
PELVIS=Vector((0,0.10,0.44))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
ARRIBA=Vector((0,0,1)); FRENTE=Vector((0,-1,0)); ATRAS=Vector((0,1,0)); ABAJO=Vector((0,0,-1)); X=Vector((1,0,0))
HIP=rig.matrix_world@pb["upperleg01.L"].head
Bn=rig.data.bones
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
KR=math.radians(float(os.environ.get("KROD","25")))      # rodillas apenas dobladas
DPIE=math.sqrt(LT*LT+LS*LS-2*LT*LS*math.cos(math.pi-KR))   # distancia cadera–tobillo
ANKZ=float(os.environ.get("ANKZ","0.30"))
AY=HIP.y-math.sqrt(max(0.01,DPIE**2-(HIP.z-ANKZ)**2))
DEL=math.radians(float(os.environ.get("DEL","68")))        # pie apoyado en la plataforma inclinada (punta arriba)
RF=Matrix.Rotation(-DEL,3,'X'); ABRE=6.0
def colocar_piernas():
    for s,sg in (("L",1),("R",-1)):
        A_=Vector((sg*0.14,AY,ANKZ)); Rf=rot_pie(s,ABRE,RF)
        Hs=Vector((sg*0.10,HIP.y,HIP.z)); m=(Hs+A_)/2
        poner_pie_rigido(s,A_,Rf,rodilla=m+ARRIBA*0.6+Vector((sg*float(os.environ.get('RODX','0.05')),0,0)))
    bpy.context.view_layer.update()
colocar_piernas()
SHW={s:hombro(s) for s in "LR"}
# ---------- Banco y plataforma calculados desde el cuerpo ----------
nalgas=verts(["pelvis.L","pelvis.R","upperleg01.L","upperleg01.R"],.3,filtro=lambda p: abs(p.x)<0.20 and p.y>HIP.y-0.12)
SEAT_Z=min(p.z for p in nalgas)
box("banco",(0.30,0.72,0.06),(0,HIP.y+0.10,SEAT_Z-0.03),MPAD)   # termina antes de las pantorrillas
for y_ in (HIP.y+0.38,HIP.y-0.18): box("pata_banco",(0.06,0.06,SEAT_Z-0.06),(0,y_,(SEAT_Z-0.06)/2))
PR=_planta_rest()
dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh(); NV=len(me.vertices)
planta=[h.matrix_world@me.vertices[i].co for s in "LR" for z in ("talon","delante") for i in PR[s][z] if i<NV]
he.to_mesh_clear()
NPL=(RF@Vector((0,0,1)))                                    # normal de la plataforma (hacia el cuerpo)
NPL=-(RF@Vector((0,0,-1)))
NPL=(-(RF@Vector((0,0,-1)))).normalized()
cen=sum(planta,Vector())/len(planta)
dpl=max(p.dot(-NPL) for p in planta)          # la planta toca la plataforma
cpl=cen-(-NPL)*(cen.dot(-NPL)-dpl)+(-NPL)*0.016
eul=Matrix((X,(-NPL).cross(X).normalized(),-NPL)).transposed().to_euler()   # rotación propia: z local = -NPL
for sg in (1,-1): box("plataforma",(0.17,0.40,0.03),cpl+X*(sg*0.15-cpl.x),MMET,rot=eul,bevel=0.006)   # una por pie: el cable pasa por el medio
tubo("soporte_plataforma",cpl+(-NPL)*0.03,Vector((0,cpl.y-0.10,0.05)),0.03)
box("base",(0.12,1.9,0.05),(0,HIP.y-0.55,0.025))
# ---------- Recorrido de la mano: recto, a lo largo del cable ----------
S=SHW["L"]
GX=float(os.environ.get("GX","0.055"))                                   # cada mano a 5,5 cm del centro (manija en V)
G1=Vector((0,S.y,S.z))+ABAJO*float(os.environ.get("G1Z","0.30"))+FRENTE*float(os.environ.get("G1Y","0.16"))   # fin: manos al abdomen
ALC=L1+L2+HB-float(os.environ.get("ALCD","0.0"))
POLEA=Vector((0,AY-float(os.environ.get("PY","0.30")),float(os.environ.get("PZ","0.50"))))   # polea en el centro, delante de los pies
DIRB=(POLEA-G1).normalized()                                # la mano va y vuelve en la línea del cable
# inicio: brazo casi estirado hacia la polea (el hombro se estira hacia adelante), en la línea del cable
def en_linea(k): return G1+DIRB*k
lo,hi=0.05,1.2
for _ in range(40):
    m_=(lo+hi)/2
    if (en_linea(m_)+X*GX-S).length<ALC: lo=m_
    else: hi=m_
G0=en_linea(lo)
# torre de la polea baja
box("torre_polea",(0.20,0.16,0.80),(POLEA.x,POLEA.y-0.16,0.40))
cyl("polea",0.05,0.03,POLEA,rot=(0,math.radians(90),0))
tubo("soporte_polea",POLEA,POLEA-FRENTE*-0.0+Vector((0,-0.10,0)),0.018)
bpy.ops.mesh.primitive_cylinder_add(radius=0.0035,depth=1.0,location=(0,0,0.5),vertices=12); CAB=bpy.context.object; CAB.name="cable"
for v in CAB.data.vertices: v.co.z+=0.5
CAB.data.materials.append(MGRIP); CAB.location=POLEA; CAB.rotation_mode='QUATERNION'
MAN=emp("manija_v"); MAN.rotation_mode='QUATERNION'       # origen en el centro entre las manos
for sx in (-1,1):
    cyl("manija_mango",0.016,0.13,(sx*GX,0,0),m=MGRIP,parent=MAN)                 # mango vertical (eje z local) en cada mano
    for k_ in (-1,1): tubo("manija_lado",(sx*GX,0,k_*0.065),(sx*0.012,0.07,k_*0.02),0.009,parent=MAN)
tubo("manija_vertice",(0,0.07,-0.03),(0,0.07,0.03),0.010,parent=MAN)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
def pose(t):
    colocar_piernas()
    C=G0+(G1-G0)*t                                            # centro de la manija (entre las manos), en la línea del cable
    b=math.radians(90)*t
    Is=[]
    for s,sg in (("L",1),("R",-1)):
        G=C+X*(sg*GX)
        # punta del codo: abajo con los brazos al frente, atrás al final (codos pegados al cuerpo)
        D=(ABAJO*math.cos(b)+ATRAS*math.sin(b)+Vector((sg*float(os.environ.get('DLAT','0.35')),0,0))).normalized()
        P=Vector((-sg,0,0))                                   # palmas enfrentadas (agarre neutro)
        I=(ARRIBA-DIRB*ARRIBA.dot(DIRB)).normalized()
        for _ in range(3):                                    # la manija en V cuelga del cable y se acomoda: mango perpendicular al antebrazo
            W,E=poner_mano(s,G,P,I,D,alinear=True)
            f_=(W-E).normalized(); I=(ARRIBA-f_*ARRIBA.dot(f_)); I=(I-P*I.dot(P)).normalized()
        Is.append(I)
    Im=(Is[0]+Is[1]).normalized()                             # la manija es una pieza: las dos manos con la misma inclinación
    for s,sg in (("L",1),("R",-1)):
        G=C+X*(sg*GX)
        D=(ABAJO*math.cos(b)+ATRAS*math.sin(b)+Vector((sg*float(os.environ.get('DLAT','0.35')),0,0))).normalized()
        W,E=poner_mano(s,G,Vector((-sg,0,0)),Im,D,alinear=True)
        A[s]["pole"].location=E+D*0.6                          # el codo apunta siempre al mismo lado: el brazo no gira sobre su eje
    cen=C
    yv=(POLEA-cen).normalized(); yv=(yv-Im*yv.dot(Im)).normalized()   # el vértice de la V apunta hacia la polea
    MAN.location=cen; MAN.rotation_quaternion=Matrix((yv.cross(Im).normalized()*-1,yv,Im)).transposed().to_quaternion()
    tip=MAN.matrix_world@Vector((0,0.07,0)) if False else cen+yv*0.07
    d=tip-POLEA; CAB.scale=(1,1,d.length); CAB.rotation_quaternion=d.to_track_quat('Z','Y')
    return C
def keys(fr):
    key_brazos(fr); key_pies(fr)
    MAN.keyframe_insert("location",frame=fr); MAN.keyframe_insert("rotation_quaternion",frame=fr)
    CAB.keyframe_insert("scale",frame=fr); CAB.keyframe_insert("rotation_quaternion",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    print("PROBE asiento z",round(SEAT_Z,3),"tobillo y",round(AY,3),"polea",tuple(round(v,3) for v in POLEA),"G0",tuple(round(v,3) for v in G0),"G1",tuple(round(v,3) for v in G1))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"hombro",tuple(round(v,3) for v in S),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),
              "flex codo",round(180-math.degrees((S-e).angle(w-e))),"lat codo",round(e.x-S.x,3),"mano",tuple(round(v,3) for v in w),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("upperleg01.L","banco","apoyado"),("upperleg01.R","banco","apoyado")],ignorar=("cable",))
    revisar_piernas(pose,{"L":"plataforma","R":"plataforma"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,-0.25,0.65),2.1,[i/(NP-1) for i in range(NP)],giro=math.radians(0),ocultar=("torre_polea",)); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.6,1.2,1.7),(0,-0.25,0.7)),"lado":((3.3,-0.25,0.85),(0,-0.25,0.7)),"frente":((0.6,-3.2,1.3),(0,-0.2,0.75)),
      "arriba":((0.9,0.0,2.9),(0,-0.25,0.7)),"pies":((1.0,-0.9,0.6),(0.1,-0.6,0.3))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.25,0.7))
render(EJ["blend"])
