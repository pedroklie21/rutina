# Ejercicio: Curl de muñeca con mancuernas (curl-muneca-mancuernas)
# Referencias: free-exercise-db "Seated Dumbbell Palms-Up Wrist Curl" (dominio público) y guías de técnica
# (bodybuilding.com, weighttraining.guide, workoutlabs).
# Técnica: sentado en la punta de un banco plano, pies planos, inclinado hacia adelante con los antebrazos apoyados
# sobre los muslos y las palmas hacia arriba; las muñecas quedan justo pasando las rodillas. Solo se mueve la muñeca:
# baja la mancuerna (muñeca extendida) y súbela todo lo que pueda (muñeca flexionada). Los antebrazos no se despegan.
# Es el único ejercicio de muñeca: aquí la mano sí se sale de la línea del antebrazo (MUNECA_TOL alto).
EJ=dict(id="curl-muneca-mancuernas", principal="antebrazo", secundarios=[],
        blend="escena_curl_muneca_mancuernas.blend",
        luces=[("key",(2.4,-1.8,3.0),2.0,150),("fill",(-2.6,-1.2,1.8),3,40),("rim",(-0.8,2.4,2.4),1.5,100)])
MUNECA_TOL=90.0
os.environ.setdefault("APRIETE","0.92")    # dedos un poco menos cerrados: rodean el mango sin atravesarlo
# === ESCENA ===
pies_rigidos()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
ARRIBA=Vector((0,0,1)); ABAJO=-ARRIBA; FRENTE=Vector((0,-1,0)); ATRAS=-FRENTE; X=Vector((1,0,0))
root_local=rig.data.bones["root"].head_local.copy()
BENCH=float(os.environ.get("BANCO","0.44"))
ANKZ=rig.data.bones["foot.L"].head_local.z+0.003
PIEY=float(os.environ.get("PIEY","0.40"))         # tobillos delante de la cadera (tibia casi vertical)
PIEX=float(os.environ.get("PIEX","0.15"))
LEAN=math.radians(float(os.environ.get("LEAN","46")))
def colocar(lean):
    rig.rotation_euler=(lean,0,0); R=rig.rotation_euler.to_matrix()
    PEL=Vector((0,0.10,BENCH+0.10))
    rig.location=PEL-R@root_local
    bpy.context.view_layer.update()
    HIP=rig.matrix_world@pb["upperleg01.L"].head
    for s_,sg in (("L",1),("R",-1)):
        A_=Vector((sg*PIEX,HIP.y-PIEY,ANKZ))
        poner_pie_rigido(s_,A_,rot_pie(s_,8),rodilla=A_+Vector((sg*0.03,-0.6,0.9)))
    bpy.context.view_layer.update()
    return HIP
def _verts(grupos,filtro=None):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>.4 for g in v.groups)]
    he.to_mesh_clear(); return [p for p in ps if (filtro is None or filtro(p))]
HIP=colocar(LEAN)
# glúteos sobre el banco: el cojín se pone donde están (a la altura del vértice más bajo)
_n=_verts(("pelvis.L","pelvis.R","upperleg01.L","upperleg01.R"),lambda p: abs(p.x)<0.2 and p.y>HIP.y-0.12)
SEAT_Z=min(p.z for p in _n)-0.005          # medio centímetro de cojín hundido: la zona lumbar no lo atraviesa
# ---------- Antebrazo sobre el muslo ----------
def muslo(s):
    """eje del muslo (cadera→rodilla) y la superficie de arriba cerca de un punto"""
    H_=rig.matrix_world@pb[f"upperleg01.{s}"].head; K_=rig.matrix_world@pb[f"lowerleg01.{s}"].head
    return H_,K_
def techo(s,p,r=0.03):
    vs=_verts((f"upperleg01.{s}",f"upperleg02.{s}",f"lowerleg01.{s}"),lambda q: (Vector((q.x,q.y,0))-Vector((p.x,p.y,0))).length<r)
    return max(q.z for q in vs) if vs else None
SHW={s:hombro(s) for s in "LR"}
WOFF=float(os.environ.get("WOFF","0.02"))      # la muñeca pasa la rodilla
FAZ=float(os.environ.get("FAZ","0.030"))        # del eje del antebrazo a la piel de abajo
XIN=float(os.environ.get("XIN","0.01"))         # antebrazo un poco hacia adentro del centro del muslo
def antebrazo(s,sg):
    H_,K_=muslo(s)
    u=Vector((K_.x-H_.x,K_.y-H_.y,0)).normalized()          # dirección del muslo en planta
    Wxy=Vector((K_.x-sg*XIN,K_.y,0))+u*WOFF
    zw=techo(s,Vector((K_.x-sg*XIN,K_.y-0.02,0)),0.03)+FAZ
    W=Vector((Wxy.x,Wxy.y,zw))
    # el codo: sobre el muslo, a L2 de la muñeca hacia la cadera
    for it in range(6):
        Exy=Vector((W.x,W.y,0))-u*math.sqrt(max(1e-4,L2*L2-0.0))
        z=techo(s,Exy,0.035)
        E=Vector((Exy.x,Exy.y,(z or W.z)+FAZ+0.01))
        d=W-E; E=W-d.normalized()*L2
    return E,W
EW={}
if os.environ.get("LEAN") is None:                        # inclinación del tronco para que el brazo llegue justo al codo apoyado
    mejor=None
    for d_ in range(26,62,2):
        colocar(math.radians(d_)); S_=hombro("L"); E_,_=antebrazo("L",1); err=abs((S_-E_).length-(L1-0.004))
        if mejor is None or err<mejor[0]: mejor=(err,d_)
    LEAN=math.radians(mejor[1]); HIP=colocar(LEAN); SHW={s:hombro(s) for s in "LR"}
for s,sg in (("L",1),("R",-1)): EW[s]=antebrazo(s,sg)
log("Brazo L: hombro-codo",round((SHW["L"]-EW["L"][0]).length,3),"L1",round(L1,3),"· inclinación",math.degrees(LEAN))
# ---------- Banco y mancuernas ----------
box("cojin",(0.30,1.10,0.08),(0,0.10+0.55-0.16,SEAT_Z-0.04),MPAD)
box("base",(0.06,0.95,0.04),(0,0.49,0.03))
for y in (0.10,0.88): box("pata",(0.05,0.05,SEAT_Z-0.08),(0,y,(SEAT_Z-0.08)/2))
MAN={}
for s,sg in (("L",1),("R",-1)):
    e=emp("mancuerna"+s); MAN[s]=e; e.rotation_mode='QUATERNION'
    tubo("mango"+s,(0,-0.075,0),(0,0.075,0),0.016,m=MGRIP,parent=e)
    for k_ in (-1,1):
        cyl(f"pesa{s}{k_}",0.050,0.04,(0,k_*0.097,0),rot=(math.radians(90),0,0),m=MDISC,parent=e,bevel=0.008)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
EXT=math.radians(float(os.environ.get("EXT","55")))     # abajo: muñeca extendida (la mancuerna baja)
FLX=math.radians(float(os.environ.get("FLX","60")))     # arriba: muñeca flexionada
def pose(t):
    colocar(LEAN)
    for s,sg in (("L",1),("R",-1)):
        E,W=EW[s]; fa=(W-E).normalized()
        I=Vector((sg,0,0)); I=(I-fa*I.dot(fa)).normalized()     # el pulgar hacia afuera, a lo largo del mango
        n=fa.cross(I) if sg>0 else I.cross(fa)
        if n.z<0: n=-n                                          # la palma mira hacia arriba
        phi=-EXT+(EXT+FLX)*t
        Y=fa*math.cos(phi)+n*math.sin(phi)                       # largo de la mano: baja al extender, sube al flexionar
        P=(n*math.cos(phi)-fa*math.sin(phi)).normalized()
        G=W+Y*HB+P*WY
        Dc=E-(SHW[s]+W)/2                                       # el codo va hacia el punto apoyado en el muslo
        poner_mano(s,G,P,I,Dc)
        MAN[s].location=G; MAN[s].rotation_quaternion=Vector((0,1,0)).rotation_difference(I)
    return t
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR": MAN[s].keyframe_insert("location",frame=fr); MAN[s].keyframe_insert("rotation_quaternion",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE t",t,"hombro",tuple(round(v,3) for v in SHW["L"]),"codo",tuple(round(v,3) for v in e),"obj",tuple(round(v,3) for v in EW["L"][0]),
              "muneca",tuple(round(v,3) for v in w),"obj",tuple(round(v,3) for v in EW["L"][1]),torsiones(),munecas_rectas(1))
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("upperleg01.L","cojin","apoyado"),("upperleg01.R","cojin","apoyado"),("lowerarm01.L","pata_no","libre")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,-0.15,0.62),1.55,[i/(NP-1) for i in range(NP)],giro=math.radians(float(os.environ.get("GIRO2D","0"))),ocultar=()); raise SystemExit
# ---------- Cámaras ----------
CAMS={"still":((2.0,-2.0,1.4),(0,-0.18,0.62)),"lado":((2.8,-0.2,0.7),(0,-0.18,0.62)),"frente":((0.3,-2.8,1.0),(0,-0.2,0.62)),
      "cerca":((0.9,-1.15,0.95),(0.12,-0.40,0.58)),"pies":((0.9,-1.2,0.40),(0.15,-0.35,0.15))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,-0.15,0.6))
render(EJ["blend"])
