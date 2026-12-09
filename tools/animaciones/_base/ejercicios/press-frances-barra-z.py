# Ejercicio: Press francés con barra Z (press-frances-barra-z)
# Referencias: free-exercise-db "EZ-Bar Skullcrusher" (dominio público, fotos de inicio y fin) y guías de técnica.
# Técnica: acostado en un banco plano, espalda alta, glúteos y cabeza apoyados, pies planos en el piso. Barra Z con agarre
# un poco más cerrado que los hombros. Los brazos quedan casi verticales (apenas inclinados hacia la cabeza) y FIJOS: solo se
# mueven los codos. Baja la barra en arco hasta cerca de la frente y vuelve a estirar los brazos sin trabar.
# Muñecas rectas: la mano sigue la línea del antebrazo todo el recorrido (C-24).
EJ=dict(id="press-frances-barra-z", principal="triceps", secundarios=[],
        blend="escena_press_frances_barra_z.blend",
        luces=[("key",(2.4,-1.0,3.2),2.0,150),("fill",(-2.6,-1.2,1.8),3,40),("rim",(-1.0,2.2,2.4),1.5,100)])
# === ESCENA ===
pies_rigidos()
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
ANKZ=rig.data.bones["foot.L"].head_local.z+0.003
def colocar_piernas():
    # pies planos y quietos en el piso (pie rígido, C-22), un poco por delante de las rodillas; rodillas hacia afuera como los pies
    bpy.context.view_layer.update()
    HIPY=(rig.matrix_world@pb["upperleg01.L"].head).y
    for s_,sg in (("L",1),("R",-1)):
        A_=Vector((sg*0.24,HIPY-0.42,ANKZ)); Rf=rot_pie(s_,12)       # rodillas a ~90°, tibia casi vertical
        poner_pie_rigido(s_,A_,Rf,rodilla=A_+Vector((sg*float(os.environ.get('RODX','-0.09')),-0.10,0.9)))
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
# ---------- Brazos: el brazo queda fijo; el antebrazo gira alrededor del codo ----------

INCL=math.radians(float(os.environ.get("INCL","12")))   # brazos apenas inclinados hacia la cabeza
UA={}; EL={}
for s_,sg in (("L",1),("R",-1)):
    Sx=SHW[s_]
    tgt=Vector((Sx.x,Sx.y+math.sin(INCL)*L1*2,Sx.z+math.cos(INCL)*L1*2))   # brazos paralelos: codos al ancho de los hombros
    u=(tgt-Sx).normalized(); UA[s_]=u; EL[s_]=Sx+u*L1
TH_MIN=math.radians(float(os.environ.get("THMIN","10")))    # arriba: brazos casi estirados, nunca trabados (y el codo sabe hacia dónde mirar)
TH_MAX=math.radians(float(os.environ.get("THMAX","110")))   # abajo: la barra cerca de la frente
# Un solo eje para los dos codos (x): así los dos antebrazos giran igual y la barra gira con ellos como una pieza.
HX=Vector((1,0,0))
if (Matrix.Rotation(0.3,3,HX)@UA["L"]).y<UA["L"].y: HX=-HX
def ROT(th): return Matrix.Rotation(th,3,HX)
# Antebrazos en el mismo plano que los brazos: las manos quedan al ancho de los codos (tramo inclinado exterior de la Z).
F0={}
for s_,sg in (("L",1),("R",-1)):
    F0[s_]=UA[s_].copy()   # antebrazo en la línea del brazo (sin ángulo hacia adentro): el codo no se mueve ni el brazo gira
def antebrazo(s_,th): return (ROT(th)@F0[s_]).normalized()
U0=(UA["L"]+UA["R"]).normalized()               # dirección media de los antebrazos con el brazo estirado
V0=U0.cross(Vector((1,0,0))).normalized()       # perpendicular al antebrazo, hacia la cabeza: hacia acá van las curvas de la Z
if V0.y<0: V0=-V0
# Tramo de agarre inclinado: al ir hacia el centro la barra se desplaza hacia V0 (la mano queda semipronada, el pulgar más arriba).
AZ=float(os.environ.get("AZ","0.035")); LT=0.13  # amplitud de las curvas y largo del tramo inclinado (~28°)
BETA=math.atan2(2*AZ,LT)
def mano0(s_,sg):
    """Agarre con el brazo estirado (th=0): índice a lo largo del tramo inclinado, palma perpendicular."""
    f=F0[s_]; I=(Vector((-sg,0,0))*math.cos(BETA)+V0*math.sin(BETA)).normalized()
    P=f.cross(I).normalized()
    if P.dot(-V0)<0: P=-P
    G=EL[s_]+f*(L2+HB)+P*WY
    return G,P,I
G0={};P0={};I0={}
for s_,sg in (("L",1),("R",-1)): G0[s_],P0[s_],I0[s_]=mano0(s_,sg)
B0=(G0["L"]+G0["R"])/2; GX=abs(G0["L"].x-B0.x)
# ---------- Barra Z (forma de la foto de Pedro: recta en las mangas, W en el centro) ----------
bar=emp("Barra",B0.copy()); bar.rotation_mode='QUATERNION'
def tramo(a,b,r=0.0135): tubo("barra_z",a,b,r,parent=bar)
def pz(x,v): return Vector((x,0,0))+V0*v
xi=GX-LT/2; xo=GX+LT/2
perfil=[(0.62,0),(xo+0.05,0),(xo,-AZ),(xi,AZ),(0.04,-AZ),(0,-AZ)]   # de afuera hacia el centro (lado +x): recta, tramo de agarre, V del centro
pts=[pz(x,v) for x,v in perfil]+[pz(-x,v) for x,v in reversed(perfil[:-1])]
for i in range(len(pts)-1): tramo(pts[i],pts[i+1])
for q in pts[1:-1]:                              # curvas redondeadas: una esfera en cada doblez, sin cortes visibles
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0135,location=q,segments=24,ring_count=12); o_=bpy.context.object
    o_.name="barra_z_curva"; bpy.ops.object.shade_smooth(); o_.data.materials.append(bpy.data.objects[[n for n in bpy.data.objects.keys() if n.startswith("barra_z")][0]].data.materials[0]); o_.parent=bar
for sx in (-1,1):
    lado_="L" if sx>0 else "R"
    cyl(f"manga{lado_}",0.025,0.20,(sx*0.52,0,0),rot=(0,math.radians(90),0),parent=bar)
    for k in range(2): cyl(f"disco{lado_}{k}",0.135,0.03,(sx*(0.45+k*0.034),0,0),rot=(0,math.radians(90),0),m=MDISC,parent=bar,bevel=0.008)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
POST={s_:(-V0-UA[s_]*(-V0).dot(UA[s_])).normalized() for s_ in "LR"}   # hacia donde mira la punta del codo (y el tríceps): siempre la misma
def pose(t):
    th=TH_MIN+(TH_MAX-TH_MIN)*t; R_=ROT(th); gs=[]
    for s_,sg in (("L",1),("R",-1)):
        G=EL[s_]+R_@(G0[s_]-EL[s_]); P=R_@P0[s_]; I=R_@I0[s_]
        W,E=poner_mano(s_,G,P,I,UA[s_],alinear=True)
        A[s_]["pole"].location=EL[s_]+POST[s_]*0.6      # el codo apunta siempre al mismo lado: el brazo no gira sobre su eje
        gs.append(G)
    bar.location=(gs[0]+gs[1])/2; bar.rotation_quaternion=R_.to_quaternion()
    return gs
def keys(fr):
    key_brazos(fr); key_pies(fr); bar.keyframe_insert("location",frame=fr); bar.keyframe_insert("rotation_quaternion",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        print("PROBE",t,"barra",tuple(round(v,3) for v in bar.location),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("head","cojin","apoyado"),("spine02","cojin","apoyado")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))   # posturas de la 2D
    render_plano(pose,(0,0.02,0.75),1.95,[i/(NP-1) for i in range(NP)],lado=-1,ocultar=("discoR","mangaR")); raise SystemExit
CAMS={"manos":((0.55,0.05,1.55),(0,0.6,1.13)),"still":((2.3,-1.0,2.1),(0,0.30,0.78)),"lado":((-3.2,0.0,0.75),(0,0.0,0.7)),"cabeza":((-1.0,1.0,0.75),(0,0.75,0.55)),
      "pies":((0.9,-1.5,0.45),(0.15,-0.75,0.15)),"frente":((0.5,-3.0,1.2),(0,0,0.7))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces()
render(EJ["blend"])
