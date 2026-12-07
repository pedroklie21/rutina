# Ejercicio: Press de banca con barra (press-banca-barra) — versión con la biblioteca común
# Técnica: barra sobre los hombros arriba y a la parte baja del pecho abajo, en una curva leve (J);
# antebrazo vertical (muñeca sobre el codo), codos a ~50°, agarre de ~72 cm con nudillos paralelos a la barra.
EJ=dict(id="press-banca-barra", principal="pecho", secundarios=["hombro_frontal","triceps"],
        blend="escena_press_banca.blend")
# === ESCENA ===
rig.rotation_euler=(math.radians(-90),0,0)
BENCH=0.44
rig.location=(0,-1.0,BENCH+0.096)
bpy.context.view_layer.update()
# espalda alta y glúteos apoyados: se inclina un poco el cuerpo hasta que los dos toquen el cojín
def zmin(grupos):
    grupos=[grupos] if isinstance(grupos,str) else grupos
    for m_ in h.modifiers:
        if m_.type=='SUBSURF': m_.show_viewport=False
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>.3 for g in v.groups)]
    zs=[p.z for p in ps if p.y>-0.08 and abs(p.x)<0.15] or [p.z for p in ps]      # solo lo que está sobre el cojín
    he.to_mesh_clear(); return min(zs)
def colocar_piernas():
    bpy.context.view_layer.update()
    HIPY=(rig.matrix_world@pb["upperleg02.L"].head).y
    poner_pies((0.24,HIPY-0.44,0.085),(0.28,HIPY-1.3,0.50),(0.25,HIPY-0.60,0.0))   # rodillas a 90°, pies en el piso debajo de las rodillas
mejor=None
for d10 in range(-40,41,4):
    rig.rotation_euler=(math.radians(-90+d10/10),0,0); colocar_piernas()
    a_=zmin(["spine02","spine01","spine03"]); b_=zmin(["pelvis.L","pelvis.R","upperleg01.L","upperleg01.R","spine04","spine05"]); dz=BENCH+0.003-a_
    if mejor is None or abs(b_+dz-(BENCH+0.003))<mejor[0]: mejor=(abs(b_+dz-(BENCH+0.003)),d10,dz)
rig.rotation_euler=(math.radians(-90+mejor[1]/10),0,0); rig.location.z+=mejor[2]
log("Apoyo en el banco: inclinación",mejor[1]/10,"° · diferencia espalda-glúteos",round(mejor[0]*100,1),"cm")
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
colocar_piernas()

# ---------- Cabeza apoyada en el banco: se extiende el cuello hasta que la nuca toque el cojín ----------
def nuca_z():
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi=h.vertex_groups["head"].index
    zs=[(h.matrix_world@me.vertices[v.index].co).z for v in h.data.vertices if v.index<len(me.vertices) and any(g.group==gi and g.weight>.6 for g in v.groups)]
    he.to_mesh_clear(); return min(zs)
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
NECK=["neck01","neck02","neck03","head"]
for bn in NECK: pb[bn].rotation_mode='XYZ'
mejor=None
for a in range(-40,41,2):
    for bn in NECK: pb[bn].rotation_euler=(math.radians(a/4),0,0)
    d=nuca_z()-BENCH
    if d>=-0.004 and (mejor is None or d<mejor[1]): mejor=(a,d)
a=mejor[0] if mejor else 0
for bn in NECK: pb[bn].rotation_euler=(math.radians(a/4),0,0)
log("Cabeza: giro del cuello",a,"° · nuca a",round((nuca_z()-BENCH)*100,1),"cm del cojín")
# ---------- Banco ----------
box("cojin",(0.30,1.12,0.08),(0,0.45,BENCH-0.04),MPAD)    # termina en el pliegue del glúteo: las piernas bajan libres
box("base",(0.06,0.95,0.04),(0,0.45,0.03))
for y in (0.06,0.86): box("pata",(0.05,0.05,BENCH-0.08),(0,y,(BENCH-0.08)/2))
# ---------- Barra ----------
bar=emp("Barra")
cyl("barra_tubo",0.014,2.1,(0,0,0),rot=(0,math.radians(90),0),parent=bar)
for sx in (-1,1):
    lado_="L" if sx>0 else "R"
    for k,(x,r,d,m) in enumerate([(0.80,0.165,0.035,MDISC),(0.84,0.165,0.035,MDISC),(0.91,0.026,0.10,MMET)]):
        cyl(f"disco{lado_}{k}",r,d,(sx*x,0,0),rot=(0,math.radians(90),0),m=m,parent=bar,bevel=0.01 if r>0.1 else 0)
piso()
GX=0.36
TOPV=Vector((0, S.y, S.z+L1+L2-0.035+HB))   # brazos casi estirados (el IK llega sin forzar)
BOTV=Vector((0, S.y-0.16, S.z+0.14))
def pose(t):
    bar.location=TOPV.lerp(BOTV,t)                 # línea recta: de encima de los hombros a la parte baja del pecho
    for s,sg in (("L",1),("R",-1)):
        G=bar.location+Vector((sg*GX,0,0))
        poner_mano(s,G,Vector((0,-1,0)),Vector((-sg,0,0)),Vector((0,0,-1)))
def keys(fr):
    key_brazos(fr); bar.keyframe_insert("location",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE",t,"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("head","cojin","apoyado"),("pelvis.L","cojin","apoyado"),("spine02","cojin","apoyado")],trayectoria=lambda t:(pose(t),bar.location.copy())[1]); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))   # posturas de la 2D
    render_plano(pose,(0,0.02,0.70),1.80,[i/(NP-1) for i in range(NP)],lado=-1,ocultar=("discoR",)); raise SystemExit
CAMS={"still":((2.55,-1.30,2.62),(0,0.11,0.56)),"lado":((-3.2,0.0,0.75),(0,0.0,0.7)),"cabeza":((-1.0,1.0,0.75),(0,0.75,0.55))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces()
render(EJ["blend"])
