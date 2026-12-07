# Gymbrosio · C-14 · Press de banca en 3D (MakeHuman/MPFB + Blender)
# Se ejecuta con los archivos .bat de esta carpeta. No hace falta abrir Blender.
import bpy, math, sys, os, time, importlib
from mathutils import Vector, Matrix
argv=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
MODE=argv[0] if argv else "still"
OUT=argv[4] if len(argv)>4 else os.getcwd()
T0=time.time()
def log(*a):
    msg=" ".join(str(x) for x in a); print("[GYM]",msg, flush=True)
    with open(os.path.join(OUT,"registro.txt"),"a",encoding="utf-8") as f: f.write(time.strftime("%H:%M:%S ")+msg+"\n")
log("Inicio", MODE, "Blender", bpy.app.version_string)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
import addon_utils
if not any(n.endswith("mpfb.services.humanservice") for n in sys.modules):
    for mod in ("bl_ext.blender_org.mpfb","bl_ext.user_default.mpfb","mpfb"):
        try:
            bpy.ops.preferences.addon_enable(module=mod)
            if any(n.endswith("mpfb.services.humanservice") for n in sys.modules) or mod in sys.modules: break
        except Exception: pass
def mpfb(path,key):
    for name in list(sys.modules):
        if name.endswith("mpfb."+path):
            return getattr(importlib.import_module(name),key)
    raise RuntimeError("No encuentro MPFB: revisa que esté instalado y activado en Blender")
HumanService=mpfb("services.humanservice","HumanService")
TargetService=mpfb("services.targetservice","TargetService")
HOP=mpfb("entities.objectproperties","HumanObjectProperties")
LocationService=mpfb("services.locationservice","LocationService")
h=HumanService.create_human()
for k,v in [("gender",1.0),("muscle",1.0),("weight",0.55),("height",0.55),("age",0.5)]:
    HOP.set_value(k, v, entity_reference=h)
TargetService.reapply_macro_details(h)
root=LocationService.get_mpfb_data("targets")
for rel,w in [("torso/torso-muscle-pectoral-incr",0.8),("torso/torso-muscle-dorsi-incr",0.5),("torso/torso-vshape-incr",0.35),
              ("stomach/stomach-tone-incr",0.8),
              ("arms/l-upperarm-muscle-incr",1.0),("arms/r-upperarm-muscle-incr",1.0),
              ("arms/l-upperarm-shoulder-muscle-incr",1.0),("arms/r-upperarm-shoulder-muscle-incr",1.0),
              ("arms/l-lowerarm-muscle-incr",0.6),("arms/r-lowerarm-muscle-incr",0.6),
              ("legs/l-upperleg-muscle-incr",0.7),("legs/r-upperleg-muscle-incr",0.7),
              ("legs/l-lowerleg-muscle-incr",0.6),("legs/r-lowerleg-muscle-incr",0.6)]:
    TargetService.load_target(h, os.path.join(root, rel+".target.gz"), weight=w)
rig=HumanService.add_builtin_rig(h,"default")
h.name="Human"; rig.name="Human.rig"
log("Humano listo", round(time.time()-T0,1),"s")
sc=bpy.context.scene
# ---------- 1. Máscaras de músculos (en reposo) ----------
rig.data.pose_position='REST'; bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
he=h.evaluated_get(dg); me=he.to_mesh()
co=[v.co.copy() for v in me.vertices]; no=[v.normal.copy() for v in me.vertices]
he.to_mesh_clear()
B=lambda n,t="head": getattr(rig.data.bones[n], t+"_local")
sh=B("upperarm01.L"); clav=B("clavicle.L"); ua_a=B("upperarm01.L"); ua_b=B("upperarm02.L","tail")
gi=h.vertex_groups["nipple"].index
nip=[co[v.index] for v in h.data.vertices if any(g.group==gi and g.weight>.5 for g in v.groups)]
nipz=sum(p.z for p in nip)/len(nip); nipy=sum(p.y for p in nip)/len(nip)
body=h.vertex_groups["body"].index
def ss(e0,e1,x):
    t=max(0,min(1,(x-e0)/(e1-e0))); return t*t*(3-2*t)
P=[0.0]*len(co); Sx=[0.0]*len(co)
axis=(ua_b-ua_a); L=axis.length; axis.normalize()
for v in h.data.vertices:
    if not any(g.group==body and g.weight>.5 for g in v.groups): continue
    i=v.index; p=co[i]; n=no[i]; ax=abs(p.x)
    # pecho: abanico desde el esternón hasta la axila, borde inferior curvo que sube hacia el brazo
    rise=ss(0.075,0.17,ax)*0.115
    zlow=nipz-0.038+rise-0.012*math.sin(min(1,ax/0.12)*math.pi)
    ztop=clav.z-0.022-ss(0.10,0.19,ax)*0.03
    lat=sh.x+0.012
    w=ss(0.006,0.016,ax)*(1-ss(lat-0.02,lat,ax))*ss(zlow-0.008,zlow+0.008,p.z)*(1-ss(ztop-0.012,ztop+0.004,p.z))*ss(0.05,-0.25,n.y)*(1-ss(nipy+0.10,nipy+0.13,p.y))
    P[i]=w
    # hombro anterior
    q=Vector((ax,p.y,p.z)); d=(q-Vector((sh.x,sh.y,sh.z))).length
    wd=(1-ss(0.05,0.085,d))*ss(0.15,-0.35,n.y)*ss(sh.z-0.11,sh.z-0.06,p.z)*ss(sh.x-0.06,sh.x-0.02,ax)
    # tríceps (parte de atrás del brazo)
    t=(q-Vector((ua_a.x,ua_a.y,ua_a.z))).dot(Vector((abs(axis.x),axis.y,axis.z)))/L
    nn=Vector((abs(n.x) if p.x>=0 else abs(n.x),n.y,n.z))
    wt=ss(0.18,0.35,t)*(1-ss(0.88,0.98,t))*ss(0.15,0.45,n.y)*ss(sh.x-0.02,sh.x+0.01,ax)
    Sx[i]=max(wd,wt)
attr=h.data.color_attributes.new("musculo",'FLOAT_COLOR','POINT')
for i in range(len(co)): attr.data[i].color=(P[i],Sx[i],0,1)
rig.data.pose_position='POSE'

# ---------- 2. Materiales ----------
def mat(name, rgb, rough=.55, spec=.3):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value=(*rgb,1); b.inputs["Roughness"].default_value=rough
    return m
skin=bpy.data.materials.new("Piel"); skin.use_nodes=True
nt=skin.node_tree; bs=nt.nodes["Principled BSDF"]
at=nt.nodes.new("ShaderNodeAttribute"); at.attribute_name="musculo"
sep=nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(at.outputs["Color"],sep.inputs[0])
m1=nt.nodes.new("ShaderNodeMix"); m1.data_type='RGBA'; m1.inputs[6].default_value=(0.42,0.44,0.48,1); m1.inputs[7].default_value=(0.80,0.33,0.34,1)
nt.links.new(sep.outputs[1],m1.inputs[0])
m2=nt.nodes.new("ShaderNodeMix"); m2.data_type='RGBA'; m2.inputs[7].default_value=(0.78,0.02,0.04,1)
nt.links.new(m1.outputs[2],m2.inputs[6]); nt.links.new(sep.outputs[0],m2.inputs[0])
nt.links.new(m2.outputs[2],bs.inputs["Base Color"]); bs.inputs["Roughness"].default_value=.5
h.data.materials.clear(); h.data.materials.append(skin)
for p in h.data.polygons: p.material_index=0
sub=h.modifiers.new("Suave","SUBSURF"); sub.levels=1; sub.render_levels=1

# ---------- 3. Pose: acostado ----------
rig.rotation_euler=(math.radians(-90),0,0)
BENCH=0.44
rig.location=(0,-1.0,BENCH+0.115)
bpy.context.view_layer.update()
def emp(name,loc):
    e=bpy.data.objects.new(name,None); sc.collection.objects.link(e); e.location=loc; return e
bar=emp("Barra",(0,0,0))
SHW=0.20  # hombros
PALM=os.environ.get("PALM","TRACK_Z")
GX=float(os.environ.get("GX","0.36"))   # mitad del agarre
# La barra pasa por la palma: la muñeca queda 7,5 cm debajo de la barra y 2 cm hacia la cabeza
WY,WZ=float(os.environ.get("WY","0.035")),-float(os.environ.get("HB","0.09"))   # muñeca respecto de la barra: la barra queda contra la palma, en la base de los dedos
hand={s:emp("muneca"+s,((1 if s=="L" else -1)*GX,WY,WZ)) for s in "LR"}
aim={s:emp("dir"+s,((1 if s=="L" else -1)*GX,WY,0.25)) for s in "LR"}      # la mano apunta hacia arriba, alineada con el antebrazo
palm={s:emp("palma"+s,((1 if s=="L" else -1)*(GX-0.6),WY,WZ)) for s in "LR"} # nudillos paralelos a la barra (índice hacia el centro) => la palma mira hacia los pies
for s in "LR":
    for e in (hand[s],aim[s],palm[s]): e.parent=bar
PX,PY,PZ=[float(v) for v in os.environ.get("POLE","0.75,0.35,-0.5").split(",")]
pole_e={s:emp("codo"+s,((1 if s=="L" else -1)*PX,PY,BENCH+PZ)) for s in "LR"}
foot={s:emp("pie"+s,((1 if s=="L" else -1)*0.36,-0.55,0.08)) for s in "LR"}
pole_k={s:emp("rodilla"+s,((1 if s=="L" else -1)*0.75,-1.0,1.3)) for s in "LR"}
pb=rig.pose.bones
IKMODE=os.environ.get("IKROT","2")
IKROT=IKMODE=="1"
LA1=(rig.data.bones["lowerarm02.L"].head_local-rig.data.bones["lowerarm01.L"].head_local).length
medio={s:emp("medio"+s,(0,0,0)) for s in "LR"}
from mathutils import Matrix
for s in "LR":
    if IKROT:
        # la mano: Y hacia arriba (sigue al antebrazo), Z (palma) hacia los pies
        Xa=Vector((0,0,1)).cross(Vector((0,-1,0))); M=Matrix((Xa,(0,0,1),(0,-1,0))).transposed()
        hand[s].rotation_euler=M.to_euler()
        c=pb[f"wrist.{s}"].constraints.new("IK"); c.target=hand[s]; c.pole_target=pole_e[s]; c.chain_count=5
        c.pole_angle=math.radians(float(os.environ.get("PANG","-90"))); c.use_rotation=True; c.iterations=800; c.use_stretch=False
        c.weight=1.0; c.orient_weight=float(os.environ.get("OW","1.0"))
        w=pb[f"wrist.{s}"]; w.ik_stiffness_y=float(os.environ.get("WSTIFF","0.6")); w.ik_stiffness_x=w.ik_stiffness_z=float(os.environ.get("WSW","0.0"))
        if os.environ.get("WLOCK","0")=="1": w.lock_ik_x=True; w.lock_ik_z=True
        la2=pb[f"lowerarm02.{s}"]; la2.lock_ik_x=True; la2.lock_ik_z=True
        ua2=pb[f"upperarm02.{s}"]; ua2.lock_ik_x=True; ua2.lock_ik_z=True; ua2.ik_stiffness_y=float(os.environ.get("USTIFF","0.7"))
    elif IKMODE=="2":
        # brazo + primera mitad del antebrazo por IK; la segunda mitad (hueso de torsión) apunta a la muñeca
        # y hace parte de la pronación; la muñeca hace el resto, así nada se retuerce de golpe
        c=pb[f"lowerarm01.{s}"].constraints.new("IK"); c.target=medio[s]; c.pole_target=pole_e[s]; c.chain_count=3
        c.pole_angle=math.radians(float(os.environ.get("PANG","-90"))); c.iterations=800; c.use_stretch=False
        sg=1 if s=="L" else -1
        Mw=Matrix(((0,-sg,0),(0,0,1),(-sg,0,0))).transposed()   # columnas: X (palma) hacia los pies, Y arriba, Z (nudillos) hacia el centro
        Rr=(rig.data.bones[f"lowerarm02.{s}"].matrix_local.to_3x3().inverted()@rig.data.bones[f"wrist.{s}"].matrix_local.to_3x3())
        Zd=(Mw@Rr.inverted()).col[1-1+2].copy()   # eje Z deseado del antebrazo con la pronación completa
        sg=1 if s=="L" else -1
        tz=emp("torsion"+s,(sg*GX+Zd.x*0.6,WY+Zd.y*0.6,WZ-0.12+Zd.z*0.6)); tz.parent=bar
        la2=pb[f"lowerarm02.{s}"]
        d=la2.constraints.new("DAMPED_TRACK"); d.target=hand[s]; d.track_axis='TRACK_Y'
        l=la2.constraints.new("LOCKED_TRACK"); l.target=tz; l.lock_axis='LOCK_Y'; l.track_axis='TRACK_Z'; l.influence=float(os.environ.get("TWI","0.55"))
        w=pb[f"wrist.{s}"]
        d=w.constraints.new("DAMPED_TRACK"); d.target=aim[s]; d.track_axis='TRACK_Y'
        l=w.constraints.new("LOCKED_TRACK"); l.target=palm[s]; l.lock_axis='LOCK_Y'; l.track_axis=PALM
    else:
        c=pb[f"lowerarm02.{s}"].constraints.new("IK"); c.target=hand[s]; c.pole_target=pole_e[s]; c.chain_count=4; c.pole_angle=math.radians(-90)
        c.iterations=800; c.use_stretch=False
        w=pb[f"wrist.{s}"]
        d=w.constraints.new("DAMPED_TRACK"); d.target=aim[s]; d.track_axis='TRACK_Y'
        l=w.constraints.new("LOCKED_TRACK"); l.target=palm[s]; l.lock_axis='LOCK_Y'; l.track_axis=PALM
for s in "LR":
    c=pb[f"lowerleg02.{s}"].constraints.new("IK"); c.target=foot[s]; c.pole_target=pole_k[s]; c.chain_count=4; c.pole_angle=math.radians(-90)
# agarre: dedos alrededor de la barra (ángulos calculados para que cada dedo rodee la barra sin atravesarla)
GRIP={1:(20,90,0),2:(80,0,40),3:(70,20,60),4:(60,15,60),5:(35,5,50)}
for s in "LR":
    for f,angs in GRIP.items():
        for k,a in zip((1,2,3),angs):
            bn=f"finger{f}-{k}.{s}"
            if bn in pb:
                pb[bn].rotation_mode='XYZ'; pb[bn].rotation_euler=(math.radians(a),0,0)

# ---------- 4. Banco, barra, piso ----------
def box(name,size,loc,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.scale=size
    bpy.ops.object.transform_apply(scale=True); bev=o.modifiers.new("b","BEVEL"); bev.width=0.012; bev.segments=3
    o.data.materials.append(m); return o
mpad=mat("Cojin",(0.09,0.10,0.12),.6); mmet=mat("Metal",(0.32,0.34,0.38),.35); mdisc=mat("Disco",(0.07,0.075,0.085),.5)
box("cojin",(0.30,1.20,0.08),(0,0.40,BENCH-0.04),mpad)
box("base",(0.06,1.0,0.04),(0,0.40,0.03),mmet)
for y in (0.0,0.8): box("pata",(0.05,0.05,BENCH-0.08),(0,y,(BENCH-0.08)/2),mmet)
bpy.ops.mesh.primitive_cylinder_add(radius=0.014,depth=2.1,rotation=(0,math.radians(90),0)); bb=bpy.context.object; bb.data.materials.append(mmet); bb.parent=bar
for sx in (-1,1):
    for x,r,d,m in [(0.80,0.165,0.035,mdisc),(0.84,0.165,0.035,mdisc),(0.91,0.026,0.10,mmet)]:
        bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=(sx*x,0,0),rotation=(0,math.radians(90),0)); o=bpy.context.object; o.data.materials.append(m); o.parent=bar
        if r>0.1: bev=o.modifiers.new("b","BEVEL"); bev.width=0.01; bev.segments=2
bpy.ops.mesh.primitive_plane_add(size=8,location=(0,0,0)); fl=bpy.context.object; fl.is_shadow_catcher=True

# ---------- 5. Movimiento de la barra ----------
# Técnica: antebrazo vertical (muñeca sobre el codo) de frente y de lado durante todo el recorrido.
bpy.context.view_layer.update()
RW=rig.matrix_world
SHW=RW @ pb["upperarm01.L"].head
L1=(rig.data.bones["lowerarm01.L"].head_local-rig.data.bones["upperarm01.L"].head_local).length
L2=(rig.data.bones["wrist.L"].head_local-rig.data.bones["lowerarm01.L"].head_local).length
DX=GX-SHW.x                      # distancia lateral codo-hombro (codo debajo de la mano)
RR=math.sqrt(max(1e-6,L1*L1-DX*DX))
WOFF=Vector((0,WY,WZ))     # la muñeca respecto de la barra
BAR_TOP_Z=SHW.z+RR*0.985+L2-WOFF.z
BAR_BOT_Z=SHW.z+float(os.environ.get("BOTZ","0.13"))
K_OUT=float(os.environ.get("KOUT","0"))
BOTY=float(os.environ.get("BOTY","0.16")); BOTZ=float(os.environ.get("BOTZ","0.14")); PEXP=float(os.environ.get("PEXP","4"))
TOPV=Vector((0, SHW.y, SHW.z+L1+L2-0.012-WOFF.z))
BOTV=Vector((0, SHW.y-BOTY, SHW.z+BOTZ))
def elbow_for(sg, W):
    S_=Vector((sg*SHW.x,SHW.y,SHW.z)); d=(W-S_).length; d=min(d,L1+L2-1e-4); u=(W-S_).normalized()
    a=(L1*L1-L2*L2+d*d)/(2*d); r=math.sqrt(max(0,L1*L1-a*a)); C=S_+u*a
    D=Vector((sg*K_OUT,-float(os.environ.get("KY","0")),-1)).normalized(); v=D-u*D.dot(u)
    if v.length<1e-6: v=Vector((0,-1,0))
    return C+v.normalized()*r, S_
def setbar(t):
    # trayectoria en J: baja casi vertical y la barra avanza pronto hacia el pecho,
    # así el antebrazo queda vertical (muñeca sobre el codo) en todo el recorrido
    f=1-(1-t)**PEXP
    bar.location=Vector((0, TOPV.y+(BOTV.y-TOPV.y)*f, TOPV.z+(BOTV.z-TOPV.z)*t))
    for s,sg in (("L",1),("R",-1)):
        W=bar.location+Vector((sg*GX,WOFF.y,WOFF.z))
        el,S_=elbow_for(sg,W)
        pole_e[s].location=S_+(el-S_)*3.0
        medio[s].location=el+(W-el).normalized()*LA1
def keyall(fr):
    bar.keyframe_insert("location",frame=fr)
    for s in "LR":
        pole_e[s].keyframe_insert("location",frame=fr); medio[s].keyframe_insert("location",frame=fr)
if MODE=="anim":
    FPS=24; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    def pos(f):
        if f<=.10: return 0
        if f<=.55: x=(f-.10)/.45; return x*x*(3-2*x)
        if f<=.62: return 1
        if f<=.85: x=(f-.62)/.23; return 1-x*x*(3-2*x)
        return 0
    for fr in range(N):
        setbar(pos(fr/N)); keyall(fr)
else:
    setbar(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    print("GEOM",tuple(round(v,4) for v in SHW),round(L1,4),round(L2,4))
    for t in (0,0.25,0.5,0.75,1):
        setbar(t); bpy.context.view_layer.update()
        e=RW@pb["lowerarm01.L"].head; w=RW@pb["wrist.L"].head
        def tw(pn,cn):
            P=pb[pn];C=pb[cn]; bp=rig.data.bones[pn]; bc=rig.data.bones[cn]
            q=((bp.matrix_local.inverted()@bc.matrix_local).inverted()@(P.matrix.inverted()@C.matrix)).to_quaternion()
            twist=math.degrees(2*math.atan2(q.y,q.w)); twist=(twist+180)%360-180
            return round(twist,1), round(math.degrees(q.angle),1)
        wp=RW@pb["wrist.L"].matrix
        print("TW ua1-ua2",tw("upperarm01.L","upperarm02.L"),"la1-la2",tw("lowerarm01.L","lowerarm02.L"),"la2-wr",tw("lowerarm02.L","wrist.L"),"palmaZ",tuple(round(v,2) for v in wp.col[2].xyz),"manoY",tuple(round(v,2) for v in wp.col[1].xyz))
        print("PROBE",t,"barra",tuple(round(v,3) for v in bar.location),"codo",tuple(round(v,3) for v in e),"dx",round(w.x-e.x,3),"dy",round(w.y-e.y,3),"dz",round(w.z-e.z,3))
    raise SystemExit

if MODE=="grip":
    setbar(0.5); bpy.context.view_layer.update()
    for m in h.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
    for s_ in "LR":
        MW=RW@pb[f"wrist.{s_}"].matrix; inv=MW.inverted()
        mcp={f:inv@(RW@pb[f"finger{f}-1.{s_}"].head) for f in range(2,6)}
        k=(mcp[2]-mcp[5]); print("GRIP",s_,"knuckle dir local",tuple(round(v,3) for v in k.normalized()),"hand Y len",round(sum(p.y for p in mcp.values())/4,4))
        # lado de la palma: hacia dónde va la punta al cerrar el dedo
        saved={bn:pb[bn].rotation_euler.copy() for bn in pb.keys() if bn.startswith("finger") and bn.endswith(s_)}
        for bn in saved: pb[bn].rotation_euler=(0,0,0)
        bpy.context.view_layer.update(); t0=inv@(RW@pb[f"finger3-3.{s_}"].tail)
        for kk in (1,2,3): pb[f"finger3-{kk}.{s_}"].rotation_euler=(math.radians(40),0,0)
        bpy.context.view_layer.update(); t1=inv@(RW@pb[f"finger3-3.{s_}"].tail)
        print("GRIP",s_,"tip open",tuple(round(v,3) for v in t0),"tip curled +X",tuple(round(v,3) for v in t1))
        for bn,v in saved.items(): pb[bn].rotation_euler=v
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    MW=RW@pb["wrist.L"].matrix; inv=MW.inverted()
    gi={g.name:g.index for g in h.vertex_groups}
    want={gi[n] for n in gi if n.endswith(".L") and (n.startswith("metacarpal") or n=="wrist.L")}
    pts=[]
    for v in me.vertices:
        if any(g.group in want and g.weight>0.5 for g in v.groups): pts.append(inv@(h.matrix_world@v.co))
    print("GRIP palm verts",len(pts))
    for lo,hi in ((0.3,0.5),(0.5,0.7),(0.7,0.9),(0.9,1.05)):
        sel=[p for p in pts if lo*0.1076<=p.y<hi*0.1076]
        if sel: print("GRIP band",lo,hi,"x",round(min(p.x for p in sel),4),round(max(p.x for p in sel),4),"z",round(min(p.z for p in sel),4),round(max(p.z for p in sel),4))
    for f in (2,3,5):
        bn=f"finger{f}-2.L"; fv=[inv@(h.matrix_world@v.co) for v in me.vertices if any(g.group==gi[bn] and g.weight>0.6 for g in v.groups)]
        hd=inv@(RW@pb[bn].head); tl=inv@(RW@pb[bn].tail); ax=(tl-hd).normalized()
        ds=[((p-hd)-ax*(p-hd).dot(ax)).length for p in fv]
        print("GRIP finger",f,"radius",round(sum(ds)/len(ds),4),round(max(ds),4))
    he.to_mesh_clear()
    # optimización del cierre de los dedos alrededor de la barra (en el marco de la muñeca)
    from mathutils import Euler
    s_="L"; WA=pb[f"wrist.{s_}"].matrix; WAi=WA.inverted()
    def chain(f, angs, extra=None):
        par=pb[f"finger{f}-1.{s_}"].parent; P=par.matrix.copy(); PR=rig.data.bones[par.name].matrix_local
        pts=[]
        for kk,a in zip((1,2,3),angs):
            b=rig.data.bones[f"finger{f}-{kk}.{s_}"]; e=Euler((math.radians(a),0,0)) if not (extra and kk==1) else Euler((math.radians(a),0,math.radians(extra)))
            M=P@(PR.inverted()@b.matrix_local)@e.to_matrix().to_4x4()
            hd=WAi@M.translation; tl=WAi@(M@Vector((0,b.length,0)))
            pts.append((hd,tl)); P=M; PR=b.matrix_local
        return pts
    RB=0.014
    for hb,xb in ((0.09,0.035),):
        res={}
        tot=0
        for f,rf in ((2,0.010),(3,0.010),(4,0.0095),(5,0.0075)):
            Rt=RB+rf; best=None
            for a1 in range(0,101,5):
                for a2 in range(0,111,5):
                    for a3 in range(0,101,10):
                        pts=chain(f,(a1,a2,a3)); c=0
                        for si,(hd,tl) in enumerate(pts):
                            for u in ((0.5,1.0) if si==0 else (0.0,0.33,0.66,1.0)):
                                p=hd.lerp(tl,u); d=math.hypot(p.x-xb,p.y-hb)
                                c+=(d-Rt)**2*(1 if d>=Rt-0.002 else 30)
                        if best is None or c<best[0]: best=(c,(a1,a2,a3))
            res[f]=best; tot+=best[0]
        # pulgar: rodea la barra por el otro lado
        Rt=RB+0.011; best=None
        for a1 in range(-60,61,10):
            for z1 in range(-60,61,10):
                for a2 in range(0,91,10):
                    for a3 in range(0,91,15):
                        pts=chain(1,(a1,a2,a3),extra=z1); c=0
                        for si,(hd,tl) in enumerate(pts):
                            for u in ((1.0,) if si==0 else (0.0,0.5,1.0)):
                                p=hd.lerp(tl,u); d=math.hypot(p.x-xb,p.y-hb)
                                c+=(d-Rt)**2*(1 if d>=Rt-0.002 else 30)
                        tip=pts[2][1]; c+=0.3*max(0,tip.y-hb)**2   # la punta del pulgar queda debajo de la barra (lado de la muñeca)
                        if best is None or c<best[0]: best=(c,(a1,z1,a2,a3),tuple(round(v,3) for v in tip))
        print("GRIPOPT thumb",round(best[0]*1e4,3),best[1],"tip",best[2])
        print("GRIPOPT hb",hb,"xb",xb,"total",round(tot*1e4,3),{f:(round(v[0]*1e4,3),v[1]) for f,v in res.items()})
    raise SystemExit
# ---------- 6. Cámara y luces ----------
cam=bpy.data.cameras.new("cam"); cam.lens=46; co_=bpy.data.objects.new("cam",cam); sc.collection.objects.link(co_); sc.camera=co_
co_.location=(2.55,-1.30,2.62)
if MODE=='mano':
    co_.location=bar.location+Vector((0.95,-0.55,0.10))
if MODE=='frente':
    co_.location=Vector((0,-2.2,0.95))
if MODE in ('cerca','cerca2','cerca3'):
    hp=bar.location+Vector((GX,0,0))
    co_.location=hp+{'cerca':Vector((0.28,-0.30,0.12)),'cerca2':Vector((-0.10,-0.40,0.05)),'cerca3':Vector((0.10,0.35,0.15))}[MODE]
tgt=Vector((0,0.11,0.56))
if MODE=='mano': tgt=bar.location+Vector((GX,0,-0.03))
if MODE=='frente': tgt=Vector((0,0.3,0.75))
if MODE in ('cerca','cerca2','cerca3'): tgt=bar.location+Vector((GX,0.01,-0.03))
d=tgt-co_.location; co_.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
w=sc.world or bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(0.8,0.82,0.85,1); w.node_tree.nodes["Background"].inputs[1].default_value=0.22
def area(name,loc,size,energy):
    l=bpy.data.lights.new(name,'AREA'); l.size=size; l.energy=energy; o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
    d=Vector((0,0,0.6))-o.location; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
area("key",(2.2,-0.6,3.0),2.0,140); area("fill",(-2.5,-1.0,1.6),3,35); area("rim",(-1.0,2.0,2.2),1.5,110)
r=sc.render; r.engine='CYCLES';

# GPU: OptiX y, si no, CUDA
dev="CPU"
try:
    pr=bpy.context.preferences.addons["cycles"].preferences
    for t in ("OPTIX","CUDA"):
        try:
            pr.compute_device_type=t; pr.get_devices()
            ds=[d for d in pr.devices if d.type==t]
            if ds:
                for d in pr.devices: d.use = (d.type==t)
                dev=t+" ("+", ".join(d.name for d in ds)+")"; break
        except Exception as e: log("sin",t,e)
except Exception as e: log("error GPU",e)
sc.cycles.device='GPU' if dev!="CPU" else 'CPU'
log("Dispositivo:",dev)

sc.cycles.samples=int(argv[2]) if len(argv)>2 else 32; sc.cycles.use_denoising=True
r.film_transparent=True; r.resolution_x=800; r.resolution_y=600; r.resolution_percentage=100
r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=0.0
if MODE=="anim":
    os.makedirs(os.path.join(OUT,"cuadros"),exist_ok=True); r.filepath=os.path.join(OUT,"cuadros","f_"); t1=time.time(); bpy.ops.render.render(animation=True); log("Animación lista:",sc.frame_end+1,"cuadros en",round(time.time()-t1),"s")
else:
    r.filepath=os.path.join(OUT,argv[3] if len(argv)>3 else "prueba.png"); t1=time.time(); bpy.ops.render.render(write_still=True); log("Cuadro listo en",round(time.time()-t1,1),"s ->",r.filepath)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,"escena_press_banca.blend"))
log("Fin. Total",round(time.time()-T0),"s")
