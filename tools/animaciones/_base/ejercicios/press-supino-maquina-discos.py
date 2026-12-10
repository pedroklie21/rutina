# Ejercicio: Press de pecho acostado en máquina de discos (press-supino-maquina-discos)
# Referencias: guías de "Lever Lying Chest Press (plate loaded)" (fitwill, loadmuscle) y fichas de las máquinas
# de press acostado de palanca (Hammer Strength Iso-Lateral Horizontal Bench Press, Life Fitness).
# Máquina genérica: banco plano y dos palancas independientes con el eje atrás de la cabeza, por fuera del banco;
# manijas horizontales a la altura del pecho y cuernos para los discos en cada palanca.
# Técnica: acostado como en el press de banca, con la cabeza, la espalda alta y los glúteos apoyados y los pies planos.
# Agarre prono; empuja hacia arriba hasta casi estirar los brazos, sin trabar, y baja hasta sentir el estiramiento
# del pecho sin despegar los hombros. Antebrazos verticales (muñeca sobre el codo), codos a ~45–60° del tronco,
# muñecas rectas (C-24) y el brazo no gira sobre su eje.
EJ=dict(id="press-supino-maquina-discos", principal="pecho", secundarios=["triceps","hombro_frontal"],
        blend="escena_press_supino_maquina_discos.blend",
        luces=[("key",(2.6,-1.3,3.0),2.0,150),("fill",(-2.6,-1.0,1.8),3,40),("rim",(-0.8,2.6,2.4),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True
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
def colocar_piernas():
    bpy.context.view_layer.update()
    HIPY=(rig.matrix_world@pb["upperleg02.L"].head).y
    ANKZ=rig.data.bones["foot.L"].head_local.z+0.003
    for s_,sg in (("L",1),("R",-1)):
        A_=Vector((sg*0.24,HIPY-0.44,ANKZ))                   # rodillas a ~90°, pies planos debajo de las rodillas
        poner_pie_rigido(s_,A_,rot_pie(s_,10),rodilla=A_+Vector((sg*0.05,-0.6,0.9)))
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
box("cojin",(0.30,1.12,0.08),(0,0.45,BENCH-0.04),MPAD)
box("base",(0.06,1.40,0.05),(0,0.62,0.025))
for y in (0.06,0.86): box("pata",(0.05,0.05,BENCH-0.08),(0,y,(BENCH-0.08)/2))
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
ARRIBA=Vector((0,0,1)); ABAJO=-ARRIBA; X=Vector((1,0,0)); CABEZA=Vector((0,1,0)); PIES=-CABEZA
GX=float(os.environ.get("GX","0.36"))        # media distancia entre manos: un poco más que los hombros
BOT=Vector((GX, S.y-float(os.environ.get("BY","0.20")), S.z+float(os.environ.get("BZ","0.22"))))      # abajo: manos a la altura de la parte baja del pecho
TOPZ=S.z+math.sqrt(max(0,(L1+L2+HB-float(os.environ.get("TOPM","0.015")))**2-(GX-S.x)**2))
TOP=Vector((GX-0.02, S.y-0.01, TOPZ))         # arriba: brazos casi estirados, sobre los hombros, manos un poco más juntas
PIVY=S.y+float(os.environ.get("PIVY","0.62"))  # el eje de las palancas, atrás de la cabeza
mid=(BOT+TOP)/2; ch=TOP-BOT
# el eje queda sobre la mediatriz de abajo–arriba (en el plano yz), a la altura que da PIVY
nyz=Vector((0,ch.z,-ch.y)).normalized()
if nyz.y<0: nyz=-nyz
k=(PIVY-mid.y)/nyz.y; PIV=Vector((0,PIVY,mid.z+nyz.z*k))
def manija(t,sg):
    a=BOT.copy(); b=TOP.copy(); a.x=b.x=0
    va=a-Vector((0,PIV.y,PIV.z)); vb=b-Vector((0,PIV.y,PIV.z))
    th0=math.atan2(va.z,-va.y); th1=math.atan2(vb.z,-vb.y)
    th=th0+(th1-th0)*t; r=va.length+(vb.length-va.length)*t
    x=BOT.x+(TOP.x-BOT.x)*t
    return Vector((sg*x, PIV.y-r*math.cos(th), PIV.z+r*math.sin(th))), th-th0
RAD=(Vector((0,BOT.y,BOT.z))-Vector((0,PIV.y,PIV.z))).length
LX=float(os.environ.get("LX","0.47"))          # las palancas van por fuera de las manos
LEV={}; MAN={}
for s,sg in (("L",1),("R",-1)):
    e=emp("palanca"+s,Vector((sg*LX,PIV.y,PIV.z))); e.rotation_mode='XYZ'; LEV[s]=e
    G0,_=manija(0,sg)
    hl=Vector((0,G0.y-PIV.y,G0.z-PIV.z))         # de eje a manija (en la palanca)
    tubo("palanca_tubo"+s,Vector((0,0,0)),hl+hl.normalized()*0.06,0.032,parent=e)
    tubo("manija"+s,hl+Vector((-sg*(LX-GX-0.085),0,0)),hl+Vector((-sg*(LX-GX+0.085),0,0)),0.016,m=MGRIP,parent=e)
    tubo("union"+s,hl+Vector((-sg*(LX-GX-0.085),0,0)),hl,0.022,parent=e)
    cu=hl*0.62
    tubo("cuerno"+s,cu,cu+Vector((sg*0.26,0,0)),0.025,parent=e)
    discos("disco"+s,cu+Vector((sg*0.13,0,0)),(sg,0,0),parent=e,n=2)
    tubo("eje"+s,Vector((sg*(LX-0.02),PIV.y,PIV.z)),Vector((sg*(LX+0.12),PIV.y,PIV.z)),0.03)
    tubo("poste"+s,Vector((sg*(LX+0.12),PIV.y,0.05)),Vector((sg*(LX+0.12),PIV.y,PIV.z+0.06)),0.045)
    tubo("pata_poste"+s,Vector((sg*(LX+0.12),PIV.y-0.25,0.03)),Vector((sg*(LX+0.12),PIV.y+0.25,0.03)),0.035)
tubo("travesano",Vector((-(LX+0.12),PIV.y,0.06)),Vector((LX+0.12,PIV.y,0.06)),0.035)
tubo("travesano_alto",Vector((-(LX+0.12),PIV.y+0.04,PIV.z+0.06)),Vector((LX+0.12,PIV.y+0.04,PIV.z+0.06)),0.035)
DCODO=float(os.environ.get("DCODO","0.05"))     # codos hacia afuera (~50° del tronco)
def pose(t):
    for s,sg in (("L",1),("R",-1)):
        G,dth=manija(t,sg); LEV[s].rotation_euler=(-dth,0,0)
        I=Vector((-sg,0,0))                                     # el índice hacia adentro a lo largo de la manija
        D=(ABAJO+X*sg*DCODO).normalized()
        u=(G-SHW[s]).normalized(); post=(D-u*D.dot(u)).normalized()
        W,E=poner_mano(s,G,PIES,I,D,alinear=True)
        A[s]["pole"].location=E+post*0.6                       # la punta del codo con dirección fija: el brazo no gira
def keys(fr):
    key_brazos(fr)
    for s in "LR": LEV[s].keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    log("PROBE hombro",tuple(round(v,3) for v in S),"eje",tuple(round(v,3) for v in PIV),"radio",round(RAD,3),"abajo",tuple(round(v,3) for v in BOT),"arriba",tuple(round(v,3) for v in TOP))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head; fa=(w-e).normalized()
        log("PROBE",t,"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"antebrazo de lado°",round(math.degrees(math.atan2(fa.y,fa.z)),1),
            "de frente°",round(math.degrees(math.atan2(fa.x,fa.z)),1),"codo-tronco°",round(math.degrees(math.atan2(abs(e.x-S.x),abs(e.y-S.y)+1e-6)),0),"flex",round(180-math.degrees((S-e).angle(w-e))),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("head","cojin","apoyado"),("pelvis.L","cojin","apoyado"),("spine02","cojin","apoyado")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.10,0.75),2.0,[i/(NP-1) for i in range(NP)],lado=-1,ocultar=("discoR","cuernoR","palanca_tuboR","ejeR","posteR","pata_posteR","manijaR","unionR","discoL","cuernoL")); raise SystemExit
CAMS={"still":((2.55,-1.30,2.40),(0,0.25,0.62)),"lado":((-3.2,0.1,0.8),(0,0.1,0.7)),"cabeza":((-1.0,1.4,0.9),(0,0.6,0.6)),
      "frente":((0.0,-2.6,1.3),(0,0.2,0.7)),"pies":((1.0,-1.6,0.45),(0.2,-0.9,0.15))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.1,0.6))
render(EJ["blend"])
