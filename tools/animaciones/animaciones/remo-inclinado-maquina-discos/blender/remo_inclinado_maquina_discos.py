# Gymbrosio · C-14 · Animación 3D (MakeHuman/MPFB + Blender)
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

# Ejercicio: Remo inclinado con apoyo en el pecho en máquina de discos (remo-inclinado-maquina-discos)
# Técnica: boca abajo sobre el cojín inclinado (~40°), pecho apoyado todo el recorrido, pies firmes en la plataforma.
# Una palanca (T) con manijas neutras a los costados del cojín: desde los brazos colgando, lleva los codos
# hacia atrás y arriba pegados al cuerpo, aprieta la espalda 1 s y baja con control. Muñeca recta.
EJ=dict(id="remo-inclinado-maquina-discos", principal="espalda_media", secundarios=["dorsal","hombro_posterior","biceps"],
        blend="escena_remo_inclinado_maquina_discos.blend",
        luces=[("key",(2.4,2.0,3.2),2.0,150),("fill",(-2.6,0.6,1.8),3,40),("rim",(-1.2,-2.4,2.6),1.5,90)])

# ---------- Máscaras de músculos (en la pose de reposo de MakeHuman) ----------
# Reposo: frente = -y, arriba = +z, lado izquierdo = +x (se usa |x|, sirve para los dos lados).
# Cada función devuelve el peso 0..1 de un vértice para un músculo de config/musculos.
def _ss(e0,e1,x):
    t=max(0.0,min(1.0,(x-e0)/(e1-e0))); return t*t*(3-2*t)
def _seg(p,a,b):
    """posición a lo largo del segmento a→b (0..1) y distancia al eje"""
    ab=b-a; L=ab.length; u=ab/L; t=(p-a).dot(u)/L; d=((p-a)-u*(p-a).dot(u)).length
    return t,d
def mascaras_musculos(h,rig,principal,secundarios):
    rig.data.pose_position='REST'; bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    co=[v.co.copy() for v in me.vertices]; no=[v.normal.copy() for v in me.vertices]
    he.to_mesh_clear()
    B=lambda n,t="head": getattr(rig.data.bones[n], t+"_local").copy()
    SH=B("upperarm01.L"); CLAV=B("clavicle.L"); EL=B("lowerarm01.L"); WR=B("wrist.L")
    HIP=B("upperleg02.L"); KN=B("lowerleg01.L"); AN=B("foot.L"); PEL=B("upperleg01.L")
    WAIST=B("spine03").z; LOWBACK=B("spine04").z
    gi=h.vertex_groups["nipple"].index
    nip=[co[v.index] for v in h.data.vertices if any(g.group==gi and g.weight>.5 for g in v.groups)]
    nipz=sum(p.z for p in nip)/len(nip); nipy=sum(p.y for p in nip)/len(nip)
    body=h.vertex_groups["body"].index
    def m(p,n,nombre):
        ax=abs(p.x); q=Vector((ax,p.y,p.z)); nx=n.x if p.x>=0 else -n.x   # nx>0: hacia afuera
        dS=(q-SH).length
        brazo=_ss(SH.x-0.03,SH.x+0.01,ax)      # fuera del torso
        if nombre=="pecho":
            rise=_ss(0.075,0.17,ax)*0.115
            zlow=nipz-0.038+rise-0.012*math.sin(min(1,ax/0.12)*math.pi)
            ztop=CLAV.z-0.022-_ss(0.10,0.19,ax)*0.03; lat=SH.x+0.012
            return _ss(0.006,0.016,ax)*(1-_ss(lat-0.02,lat,ax))*_ss(zlow-0.008,zlow+0.008,p.z)*(1-_ss(ztop-0.012,ztop+0.004,p.z))*_ss(0.05,-0.25,n.y)*(1-_ss(nipy+0.10,nipy+0.13,p.y))
        if nombre in ("hombro_frontal","hombro_lateral","hombro_posterior"):
            cap=(1-_ss(0.06,0.098,dS))*_ss(SH.z-0.12,SH.z-0.06,p.z)*_ss(SH.x-0.06,SH.x-0.02,ax)
            if nombre=="hombro_frontal": return cap*_ss(0.15,-0.35,n.y)
            if nombre=="hombro_posterior": return cap*_ss(-0.05,0.35,n.y)
            return cap*_ss(0.25,0.6,nx)*_ss(0.3,-0.1,abs(n.y))
        if nombre in ("biceps","triceps"):
            t,d=_seg(q,SH,EL)
            w=_ss(0.18,0.35,t)*(1-_ss(0.88,0.98,t))*brazo
            return w*(_ss(-0.1,-0.4,n.y) if nombre=="biceps" else _ss(0.15,0.45,n.y))
        if nombre=="antebrazo":
            t,d=_seg(q,EL,WR); return _ss(0.02,0.12,t)*(1-_ss(0.6,0.8,t))*brazo
        if nombre in ("dorsal","espalda_media","trapecio","lumbar"):
            atras=_ss(0.05,0.3,n.y)*(1-brazo)
            if nombre=="dorsal":
                # del costado bajo la axila hasta la cintura; deja libre la zona entre los omóplatos
                ztop=SH.z-0.075; zbot=WAIST-0.02
                inner=0.035+0.06*_ss(zbot,ztop,p.z)          # arriba se aleja de la columna
                w=_ss(zbot-0.01,zbot+0.03,p.z)*(1-_ss(ztop-0.02,ztop+0.01,p.z))*_ss(inner,inner+0.02,ax)
                return w*atras*(1-0.85*_ss(nipz-0.06,nipz-0.02,p.z)*(1-_ss(0.10,0.12,ax)))
            if nombre=="espalda_media":
                # romboides y trapecio medio: rombo entre los omóplatos, ancho arriba y angosto abajo
                zb=nipz-0.12; zt=SH.z-0.005
                wz=0.035+0.095*_ss(zb,zt-0.05,p.z)
                return atras*(1-_ss(wz-0.02,wz+0.015,ax))*_ss(zb-0.02,zb+0.04,p.z)*(1-_ss(zt-0.03,zt+0.01,p.z))
            if nombre=="trapecio":
                return _ss(-0.1,0.25,n.y+n.z*0.5)*(1-brazo)*(1-_ss(SH.x-0.05,SH.x-0.01,ax))*_ss(SH.z-0.04,SH.z,p.z)*(1-_ss(CLAV.z+0.12,CLAV.z+0.15,p.z))
            return atras*(1-_ss(0.055,0.075,ax))*_ss(PEL.z+0.02,PEL.z+0.05,p.z)*(1-_ss(WAIST+0.02,WAIST+0.05,p.z))
        if nombre in ("abdomen","oblicuos"):
            frente=_ss(-0.1,-0.4,n.y)*(1-brazo)
            z=_ss(PEL.z+0.0,PEL.z+0.04,p.z)*(1-_ss(nipz-0.07,nipz-0.04,p.z))
            if nombre=="abdomen": return frente*z*(1-_ss(0.065,0.085,ax))
            return _ss(0.35,0.65,nx)*z*(1-_ss(nipz-0.13,nipz-0.09,p.z))*_ss(0.07,0.09,ax)*(1-brazo)*(1-_ss(0.25,0.5,n.y))
        if nombre in ("gluteos","abductores"):
            if nombre=="gluteos":
                return _ss(0.1,0.4,n.y)*_ss(HIP.z-0.10,HIP.z-0.06,p.z)*(1-_ss(PEL.z+0.02,PEL.z+0.06,p.z))*_ss(0.01,0.03,ax)
            return _ss(0.4,0.75,nx)*_ss(HIP.z-0.10,HIP.z-0.05,p.z)*(1-_ss(PEL.z,PEL.z+0.04,p.z))
        if nombre in ("cuadriceps","isquios","aductores"):
            t,d=_seg(q,HIP,KN); w=_ss(-0.05,0.08,t)*(1-_ss(0.85,0.97,t))*_ss(0.03,0.06,ax)
            if nombre=="cuadriceps": return w*_ss(0.12,-0.2,n.y)
            if nombre=="isquios": return w*_ss(0.1,0.4,n.y)
            return w*_ss(0.3,0.6,-nx)*(1-_ss(0.6,0.8,t))
        if nombre=="gemelos":
            t,d=_seg(q,KN,AN); return _ss(0.03,0.1,t)*(1-_ss(0.55,0.7,t))*_ss(0.05,0.35,n.y)
        return 0.0
    P=[0.0]*len(co); Sx=[0.0]*len(co)
    for i in range(len(co)):
        p=co[i]; n=no[i]
        P[i]=m(p,n,principal) if principal else 0.0
        Sx[i]=max([m(p,n,s) for s in secundarios] or [0.0])
    for v in h.data.vertices:   # solo la piel del cuerpo (los ayudantes van al final y no están en la malla evaluada)
        if v.index<len(co) and not any(g.group==body and g.weight>.5 for g in v.groups): P[v.index]=0.0; Sx[v.index]=0.0
    attr=h.data.color_attributes.get("musculo") or h.data.color_attributes.new("musculo",'FLOAT_COLOR','POINT')
    for i in range(len(co)): attr.data[i].color=(P[i],Sx[i],0,1)
    rig.data.pose_position='POSE'
    return P,Sx

# ---------- Biblioteca común de escena (C-14) ----------
# Usa: h, rig, sc, MODE, argv, OUT, log (de la cabecera) y EJ (configuración del ejercicio).
from mathutils import Matrix, Euler
pb=rig.pose.bones
def emp(name,loc=(0,0,0)):
    e=bpy.data.objects.new(name,None); sc.collection.objects.link(e); e.location=loc; return e
def mat(name, rgb, rough=.55):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value=(*rgb,1); b.inputs["Roughness"].default_value=rough
    return m
MPAD=mat("Cojin",(0.09,0.10,0.12),.6); MMET=mat("Metal",(0.32,0.34,0.38),.35); MDISC=mat("Disco",(0.07,0.075,0.085),.5); MGRIP=mat("Goma",(0.05,0.05,0.055),.7)
def box(name,size,loc,m=None,rot=(0,0,0),parent=None,bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.name=name; o.scale=size
    bpy.ops.object.transform_apply(scale=True)
    if bevel: b=o.modifiers.new("b","BEVEL"); b.width=bevel; b.segments=3
    o.data.materials.append(m or MMET)
    if parent: o.parent=parent
    return o
def cyl(name,r,depth,loc,rot=(0,0,0),m=None,parent=None,bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=depth,location=loc,rotation=rot,vertices=32); o=bpy.context.object; o.name=name
    o.data.materials.append(m or MMET)
    if bevel: b=o.modifiers.new("b","BEVEL"); b.width=bevel; b.segments=2
    if parent: o.parent=parent
    return o
def tubo(name,a,b,r,m=None,parent=None):
    """cilindro de a a b (en coordenadas del padre si hay)"""
    a=Vector(a); b=Vector(b); d=b-a
    o=cyl(name,r,d.length,(a+b)/2,m=m,parent=None)
    o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    if parent: o.parent=parent
    return o
def discos(name,centro,eje,parent=None,n=2,r=0.165):
    """discos olímpicos en un cuerno: centro del primero y eje (Vector unitario)"""
    eje=Vector(eje).normalized(); q=eje.to_track_quat('Z','Y').to_euler()
    for i in range(n):
        c=Vector(centro)+eje*(i*0.038); o=cyl(f"{name}{i}",r,0.035,c,rot=q,m=MDISC,parent=None,bevel=0.01)
        if parent: o.parent=parent
def piso():
    bpy.ops.mesh.primitive_plane_add(size=8,location=(0,0,0)); fl=bpy.context.object; fl.is_shadow_catcher=True

# ---------- Músculos y material de la piel ----------
mascaras_musculos(h,rig,EJ["principal"],EJ["secundarios"])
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

# ---------- Brazos: agarre calculado + IK hasta medio antebrazo + torsión repartida ----------
HB,WY=0.09,0.035     # la barra/manija: 9 cm a lo largo de la mano y 3,5 cm hacia la palma desde el eje de la muñeca
LA1=(rig.data.bones["lowerarm02.L"].head_local-rig.data.bones["lowerarm01.L"].head_local).length
L1=(rig.data.bones["lowerarm01.L"].head_local-rig.data.bones["upperarm01.L"].head_local).length
L2=(rig.data.bones["wrist.L"].head_local-rig.data.bones["lowerarm01.L"].head_local).length
A={s:dict(hand=emp("muneca"+s),aim=emp("dir"+s),palm=emp("nudillos"+s),medio=emp("medio"+s),pole=emp("codo"+s),tz=emp("torsion"+s)) for s in "LR"}
RR={s:(rig.data.bones[f"lowerarm02.{s}"].matrix_local.to_3x3().inverted()@rig.data.bones[f"wrist.{s}"].matrix_local.to_3x3()) for s in "LR"}
for s in "LR":
    a=A[s]
    c=pb[f"lowerarm01.{s}"].constraints.new("IK"); c.target=a["medio"]; c.pole_target=a["pole"]; c.chain_count=3
    c.pole_angle=math.radians(-90); c.iterations=800; c.use_stretch=False
    la2=pb[f"lowerarm02.{s}"]
    d=la2.constraints.new("DAMPED_TRACK"); d.target=a["hand"]; d.track_axis='TRACK_Y'
    l=la2.constraints.new("LOCKED_TRACK"); l.target=a["tz"]; l.lock_axis='LOCK_Y'; l.track_axis='TRACK_Z'; l.influence=0.55
    w=pb[f"wrist.{s}"]
    d=w.constraints.new("DAMPED_TRACK"); d.target=a["aim"]; d.track_axis='TRACK_Y'
    l=w.constraints.new("LOCKED_TRACK"); l.target=a["palm"]; l.lock_axis='LOCK_Y'; l.track_axis='TRACK_Z'
GRIP={1:(20,90,0),2:(80,0,40),3:(70,20,60),4:(60,15,60),5:(35,5,50)}
APRIETE=float(os.environ.get("APRIETE","1.0"))   # escala del cierre de los dedos
def dedos(s,cerrar=True):
    for f,angs in GRIP.items():
        for k,a in zip((1,2,3),angs):
            bn=f"finger{f}-{k}.{s}"
            if bn in pb: pb[bn].rotation_mode='XYZ'; pb[bn].rotation_euler=(math.radians(a*(APRIETE if f>1 else 1) if cerrar else 0),0,0)
for s in "LR": dedos(s)
def pecho_frente():
    """y mínima (más adelante) de los pezones en la pose actual: el frente del pecho"""
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi=h.vertex_groups["nipple"].index
    ps=[h.matrix_world@v.co for v in me.vertices if any(g.group==gi and g.weight>.5 for g in v.groups)]
    he.to_mesh_clear(); return Vector((0,min(p.y for p in ps),sum(p.z for p in ps)/len(ps)))
def hombro(s):
    bpy.context.view_layer.update(); return rig.matrix_world@pb[f"upperarm01.{s}"].head
def _codo(s,W,D):
    S_=SHW[s]; d=min((W-S_).length,L1+L2-1e-4); u=(W-S_).normalized()
    aa=(L1*L1-L2*L2+d*d)/(2*d); r=math.sqrt(max(0,L1*L1-aa*aa)); C=S_+u*aa
    Dv=Vector(D).normalized(); v=Dv-u*Dv.dot(u)
    if v.length<1e-6: v=Vector((0,0,-1))
    return C+v.normalized()*r
def poner_mano(s,G,P,I,D,alinear=False):
    """G: punto de agarre (eje de la manija en la palma), P: hacia dónde mira la palma, I: hacia dónde
    apunta el índice a lo largo de la manija, D: dirección preferida del codo (mundo).
    alinear=True: la mano sigue la línea del antebrazo (muñeca recta) girando alrededor de la manija."""
    G=Vector(G); P=Vector(P).normalized(); I=Vector(I).normalized()
    X=P if s=="L" else -P; Z=(I-X*I.dot(X)).normalized(); Y=Z.cross(X).normalized()
    palma=lambda X: X if s=="L" else -X
    for it in range(globals().get("ITER_ALINEAR",4) if alinear else 1):
        W=G-Y*HB-palma(X)*WY; E=_codo(s,W,D)
        if alinear:
            fa=(W-E).normalized(); Yn=fa-Z*fa.dot(Z)
            if Yn.length>1e-4:
                Y=(Y+Yn.normalized()).normalized() if globals().get("ALINEAR_SUAVE",False) else Yn.normalized()   # suave: evita que oscile entre dos posturas
                X=Y.cross(Z).normalized()
                if palma(X).dot(P)<0: Z=-Z; X=Y.cross(Z).normalized()
    W=G-Y*HB-palma(X)*WY; E=_codo(s,W,D)
    a=A[s]; a["hand"].location=W; a["aim"].location=W+Y*0.25; a["palm"].location=W+Z*0.6
    S_=SHW[s]
    a["pole"].location=S_+(E-S_)*3.0; a["medio"].location=E+(W-E).normalized()*LA1
    Mw=Matrix((X,Y,Z)).transposed(); Zd=(Mw@RR[s].inverted()).col[2]
    a["tz"].location=W-Y*0.12+Zd*0.6
    return W,E
def key_brazos(fr):
    for s in "LR":
        for k in ("hand","aim","palm","medio","pole","tz"): A[s][k].keyframe_insert("location",frame=fr)

# ---------- Piernas ----------
PIE={s:emp("pie"+s) for s in "LR"}; RODI={s:emp("rodilla"+s) for s in "LR"}; PUNTA={s:emp("punta"+s) for s in "LR"}
for s in "LR":
    c=pb[f"lowerleg02.{s}"].constraints.new("IK"); c.target=PIE[s]; c.pole_target=RODI[s]; c.chain_count=4; c.pole_angle=math.radians(-90)
    d=pb[f"foot.{s}"].constraints.new("DAMPED_TRACK"); d.target=PUNTA[s]; d.track_axis='TRACK_Y'
def poner_pies(tobillo_L,rodilla_L,punta_L):
    for s,sg in (("L",1),("R",-1)):
        f=lambda v: Vector((sg*v[0],v[1],v[2]))
        PIE[s].location=f(tobillo_L); RODI[s].location=f(rodilla_L); PUNTA[s].location=f(punta_L)

# ---------- Tiempo: 3,6 s, sube-pausa-baja ----------
def fase(f):
    if f<=.10: return 0
    if f<=.55: x=(f-.10)/.45; return x*x*(3-2*x)
    if f<=.62: return 1
    if f<=.85: x=(f-.62)/.23; return 1-x*x*(3-2*x)
    return 0

# ---------- Diagnóstico ----------
def torsiones(s="L"):
    def tw(pn,cn):
        P_=pb[pn];C_=pb[cn]; bp=rig.data.bones[pn]; bc=rig.data.bones[cn]
        q=((bp.matrix_local.inverted()@bc.matrix_local).inverted()@(P_.matrix.inverted()@C_.matrix)).to_quaternion()
        t=math.degrees(2*math.atan2(q.y,q.w)); return round((t+180)%360-180,1)
    return {"la1-la2":tw(f"lowerarm01.{s}",f"lowerarm02.{s}"),"la2-mun":tw(f"lowerarm02.{s}",f"wrist.{s}")}

# ---------- Cámara, luces y render ----------
def camara(loc,tgt,lens=46):
    cam=bpy.data.cameras.new("cam"); cam.lens=lens; co_=bpy.data.objects.new("cam",cam); sc.collection.objects.link(co_); sc.camera=co_
    co_.location=Vector(loc); d=Vector(tgt)-co_.location; co_.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); return co_
def luces(centro=(0,0,0.6)):
    w=sc.world or bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True
    w.node_tree.nodes["Background"].inputs[0].default_value=(0.8,0.82,0.85,1); w.node_tree.nodes["Background"].inputs[1].default_value=0.22
    def area(name,loc,size,energy):
        l=bpy.data.lights.new(name,'AREA'); l.size=size; l.energy=energy; o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
        d=Vector(centro)-o.location; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    for nm,loc,sz,en in EJ.get("luces",[("key",(2.2,-0.6,3.0),2.0,140),("fill",(-2.5,-1.0,1.6),3,35),("rim",(-1.0,2.0,2.2),1.5,110)]):
        area(nm,loc,sz,en)
def render(nombre_blend):
    r=sc.render; r.engine='CYCLES'
    dev="CPU"
    try:
        pr=bpy.context.preferences.addons["cycles"].preferences
        for t in ("OPTIX","CUDA"):
            try:
                pr.compute_device_type=t; pr.get_devices()
                ds=[d for d in pr.devices if d.type==t]
                if ds:
                    for d in pr.devices: d.use=(d.type==t)
                    dev=t+" ("+", ".join(d.name for d in ds)+")"; break
            except Exception as e: log("sin",t,e)
    except Exception as e: log("error GPU",e)
    sc.cycles.device='GPU' if dev!="CPU" else 'CPU'; log("Dispositivo:",dev)
    sc.cycles.samples=int(argv[2]) if len(argv)>2 else 32; sc.cycles.use_denoising=True
    r.film_transparent=True; r.resolution_x=800; r.resolution_y=600; r.resolution_percentage=100
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
    sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=0.0
    if MODE=="anim":
        os.makedirs(os.path.join(OUT,"cuadros"),exist_ok=True); r.filepath=os.path.join(OUT,"cuadros","f_"); t1=time.time()
        bpy.ops.render.render(animation=True); log("Animación lista:",sc.frame_end+1,"cuadros en",round(time.time()-t1),"s")
    else:
        r.filepath=os.path.join(OUT,argv[3] if len(argv)>3 else "prueba.png"); t1=time.time()
        bpy.ops.render.render(write_still=True); log("Cuadro listo en",round(time.time()-t1,1),"s ->",r.filepath)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,nombre_blend))
    log("Fin. Total",round(time.time()-T0),"s")

# ---------- 2D: siluetas planas de perfil para vectorizar (modo "plano") ----------
def render_plano(pose_fn, centro, escala, ts, lado=1, res=(1000,900), giro=0.0, ocultar=()):
    """Renderiza de perfil, sin perspectiva ni sombras, con colores de clase:
    R = músculo (1 principal, 0,5 secundario), G = 1 cerca / 0,5 lejos, B = 1 equipo."""
    for m in h.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
    P,Sx=mascaras_musculos(h,rig,EJ["principal"],EJ["secundarios"])
    rig.data.pose_position='REST'; bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    xs=[v.co.x for v in me.vertices]; he.to_mesh_clear(); rig.data.pose_position='POSE'
    # partes del lado cercano por separado (brazo, pierna, tronco) para que se vea su contorno
    sfx=".L" if lado>0 else ".R"
    gn={g.index:g.name for g in h.vertex_groups}
    def parte(v):
        best=None;bw=0
        for g in v.groups:
            if g.weight>bw: bw=g.weight; best=gn.get(g.group,"")
        return best or ""
    at=h.data.color_attributes.new("plano",'FLOAT_COLOR','POINT')
    for v in h.data.vertices:
        i=v.index
        if i>=len(xs): continue
        r=1.0 if P[i]>0.5 else (0.5 if Sx[i]>0.5 else 0.0)
        nb=parte(v)
        lejos=".R" if lado>0 else ".L"
        if nb.endswith(lejos) and nb.startswith(("upperarm","lowerarm","wrist","finger","metacarpal","upperleg","lowerleg","foot","toe")): g=0.25   # solo las extremidades del lado lejano
        elif nb.endswith(sfx) and nb.startswith(("upperarm","lowerarm","wrist","finger","metacarpal","shoulder")): g=1.0   # brazo cercano
        elif nb.endswith(sfx) and nb.startswith(("upperleg","lowerleg","foot","toe")): g=0.75                         # pierna cercana
        else: g=0.5                                                                                                 # tronco y cabeza
        at.data[i].color=(r,g,0.0,1)
    def emis(name,col=None,attr=None):
        m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree
        for n in list(nt.nodes): nt.nodes.remove(n)
        o=nt.nodes.new("ShaderNodeOutputMaterial"); e=nt.nodes.new("ShaderNodeEmission"); e.inputs[1].default_value=1.0
        if attr:
            a=nt.nodes.new("ShaderNodeAttribute"); a.attribute_name=attr; nt.links.new(a.outputs["Color"],e.inputs[0])
        else: e.inputs[0].default_value=(*col,1)
        nt.links.new(e.outputs[0],o.inputs[0]); return m
    mp=emis("PlanoPiel",attr="plano"); meq=emis("PlanoEquipo",(0,0,1))
    h.data.materials.clear(); h.data.materials.append(mp)
    for o in sc.objects:
        if o.type=='MESH' and o!=h:
            if getattr(o,"is_shadow_catcher",False): o.hide_render=True; continue
            if any(o.name.startswith(n) for n in ocultar): o.hide_render=True; continue
            o.data.materials.clear(); o.data.materials.append(meq)
    for m in h.modifiers:
        if m.type=='SUBSURF': m.levels=1; m.render_levels=2      # más fino: bordes de los músculos más limpios
    cam=bpy.data.cameras.new("camp"); cam.type='ORTHO'; cam.ortho_scale=escala
    co_=bpy.data.objects.new("camp",cam); sc.collection.objects.link(co_); sc.camera=co_
    c=Vector(centro); co_.location=c+Vector((6*lado*math.cos(giro),6*math.sin(giro),0)); co_.rotation_euler=(Vector(centro)-co_.location).to_track_quat('-Z','Y').to_euler()
    r=sc.render; r.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=1; sc.cycles.use_denoising=False
    r.filter_size=0.01; r.film_transparent=True; r.resolution_x,r.resolution_y=res; r.resolution_percentage=100
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='Standard'
    if sc.world: sc.world.node_tree.nodes["Background"].inputs[1].default_value=0.0
    os.makedirs(os.path.join(OUT,"plano"),exist_ok=True)
    for i,t in enumerate(ts):
        pose_fn(t); bpy.context.view_layer.update()
        r.filepath=os.path.join(OUT,"plano",f"p_{i:02d}.png"); bpy.ops.render.render(write_still=True)
    # líneas de contorno (Freestyle) sobre fondo transparente: separan glúteo y asiento, brazo y tronco, etc.
    hold=bpy.data.materials.new("Hueco"); hold.use_nodes=True; nt=hold.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    o_=nt.nodes.new("ShaderNodeOutputMaterial"); hn=nt.nodes.new("ShaderNodeHoldout"); nt.links.new(hn.outputs[0],o_.inputs[0])
    for o in sc.objects:
        if o.type=='MESH' and not o.hide_render: o.data.materials.clear(); o.data.materials.append(hold)
    r.use_freestyle=True; r.line_thickness_mode='ABSOLUTE'; r.line_thickness=1.4
    vl=bpy.context.view_layer; fs=vl.freestyle_settings; fs.crease_angle=math.radians(125)
    ls=fs.linesets[0] if len(fs.linesets) else fs.linesets.new("lineas")
    ls.select_by_visibility=True; ls.visibility='VISIBLE'; ls.select_by_edge_types=True
    for k,v in dict(select_silhouette=True,select_border=True,select_crease=False,select_contour=True,select_external_contour=True,select_material_boundary=False).items(): setattr(ls,k,v)
    ls.linestyle.color=(0,0,0); ls.linestyle.thickness=1.4
    try:
        for i,t in enumerate(ts):
            pose_fn(t); bpy.context.view_layer.update()
            r.filepath=os.path.join(OUT,"plano",f"l_{i:02d}.png"); bpy.ops.render.render(write_still=True)
        # líneas de detalle (pliegues y separación de músculos), más finas: estilo ilustrado
        ls.select_crease=True; fs.crease_angle=math.radians(152); ls.select_silhouette=False; ls.select_border=False
        ls.select_contour=False; ls.select_external_contour=False; r.line_thickness=1.0; ls.linestyle.thickness=1.0
        for i,t in enumerate(ts):
            pose_fn(t); bpy.context.view_layer.update()
            r.filepath=os.path.join(OUT,"plano",f"d_{i:02d}.png"); bpy.ops.render.render(write_still=True)
    except Exception as e: log("Sin líneas Freestyle:",e)
    r.use_freestyle=False
    # luz y sombra (para el estilo ilustrado): gris difuso con una luz desde arriba y adelante
    gris=bpy.data.materials.new("Gris"); gris.use_nodes=True
    bsd=gris.node_tree.nodes["Principled BSDF"]; bsd.inputs["Base Color"].default_value=(0.8,0.8,0.8,1); bsd.inputs["Roughness"].default_value=0.6
    for o in sc.objects:
        if o.type=='MESH' and not o.hide_render: o.data.materials.clear(); o.data.materials.append(gris if o==h else hold)
    for o in list(sc.objects):
        if o.type=='LIGHT': o.hide_render=True
    sl=bpy.data.lights.new("solp",'SUN'); sl.energy=3.0; sl.angle=math.radians(20)
    so=bpy.data.objects.new("solp",sl); sc.collection.objects.link(so)
    so.rotation_euler=(co_.location-Vector(centro)+Vector((0,-2.5,5))).to_track_quat('Z','Y').to_euler()
    if sc.world: sc.world.node_tree.nodes["Background"].inputs[1].default_value=0.35
    sc.cycles.samples=8; sc.cycles.use_denoising=True; r.filter_size=1.0
    for i,t in enumerate(ts):
        pose_fn(t); bpy.context.view_layer.update()
        r.filepath=os.path.join(OUT,"plano",f"s_{i:02d}.png"); bpy.ops.render.render(write_still=True)
    log("Plano listo:",len(ts),"cuadros")

# ---------- Revisión automática (modo "revisar") ----------
from mathutils.bvhtree import BVHTree
def _parte_vertices():
    gn={g.index:g.name for g in h.vertex_groups}; out={}
    for v in h.data.vertices:
        best=None;bw=0
        for g in v.groups:
            nm=gn.get(g.group,"")
            if g.weight>bw and not nm.startswith(("joint","helper","Helper","body","Left","Right","Mid","nipple","Joint")): bw=g.weight; best=nm
        out[v.index]=best or "?"
    return out
def revisar(pose_fn, ts=(0,0.25,0.5,0.75,1.0), contactos=(), trayectoria=None, ignorar=()):
    """Busca el cuerpo atravesando el equipo, mide contactos (parte del cuerpo ↔ objeto) y la rectitud de una trayectoria.
    contactos: [(grupo_de_vertices, prefijo_de_objeto, 'apoyado'|'libre')]. trayectoria: función t -> Vector."""
    for m in h.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
    partes=_parte_vertices(); problemas=[]
    eqs=[o for o in sc.objects if o.type=='MESH' and o!=h and not getattr(o,"is_shadow_catcher",False) and not any(o.name.startswith(n) for n in ignorar)]
    for t in ts:
        pose_fn(t); bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
        pts=[(v.index,h.matrix_world@v.co) for v in me.vertices]
        dentro={}
        for o in eqs:
            bvh=BVHTree.FromObject(o,dg); M=o.matrix_world; Mi=M.inverted()
            for i,p in pts:
                q=Mi@p; r=bvh.find_nearest(q,0.25)
                if r[0] is None: continue
                loc,nor,_,dist=r
                if (q-loc).dot(nor)<-0.004:
                    k=(partes.get(i,"?").split(".")[0],o.name); dentro[k]=max(dentro.get(k,0),dist)
        for (pt,ob),d in sorted(dentro.items(),key=lambda x:-x[1])[:8]:
            if d>0.008: problemas.append(f"t={t}: {pt} atraviesa {ob} ({d*100:.1f} cm)")
        for grupo,pref,tipo in contactos:
            gi=h.vertex_groups[grupo].index
            vs=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group==gi and g.weight>.5 for g in v.groups)]
            obs=[o for o in eqs if o.name.startswith(pref)]
            best=9
            for o in obs:
                bvh=BVHTree.FromObject(o,dg); Mi=o.matrix_world.inverted()
                for p in vs:
                    r=bvh.find_nearest(Mi@p,0.5)
                    if r[0] is not None: best=min(best,r[3])
            if tipo=="apoyado" and best>0.012: problemas.append(f"t={t}: {grupo} no se apoya en {pref} (queda a {best*100:.1f} cm)")
        he.to_mesh_clear()
    if trayectoria:
        P=[trayectoria(t/20) for t in range(21)]; a,b=P[0],P[-1]; u=(b-a).normalized()
        dev=max(((p-a)-u*(p-a).dot(u)).length for p in P)
        msg=f"trayectoria: desvío máximo de la línea recta {dev*100:.1f} cm en {((b-a).length)*100:.0f} cm de recorrido"
        (problemas.append if dev>0.02 else log)(msg)
    for p in problemas: log("REVISAR ✗",p)
    if not problemas: log("REVISAR ✓ sin problemas")
    return problemas

# === ESCENA ===

INC=math.radians(40)                      # inclinación del cojín respecto del piso
ROT=math.radians(90)-INC
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(ROT,0,0)
R=rig.rotation_euler.to_matrix()
ARRIBA=R@Vector((0,0,1)); FRENTE=R@Vector((0,-1,0))      # dirección del tronco y hacia donde mira el pecho
PELVIS=Vector((0,0.34,0.95))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
# piernas apenas dobladas, pies apoyados atrás (talón arriba, planta contra la plataforma)
HIPW=rig.matrix_world@pb["upperleg02.L"].head
TOB=HIPW-ARRIBA*0.775
PIE_DIR=(FRENTE*0.97+ARRIBA*0.26).normalized()      # el pie casi a 90° de la pierna, apoyado en la plataforma inclinada
poner_pies((0.13,TOB.y,TOB.z),(0.16,TOB.y-0.5,TOB.z-0.8),(0.13,TOB.y+PIE_DIR.y*0.15,TOB.z+PIE_DIR.z*0.15))
# ---------- Cojín ----------
def contacto(grupo,direc):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi=h.vertex_groups[grupo].index
    ps=[h.matrix_world@v.co for v in me.vertices if any(g.group==gi and g.weight>.5 for g in v.groups)]
    he.to_mesh_clear(); return max(ps,key=lambda p:p.dot(direc))
NIP=contacto("nipple",FRENTE)
PAD_T=0.07; PAD_L=0.46                    # del pecho al abdomen: las piernas y los brazos quedan libres
pad_c=NIP+FRENTE*(PAD_T/2+0.008)-ARRIBA*0.15
box("cojin",(0.26,PAD_T,PAD_L),pad_c,MPAD,rot=(ROT,0,0))
base_pad=pad_c-ARRIBA*(PAD_L/2-0.10)
for sx in (-0.11,0.11): tubo("soporte_cojin",pad_c+FRENTE*0.04+Vector((sx,0,0)),Vector((sx,pad_c.y,0.05)),0.03)   # dos postes: la palanca pasa entre ellos
# plataformas de los pies (una por pie, la palanca pasa entre las dos), alineadas con la planta
import numpy as np
def planta(s,n0):
    """centro y normal de la planta del pie (los vértices más de abajo del pie, ajustados a un plano)"""
    for m_ in h.modifiers:
        if m_.type=='SUBSURF': m_.show_viewport=False
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gs={h.vertex_groups[n_].index for n_ in [f"foot.{s}"]+[g.name for g in h.vertex_groups if g.name.startswith("toe") and g.name.endswith("."+s)]}
    P=np.array([tuple(h.matrix_world@me.vertices[v.index].co) for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gs and g.weight>.5 for g in v.groups)])
    he.to_mesh_clear()
    n=np.array(tuple(n0))
    for _ in range(3):
        d=P@n; Q=P[d>d.max()-0.012]; c=Q.mean(0); w,V=np.linalg.eigh(np.cov((Q-c).T))
        nn=V[:,0]; n=nn if nn@n>0 else -nn
    d=P@n; c=P[d>d.max()-0.004].mean(0)
    return Vector(tuple(c)), Vector(tuple(n)).normalized()
bpy.context.view_layer.update()
for s,sg in (("L",1),("R",-1)):
    A_=rig.matrix_world@pb[f"foot.{s}"].head; T_=rig.matrix_world@pb[f"foot.{s}"].tail; K_=rig.matrix_world@pb[f"lowerleg02.{s}"].head
    f=(T_-A_).normalized(); u=(A_-K_).normalized(); n0=(u-f*u.dot(f)).normalized()     # n0: sale de la planta (aprox.)
    cs,n=planta(s,n0)                                     # plano real de la planta, ajustado a la malla del pie
    c=cs+n*0.016
    fl=(f-n*f.dot(n)).normalized(); X_=n.cross(fl).normalized()
    Mt=Matrix((X_,n,X_.cross(n))).transposed()
    pl=box("plataforma"+s,(0.15,0.03,0.30),c,MMET,rot=Mt.to_euler(),bevel=0.006)
    if MODE=='probe': print('PIEDBG',s,tuple(round(v,3) for v in A_),tuple(round(v,3) for v in T_),tuple(round(v,3) for v in n),tuple(round(v,3) for v in c))
    tubo("poste_plataforma"+s,c+n*0.02,Vector((c.x,c.y+0.10,0.05)),0.022)
box("base",(0.40,0.06,0.04),(0,pad_c.y,0.02)); box("base2",(0.06,0.06,0.04),(0,TOB.y+0.80,0.02))
# ---------- Palanca en T: eje atrás en el piso, manijas adelante; el recorrido de las manos es casi recto ----------
GX=S.x+0.07
INI=Vector((GX, S.y+0.03, S.z-0.60))            # brazos colgando, manos debajo de los hombros
PIV=Vector((0,TOB.y+0.80,0.05))                  # eje lejos atrás en el piso: arco de radio largo = línea casi recta
RAD=math.hypot(INI.y-PIV.y,INI.z-PIV.z)
TH0=math.atan2(INI.z-PIV.z,INI.y-PIV.y)
DZ=0.32                                           # recorrido de las manijas: de brazos colgando al pecho
th1=math.asin(max(-1,min(1,(INI.z+DZ-PIV.z)/RAD)))
TH1=math.pi-th1 if math.cos(TH0)<0 else th1
def manija(t):
    th=TH0+(TH1-TH0)*t
    return Vector((0,PIV.y+RAD*math.cos(th),PIV.z+RAD*math.sin(th))), th-TH0
LEV=emp("palanca",PIV.copy())
loc0=INI-Vector((INI.x,PIV.y,PIV.z))
TZ=loc0.z-0.14                                   # travesaño por debajo de las manijas: nunca toca el cojín
tubo("palanca_tubo",(0,0,0),(0,loc0.y,TZ),0.03,parent=LEV)
tubo("travesano",(-GX,loc0.y,TZ),(GX,loc0.y,TZ),0.022,parent=LEV)
for sg in (1,-1):
    tubo("subida",(sg*GX,loc0.y,TZ),(sg*GX,loc0.y+0.115,loc0.z-0.01),0.018,parent=LEV)   # se une a la manija detrás del meñique
    tubo("manija",(sg*GX,loc0.y+0.125,loc0.z),(sg*GX,loc0.y-0.09,loc0.z),0.016,m=MGRIP,parent=LEV)
tubo("manga",(0,loc0.y,TZ),(0,loc0.y-0.34,TZ),0.026,parent=LEV)
discos("disco",(0,loc0.y-0.16,TZ),(0,-1,0),parent=LEV,n=2)
piso()
def pose(t):
    c,dth=manija(t); LEV.rotation_euler=(dth,0,0)
    Rl=Matrix.Rotation(dth,3,'X')
    for s,sg in (("L",1),("R",-1)):
        G=PIV+Rl@(Vector((sg*GX,loc0.y,loc0.z)))
        I=Rl@Vector((0,-1,0))                      # manija hacia adelante, gira con la palanca
        poner_mano(s,G,Vector((-sg,0,0)),I,Vector((sg*0.25,0.7,1.0)),alinear=True)
def keys(fr):
    key_brazos(fr); LEV.keyframe_insert("rotation_euler",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        hy=(rig.matrix_world@pb["wrist.L"].matrix).col[1].xyz; fa=(w-e).normalized()
        G_,_=manija(t)
        print("PROBE",t,"manija",tuple(round(v,3) for v in G_),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),"hombro",tuple(round(v,3) for v in S),"mano-antebrazo°",round(math.degrees(hy.angle(fa)),1),torsiones())
    raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("nipple","cojin","apoyado"),("foot.L","plataformaL","apoyado"),("foot.R","plataformaR","apoyado")],trayectoria=lambda t: manija(t)[0]); raise SystemExit
if MODE=="plano":
    render_plano(pose,(0,0.25,0.62),2.15,[i/6 for i in range(7)],giro=math.radians(20)); raise SystemExit
# ---------- Cámaras ----------
HAND=manija(float(argv[1]) if len(argv)>1 and MODE!="anim" else 0.0)[0]+Vector((GX,0,0))
CAMS={"still":((2.5,2.3,2.2),(0,0.05,0.72)),"lado":((3.2,0.15,0.9),(0,0.15,0.75)),
      "frente":((0.6,-3.0,1.3),(0,0.0,0.8)),"atras":((0.0,3.0,2.2),(0,0.0,0.8)),
      "cerca":(HAND+Vector((0.45,-0.25,0.10)),HAND),"pies":(Vector((0.9,TOB.y-0.25,0.45)),Vector((0.1,TOB.y+0.05,TOB.z-0.05)))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.05,0.8))
render(EJ["blend"])
