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

# Ejercicio: Sentadilla búlgara en máquina Smith (sentadilla-bulgara-smith)
# Referencias: free-exercise-db "Smith Single-Leg Split Squat" (dominio público) y guías de técnica de la búlgara
# (ACE, Muscle & Strength, StrengthLog): pie de atrás con el empeine sobre un banco, pie de adelante lejos del banco,
# barra sobre la parte alta de la espalda, tronco apenas inclinado.
# Técnica: la barra de la Smith baja y sube por la guía vertical. Baja hasta que el muslo de adelante queda casi paralelo
# al piso y la rodilla de atrás cerca del suelo; la rodilla de adelante sigue la línea del pie; el pie de adelante queda
# plano y quieto. Sube empujando con el pie de adelante. Aquí trabaja la pierna izquierda (adelante).
EJ=dict(id="sentadilla-bulgara-smith", principal="cuadriceps", secundarios=["gluteos","aductores"], lado="L",
        blend="escena_sentadilla_bulgara_smith.blend",
        luces=[("key",(2.8,-1.6,3.2),2.0,150),("fill",(-2.6,-1.2,1.8),3,40),("rim",(-0.6,2.6,2.6),1.5,110)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True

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
            if nombre=="hombro_posterior":
                # posterior: la parte de atrás del hombro, desde arriba hasta la mitad alta del brazo (no la espalda ni la axila)
                capP=(1-_ss(0.11,0.15,dS))*_ss(SH.z-0.22,SH.z-0.13,p.z)*_ss(SH.x-0.04,SH.x-0.005,ax)
                return max(cap*_ss(-0.05,0.35,n.y), capP*_ss(0.15,0.45,n.y)*_ss(-0.02,0.01,(q-SH).dot(Vector((0.6,0,0.8)))+0.03))
            # lateral: la cabeza media cubre el hombro por fuera y baja por el brazo (en reposo el brazo cae en A)
            capL=(1-_ss(0.11,0.15,dS))*_ss(SH.z-0.23,SH.z-0.14,p.z)*_ss(SH.x-0.03,SH.x,ax)
            o=nx*0.6+n.z*0.8                                 # mira hacia afuera y arriba (no la axila)
            arriba_fuera=(q-SH).dot(Vector((0.6,0,0.8)))           # por encima y por fuera de la articulación (no la axila)
            return capL*_ss(0.05,0.35,o)*_ss(0.97,0.75,abs(n.y))*_ss(-0.015,0.015,arriba_fuera)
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
    # en el reposo las manos cuelgan junto a los muslos: los músculos de piernas y tronco no se pintan en brazos ni manos
    brazos={g.index for g in h.vertex_groups if g.name.startswith(("wrist","finger","metacarpal","lowerarm"))}
    piernas=("gluteos","abductores","cuadriceps","isquios","aductores","gemelos","lumbar","abdomen","oblicuos")
    for v in h.data.vertices:
        if v.index<len(co) and any(g.group in brazos and g.weight>.3 for g in v.groups):
            if principal in piernas: P[v.index]=0.0
            if any(x in piernas for x in secundarios): Sx[v.index]=max([m(co[v.index],no[v.index],x_) for x_ in secundarios if x_ not in piernas] or [0.0])
    # y al revés: los músculos del brazo no se pintan en el muslo ni la cadera (en el reposo la mano roza el muslo)
    piern={g.index for g in h.vertex_groups if g.name.startswith(("upperleg","lowerleg","pelvis","foot","toe"))}
    brazom=("biceps","triceps","antebrazo","hombro_frontal","hombro_lateral","hombro_posterior")
    for v in h.data.vertices:
        if v.index<len(co) and any(g.group in piern and g.weight>.3 for g in v.groups):
            if principal in brazom: P[v.index]=0.0
            if any(x in brazom for x in secundarios): Sx[v.index]=max([m(co[v.index],no[v.index],x_) for x_ in secundarios if x_ not in brazom] or [0.0])
    for v in h.data.vertices:   # solo la piel del cuerpo (los ayudantes van al final y no están en la malla evaluada)
        if v.index<len(co) and not any(g.group==body and g.weight>.5 for g in v.groups): P[v.index]=0.0; Sx[v.index]=0.0
    lado=EJ.get("lado")                 # ejercicio a un brazo: solo se pinta el lado que trabaja ("L" = +x, "R" = -x en el reposo)
    if lado in ("L","R"):
        for i in range(len(co)):
            if (lado=="R" and co[i].x>0.02) or (lado=="L" and co[i].x<-0.02): P[i]=0.0; Sx[i]=0.0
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
# HUESOS RÍGIDOS (pedido de Pedro, 7 dic): en el rig de MakeHuman el muslo (upperleg01+02), la tibia (lowerleg01+02)
# y el brazo (upperarm01+02) son dos huesos seguidos. Si el IK los dobla entre sí, la pierna parece de goma.
# La segunda mitad queda bloqueada: solo se doblan las articulaciones (cadera, rodilla, hombro, codo, tobillo, muñeca).
for s in "LR":
    for bn in (f"upperleg02.{s}",f"lowerleg02.{s}"):
        pb[bn].lock_ik_x=True; pb[bn].lock_ik_y=True; pb[bn].lock_ik_z=True
    pb[f"upperarm02.{s}"].lock_ik_x=True; pb[f"upperarm02.{s}"].lock_ik_z=True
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
PARES_HUESO=(("upperleg01","upperleg02","muslo"),("lowerleg01","lowerleg02","tibia"),("upperarm01","upperarm02","brazo"),("lowerarm01","lowerarm02","antebrazo"))
def huesos_rigidos(tol=3.0):
    """los huesos no se doblan: el ángulo entre las dos mitades de cada hueso no puede pasar el del reposo en más de tol grados"""
    out=[]; M=rig.matrix_world.to_3x3()
    for s in "LR":
        for a,b,nom in PARES_HUESO:
            A_=pb[f"{a}.{s}"]; B_=pb[f"{b}.{s}"]
            ya=(M@A_.matrix.to_3x3().col[1]).normalized(); yb=(M@B_.matrix.to_3x3().col[1]).normalized()
            r=math.degrees(rig.data.bones[f"{a}.{s}"].matrix_local.to_3x3().col[1].angle(rig.data.bones[f"{b}.{s}"].matrix_local.to_3x3().col[1]))
            d=math.degrees(ya.angle(yb))
            if d>r+tol: out.append(f"{nom} {s} doblado {d-r:.0f}° (los huesos no se doblan)")
    return out
MUNECA_TOL=globals().get("MUNECA_TOL",15.0)   # grados que la mano se puede salir de la línea del antebrazo
def munecas_rectas(tol=None):
    """la mano sigue la línea del antebrazo (pedido de Pedro, 8 dic): solo se dobla en los ejercicios de muñeca,
    que lo declaran con MUNECA_TOL más alto en la parte CONFIG"""
    tol=MUNECA_TOL if tol is None else tol
    out=[]; M=rig.matrix_world.to_3x3(); B=rig.data.bones
    for s in "LR":
        fa=(M@pb[f"lowerarm02.{s}"].matrix.to_3x3().col[1]).normalized(); hy=(M@pb[f"wrist.{s}"].matrix.to_3x3().col[1]).normalized()
        r=math.degrees(B[f"lowerarm02.{s}"].matrix_local.to_3x3().col[1].angle(B[f"wrist.{s}"].matrix_local.to_3x3().col[1]))
        d=math.degrees(fa.angle(hy))-r
        if abs(d)>tol: out.append(f"muñeca {s} doblada {abs(d):.0f}° (la mano va en línea con el antebrazo)")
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
        for pr in huesos_rigidos()+munecas_rectas(): problemas.append(f"t={t}: {pr}")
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

# ---------- Pies rígidos y revisión de piernas y pies (C-22, desde el lote 2) ----------
# El pie se coloca como un cuerpo rígido: la planta del reposo (pie plano en el piso) se lleva a donde va,
# con una rotación Rf alrededor del tobillo. La rodilla la resuelve el IK; el pie no apunta a un punto:
# copia una orientación fija en el mundo, así queda plano y quieto aunque se mueva la pierna.
ORP={}
def pies_rigidos():
    for s in "LR":
        fb=pb[f"foot.{s}"]
        for c in list(fb.constraints): fb.constraints.remove(c)
        e=emp("orientpie"+s); e.rotation_mode='QUATERNION'
        c=fb.constraints.new("COPY_ROTATION"); c.target=e; c.target_space='WORLD'; c.owner_space='WORLD'
        ORP[s]=e
def rot_pie(s,abre=0.0,R=None):
    """rotación del pie: 'abre' grados de punta hacia afuera (espejo en cada lado) y luego R (inclinación de la superficie)"""
    sg=1 if s=="L" else -1
    Rz=Matrix.Rotation(math.radians(abre)*sg,3,'Z')
    return (R or Matrix.Identity(3))@Rz
def poner_pie_rigido(s,A,Rf,rodilla=None):
    """A: tobillo (mundo). Rf: rotación del pie respecto del reposo. rodilla: hacia dónde apunta la rodilla (pole)."""
    rb=rig.data.bones[f"foot.{s}"]
    PIE[s].location=Vector(A)
    ORP[s].rotation_quaternion=(Rf@rb.matrix_local.to_3x3()).to_quaternion()
    f=Rf@Vector((0,-1,0))
    if rodilla is None: rodilla=Vector(A)+Vector((0,0,0.45))+f*0.8
    RODI[s].location=Vector(rodilla); PUNTA[s].location=Vector(A)+f*0.15
def key_pies(fr):
    for s in "LR":
        PIE[s].keyframe_insert("location",frame=fr); RODI[s].keyframe_insert("location",frame=fr)
        ORP[s].keyframe_insert("rotation_quaternion",frame=fr)
def _planta_rest():
    """vértices de la planta en el reposo: talón y parte delantera"""
    gs={h.vertex_groups[n].index for n in h.vertex_groups.keys() if (n.startswith("foot.") or n.startswith("toe"))}
    out={"L":{"talon":[],"delante":[]},"R":{"talon":[],"delante":[]}}
    for v in h.data.vertices:
        if v.co.z>0.012 or not any(g.group in gs and g.weight>.4 for g in v.groups): continue
        s="L" if v.co.x>0 else "R"
        if v.co.y>0.015: out[s]["talon"].append(v.index)
        elif v.co.y<-0.07: out[s]["delante"].append(v.index)
    return out
def revisar_piernas(pose_fn, superficies, ts=(0,0.25,0.5,0.75,1.0), quietos=True):
    """superficies: {'L': prefijo_objeto, 'R': prefijo_objeto} donde apoya cada pie.
    Mide en cada momento: talón y parte delantera contra la superficie (apoyado ≤ 1,2 cm, atraviesa > 0,8 cm),
    ángulo planta–superficie (< 10°), flexión del tobillo (arriba ≤ 25°, abajo ≤ 45°), rodilla fuera de la línea
    del pie (< 3 cm) y, si quietos=True, que el pie no se deslice sobre la superficie (< 0,5 cm)."""
    for m in h.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
    PR=_planta_rest(); problemas=[]; prev={}
    B=rig.data.bones
    for t in ts:
        pose_fn(t); bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
        W=lambda i: h.matrix_world@me.vertices[i].co
        NV=len(me.vertices)
        for s in "LR":
            if superficies.get(s) is None: continue      # pie que no apoya la planta (p. ej. el de atrás sobre un banco)
            obs=[o for o in sc.objects if o.type=='MESH' and o.name.startswith(superficies[s])]
            def dist(p):
                best=None
                for o in obs:
                    bvh=BVHTree.FromObject(o,dg); Mi=o.matrix_world.inverted(); q=Mi@p
                    r=bvh.find_nearest(q,0.5)
                    if r[0] is None: continue
                    loc,nor,_,d=r; sd=(q-loc).dot(nor); n_w=(o.matrix_world.to_3x3()@nor).normalized()
                    if best is None or abs(sd)<abs(best[0]): best=(sd*o.matrix_world.to_scale()[0],n_w,o.matrix_world@loc,o)
                return best
            res={}
            for zona in ("talon","delante"):
                ds=[dist(W(i)) for i in PR[s][zona] if i<NV]; ds=[d for d in ds if d]
                res[zona]=(min(d[0] for d in ds),ds)   # el punto más cercano (o más metido) de esa zona
            for zona,(dmin,ds) in res.items():
                if dmin>0.012: problemas.append(f"t={t}: {zona} del pie {s} flota ({dmin*100:.1f} cm)")
                if dmin<-0.008: problemas.append(f"t={t}: {zona} del pie {s} atraviesa ({-dmin*100:.1f} cm)")
            # ángulo de la planta: plano por los puntos más bajos del talón y de la parte delantera
            ps=[W(i) for i in PR[s]["talon"]+PR[s]["delante"] if i<NV]
            import numpy as np
            P=np.array([tuple(p) for p in ps]); c=P.mean(0); w,V=np.linalg.eigh(np.cov((P-c).T)); n=Vector(tuple(V[:,0]))
            nsup=res["talon"][1][0][1]
            ang=math.degrees(math.acos(min(1,abs(n.dot(nsup)))))
            if ang>10: problemas.append(f"t={t}: planta del pie {s} a {ang:.0f}° de la superficie")
            # tobillo y rodilla
            K=rig.matrix_world@pb[f"lowerleg01.{s}"].head; A_=rig.matrix_world@pb[f"foot.{s}"].head; Hh=rig.matrix_world@pb[f"upperleg02.{s}"].head
            fw=(rig.matrix_world.to_3x3()@pb[f"foot.{s}"].matrix.to_3x3()@(B[f"foot.{s}"].matrix_local.to_3x3().inverted()@Vector((0,-1,0)))).normalized()
            u=(K-A_).normalized(); u0=(B[f"lowerleg01.{s}"].head_local-B[f"foot.{s}"].head_local).normalized()
            dors=math.degrees(Vector((0,-1,0)).angle(u0))-math.degrees(fw.angle(u))
            if dors>25: problemas.append(f"t={t}: tobillo {s} doblado hacia arriba {dors:.0f}° (máx. ~25°)")
            if dors<-45: problemas.append(f"t={t}: tobillo {s} doblado hacia abajo {-dors:.0f}° (máx. ~45°)")
            nrm=(Hh-A_).cross(fw)
            if nrm.length<0.30*(Hh-A_).length:          # cadera casi en la línea del pie (acostado): el plano queda mal definido;
                nrm=fw.cross(Vector((0,0,1)))            # se usa el plano vertical del pie (tobillo + punta)
            off=(K-A_).dot(nrm.normalized()) if nrm.length>1e-6 else 0
            if abs(off)>0.03: problemas.append(f"t={t}: rodilla {s} fuera de la línea del pie {off*100:+.1f} cm")
            # deslizamiento sobre la superficie (en coordenadas del objeto)
            o=res["talon"][1][0][3]; loc_rel=o.matrix_world.inverted()@W([i for i in PR[s]["talon"] if i<NV][0])
            if quietos and s in prev:
                d=(loc_rel-prev[s]).length*o.matrix_world.to_scale()[0]
                if d>0.005: problemas.append(f"t={t}: pie {s} se desliza {d*100:.1f} cm")
            prev[s]=loc_rel
            if s=="L": log(f"PIERNAS t={t}: talón {res['talon'][0]*100:+.1f} cm · delante {res['delante'][0]*100:+.1f} cm · planta {ang:.0f}° · tobillo {dors:+.0f}° · rodilla {off*100:+.1f} cm")
        he.to_mesh_clear()
    for p in problemas: log("PIERNAS ✗",p)
    if not problemas: log("PIERNAS ✓ sin problemas")
    return problemas

# === ESCENA ===

pies_rigidos()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
Bn=rig.data.bones
ARRIBA=Vector((0,0,1)); FRENTE=Vector((0,-1,0)); ATRAS=-FRENTE; X=Vector((1,0,0))
HIPR=(Bn["upperleg01.L"].head_local+Bn["upperleg01.R"].head_local)/2
LT=(Bn["lowerleg01.L"].head_local-Bn["upperleg01.L"].head_local).length
LS=(Bn["foot.L"].head_local-Bn["lowerleg01.L"].head_local).length
ANKZ=Bn["foot.L"].head_local.z+0.003
LEAN=math.radians(float(os.environ.get("LEAN","12")))      # tronco apenas inclinado (constante: la barra baja recta)
AX=float(os.environ.get("AX","0.11"))                         # pies a la anchura de la cadera (un poco menos)
FRONT=float(os.environ.get("FRONT","0.50"))                   # tobillo de adelante delante de la cadera
BACK=float(os.environ.get("BACK","0.62"))                     # tobillo de atrás detrás de la cadera (sobre el banco)
PF=math.radians(float(os.environ.get("PF","148")))            # pie de atrás: punta hacia atrás y abajo, empeine sobre el banco
ZB=float(os.environ.get("ZB","0.52"))                          # altura del tobillo de atrás
HZ0=float(os.environ.get("HZ0","0.78")); HZ1=float(os.environ.get("HZ1","0.53"))   # altura de la cadera arriba y abajo
HY=0.0
def colocar(t):
    hz=HZ0+(HZ1-HZ0)*t
    H=Vector((0,HY,hz))
    rig.matrix_world=Matrix.Translation(H)@Matrix.Rotation(LEAN,4,'X')@Matrix.Translation(-HIPR)
    A_=Vector((AX,HY-FRONT,ANKZ))
    poner_pie_rigido("L",A_,rot_pie("L",6),rodilla=A_+Vector((0.02,-0.7,0.6)))
    A_=Vector((-AX,HY+BACK,ZB))
    poner_pie_rigido("R",A_,Matrix.Rotation(PF,3,'X'),rodilla=A_+Vector((0,-0.9,-0.6)))
    bpy.context.view_layer.update()
    return H
def verts(grupos,peso=.4,filtro=None):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear(); return [p for p in ps if (filtro is None or filtro(p))]
# ---------- Banco para el pie de atrás (su altura sale del empeine) ----------
colocar(0.0)
_pie=verts(("foot.R","toe1-1.R","toe2-1.R","toe3-1.R","toe4-1.R","toe5-1.R"),.3)
BZ=min(p.z for p in _pie); _py=sum(p.y for p in _pie)/len(_pie)
box("banco",(0.30,0.42,0.08),(-AX,_py+0.10,BZ-0.04),MPAD)
box("banco_base",(0.06,0.40,0.04),(-AX,_py+0.10,0.02))
tubo("banco_pata",(-AX,_py+0.10,0.04),(-AX,_py+0.10,BZ-0.08),0.035)
# ---------- Barra: sobre la parte alta de la espalda (trapecio), por detrás del cuello ----------
def trapecio():
    """la barra apoya sobre la parte alta del trapecio: unos cm por encima de los hombros y detrás de la espalda (no en el cuello)"""
    up=Matrix.Rotation(LEAN,3,'X')@ARRIBA; bk=Matrix.Rotation(LEAN,3,'X')@ATRAS
    Sm=(hombro("L")+hombro("R"))/2
    c=Sm+up*float(os.environ.get("BUP","0.05"))
    vs=verts(("spine01","spine02","neck01","clavicle.L","clavicle.R","shoulder01.L","shoulder01.R"),.2,lambda p: abs(p.x)<0.10)
    atras=max(((p-c).dot(bk) for p in vs if abs((p-c).dot(up))<0.03),default=0.08)
    return c+bk*(atras+0.016)
colocar(0.0); T0=trapecio()
OFF=T0-colocar(0.0)                     # la barra se mueve con la cadera: lean constante → línea vertical
Y_BAR=T0.y
RX=0.62
for sg in (1,-1):
    cyl("guia",0.022,2.10,(sg*RX,Y_BAR,1.05))
    box("poste",(0.07,0.07,2.15),(sg*(RX+0.10),Y_BAR+0.02,1.075))
    box("base",(0.08,1.20,0.06),(sg*(RX+0.10),Y_BAR+0.02,0.03))
box("techo",(2*RX+0.27,0.08,0.07),(0,Y_BAR+0.02,2.18))
BAR=emp("barra",T0)
cyl("barra_tubo",0.0145,2.0,(0,0,0),rot=(0,math.radians(90),0),parent=BAR)
for sg in (1,-1):
    box("carro",(0.07,0.06,0.10),(sg*RX,0,0.0),parent=BAR)
    cyl("manga",0.025,0.30,(sg*0.85,0,0),rot=(0,math.radians(90),0),parent=BAR)
    discos("disco",(sg*0.74,0,0),(sg,0,0),parent=BAR,n=1,r=0.165)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
GX=float(os.environ.get("GX","0.32"))
RL=Matrix.Rotation(LEAN,3,'X')
# Agarre completo (pulgar rodeando la barra, como recomienda Elitefts para mantener los codos abajo). La barra cruza
# la palma un poco en diagonal, así que el anular y el meñique se cierran algo menos para rodearla sin atravesarla
# (modo dedosopt, 11 dic; revisado de cerca con las cámaras mano_*).
if os.environ.get("SINPULGAR","1")=="1":
    GRIP.update({1:(20,90,0),2:(80,0,40),3:(63,18,54),4:(51,12.8,51),5:(24.5,3.5,35)})
    if os.environ.get("PULG"): GRIP[1]=tuple(float(x) for x in os.environ["PULG"].split(","))
    GRIPZ={}
    if os.environ.get("GRIPFIT"):
        for _f,_v in eval(os.environ["GRIPFIT"]).items(): GRIP[_f]=tuple(_v[:3]); GRIPZ[_f]=(_v[3] if len(_v)>3 else 0)
    for _s in "LR":
        dedos(_s)
        for _f,_z in GRIPZ.items():   # abducción en el nudillo: el dedo se cierra en el plano perpendicular a la barra
            _b=pb[f"finger{_f}-1.{_s}"]; _e=_b.rotation_euler.copy(); _e.z=math.radians(_z if _s=="L" else -_z); _b.rotation_euler=_e
WY=float(os.environ.get("WYB","0.035")); HB=float(os.environ.get("HBB","0.09"))   # la barra un poco más lejos de la palma: con el agarre en diagonal los dedos la rodean sin atravesarla
def pose(t):
    H=colocar(t)
    # escápulas juntas y hacia atrás (la indicación de las guías para hacer el "estante" de la barra): el hombro
    # retrocede unos cm, la mano queda más cerca del hombro y el codo puede ir debajo de la barra
    for _s in "LR":
        _b=pb[f"clavicle.{_s}"]; _b.rotation_mode='XYZ'
        _b.rotation_euler=(math.radians(float(os.environ.get("CLAVX","-15"))),0,math.radians(float(os.environ.get("CLAVZ","0"))*(1 if _s=="L" else -1)))
    bpy.context.view_layer.update()
    for s in "LR": SHW[s]=hombro(s)
    B=H+OFF; BAR.location=B
    for s,sg in (("L",1),("R",-1)):
        G=B+Vector((sg*GX,0,0))
        # antebrazo casi paralelo al tronco (codo debajo de la barra, como piden las guías de sentadilla):
        # el codo objetivo queda a lo largo del eje del tronco, debajo de la mano
        ua=(Matrix.Rotation(math.radians(float(os.environ.get("FAT","30"))),3,'X')@(RL@ARRIBA)).normalized()
        Wt=G-ua*HB; Et=Wt-ua*L2+Vector((sg*float(os.environ.get("EX","0.25")),0,0))
        D=Et-(SHW[s]+Wt)/2
        W_,E_=poner_mano(s,G,(RL@Vector((0,-1,0))).normalized(),Vector((-sg,0,0)),D,alinear=True)
        if os.environ.get("DIAG","1")=="1":
            # la barra cruza la palma en diagonal (como al agarrar ancho con los codos abajo): el eje del agarre
            # queda perpendicular al antebrazo y la muñeca recta
            fa=(W_-E_).normalized(); I2=Vector((-sg,0,0)); I2=(I2-fa*I2.dot(fa)).normalized()
            Ib=(Vector((-sg,0,0)).lerp(I2,float(os.environ.get("DIAGK","0.3")))).normalized()
            poner_mano(s,G,(RL@Vector((0,-1,0))).normalized(),Ib,D,alinear=True)
    return B
SHW={}
def keys(fr):
    key_brazos(fr); key_pies(fr); BAR.keyframe_insert("location",frame=fr)
    rig.keyframe_insert("location",frame=fr); rig.keyframe_insert("rotation_euler",frame=fr)
rig.rotation_mode='XYZ'
def fijar_rig():
    loc,rot,sca=rig.matrix_world.decompose(); rig.location=loc; rig.rotation_euler=rot.to_euler('XYZ')
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); fijar_rig(); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="probe":
    log("PROBE banco z",round(BZ,3),"barra",tuple(round(v,3) for v in T0))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        for s in "LR":
            Hh=rig.matrix_world@pb[f"upperleg01.{s}"].head; K=rig.matrix_world@pb[f"lowerleg01.{s}"].head; A_=rig.matrix_world@pb[f"foot.{s}"].head
            mus=math.degrees(math.atan2((K-Hh).z,abs((K-Hh).y)))
            log("PROBE",t,s,"rodilla z",round(K.z,3),"muslo° (desde horizontal)",round(mus),"rodilla°",round(180-math.degrees((Hh-K).angle(A_-K))),
                "tibia°",round(math.degrees(math.atan2((K-A_).y,(K-A_).z))))
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head; fa=w-e
        ang=math.degrees(math.atan2(fa.y,fa.z))-math.degrees(math.atan2((RL@ARRIBA).y,(RL@ARRIBA).z))
        log("PROBE",t,"antebrazo de frente (0=vertical)°",round(math.degrees(math.asin(max(-1,min(1,fa.normalized().x)))),1))
        log("PROBE",t,"antebrazo vs tronco (de lado)°",round(ang,1),"codo",tuple(round(v,3) for v in e),torsiones(),munecas_rectas(1))
    raise SystemExit
if MODE=="huesos":
    pose(0.0)
    for f in range(1,6):
        for k in (1,2,3):
            b=rig.data.bones[f"finger{f}-{k}.L"]; log("HUESO",b.name,"padre",b.parent.name,"largo",round(b.length,4))
    tubo=bpy.data.objects["barra_tubo"]; log("TUBO",tuple(round(v,3) for v in tubo.matrix_world.translation),tuple(round(v,3) for v in (tubo.matrix_world.to_3x3()@Vector((0,0,1)))))
    raise SystemExit
if MODE=="dedosfit":
    # Ajuste por articulación: cada falange rodea la barra (toca su superficie) sin atravesarla.
    # Cinemática directa de los huesos de los dedos (rápida), luego se comprueba con la malla.
    pose(0.0); bpy.context.view_layer.update()
    tubo=bpy.data.objects["barra_tubo"]; ax=(tubo.matrix_world.to_3x3()@Vector((0,0,1))).normalized(); c0=tubo.matrix_world.translation
    RB=0.0145; RF=float(os.environ.get("RF","0.0085")); RC=RB+RF
    s_="L"; MW=rig.matrix_world
    def dist(q): d=q-c0; return (d-ax*d.dot(ax)).length
    def fk(f,angs):
        P=pb[rig.data.bones[f"finger{f}-1.{s_}"].parent.name]; M=MW@P.matrix; segs=[]
        for k,a in zip((1,2,3),angs):
            b=rig.data.bones[f"finger{f}-{k}.{s_}"]; rel=b.parent.matrix_local.inverted()@b.matrix_local
            M=M@rel@Matrix.Rotation(math.radians(a),4,'X')
            segs.append([M@Vector((0,b.length*u/4,0)) for u in range(5)])
        return segs
    def costo(f,angs,pulgar=False):
        segs=fk(f,angs); c=0; gaps=[]
        for i,sg in enumerate(segs):
            ds=[dist(q) for q in sg]
            c+=1000*sum(max(0,RC-d)**2 for d in ds)/1e-4
            gaps.append(min(ds)-RC)
        w=(0,1,1) if pulgar else (0.6,1,1)
        c+=sum(wi*(g/0.005)**2 for wi,g in zip(w,gaps))
        return c,gaps
    out={}
    for f in (2,3,4,5,1):
        best=None
        r1=range(-20,101,5) if f>1 else range(-60,41,5)
        for a1 in r1:
            for a2 in range(0,111,5):
                for a3 in range(0,91,10):
                    c,g=costo(f,(a1,a2,a3),pulgar=(f==1))
                    if best is None or c<best[0]: best=(c,(a1,a2,a3),g)
        out[f]=best[1]; log("FIT",f,best[1],"costo",round(best[0],2),"huecos cm",[round(x*100,2) for x in best[2]])
    log("FIT GRIP",out); raise SystemExit
if MODE=="clav":
    pose(0.0); bpy.context.view_layer.update(); S0=hombro("L"); log("CLAV base",tuple(round(v,3) for v in S0))
    for bn in ("clavicle.L","shoulder01.L"):
        if bn not in pb: log("CLAV no existe",bn); continue
        b=pb[bn]; b.rotation_mode='XYZ'
        for i,axn in enumerate("XYZ"):
            for a in (-15,15):
                e=[0,0,0]; e[i]=math.radians(a); b.rotation_euler=e; bpy.context.view_layer.update()
                d=hombro("L")-S0; log("CLAV",bn,axn,a,"delta cm",tuple(round(v*100,1) for v in d))
        b.rotation_euler=(0,0,0)
    raise SystemExit
if MODE=="fktest":
    pose(0.0); MW=rig.matrix_world; s_="L"
    for f,angs in ((2,(40,60,40)),(3,(10,80,50)),(1,(-30,40,20))):
        for k,a in zip((1,2,3),angs): pb[f"finger{f}-{k}.L"].rotation_mode='XYZ'; pb[f"finger{f}-{k}.L"].rotation_euler=(math.radians(a),0,0)
        bpy.context.view_layer.update()
        P=pb[rig.data.bones[f"finger{f}-1.{s_}"].parent.name]; M=MW@P.matrix
        for k,a in zip((1,2,3),angs):
            b=rig.data.bones[f"finger{f}-{k}.{s_}"]; rel=b.parent.matrix_local.inverted()@b.matrix_local
            M=M@rel@Matrix.Rotation(math.radians(a),4,'X')
        real=MW@pb[f"finger{f}-3.L"].tail; fkp=M@Vector((0,rig.data.bones[f"finger{f}-3.L"].length,0))
        log("FKTEST",f,"error cm",round((real-fkp).length*100,3))
        # dirección de flexión: ¿hacia la palma?
        w=MW@pb["wrist.L"].matrix; palmX=(w.to_3x3()@Vector((1,0,0))).normalized()
        d=(MW@pb[f"finger{f}-3.L"].tail)-(MW@pb[f"finger{f}-1.L"].head); log("FKTEST",f,"punta hacia palma (+X L)",round(d.normalized().dot(palmX),2))
    raise SystemExit
if MODE=="manofit":
    # Busca dónde va la barra en la mano (WY, HB, diagonal) para que toque la palma en la base de los dedos,
    # con la muñeca recta, y luego cierra cada dedo alrededor de ella (cinemática directa).
    tubo=bpy.data.objects["barra_tubo"]; RB=0.0145; RF=float(os.environ.get("RF","0.0085")); RC=RB+RF; MW=rig.matrix_world; s_="L"
    def ejes():
        ax=(tubo.matrix_world.to_3x3()@Vector((0,0,1))).normalized(); return ax,tubo.matrix_world.translation.copy()
    def fk(f,angs,z=0):
        P=pb[rig.data.bones[f"finger{f}-1.{s_}"].parent.name]; M=MW@P.matrix; segs=[]
        for k,a in zip((1,2,3),angs):
            b=rig.data.bones[f"finger{f}-{k}.{s_}"]; rel=b.parent.matrix_local.inverted()@b.matrix_local
            R=Euler((math.radians(a),0,math.radians(z if k==1 else 0)),'XYZ').to_matrix().to_4x4()
            M=M@rel@R; segs.append([M@Vector((0,b.length*u/4,0)) for u in range(5)])
        return segs
    gpal={h.vertex_groups[n].index for n in h.vertex_groups.keys() if n.startswith("metacarpal") and n.endswith(".L")}
    def palma(ax,c0):
        dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh(); m=9
        for v in me.vertices:
            if any(g.group in gpal and g.weight>.5 for g in v.groups):
                q=h.matrix_world@v.co; d=q-c0; m=min(m,(d-ax*d.dot(ax)).length-RB)
        he.to_mesh_clear(); return m
    def ajustar(ax,c0):
        global NP_
        M=MW@pb["metacarpal2.L"].matrix; q=M@Vector((0,rig.data.bones["metacarpal2.L"].length*0.8,0))-c0; NP_=(q-ax*q.dot(ax)).normalized()
        dist=lambda q:((q-c0)-ax*(q-c0).dot(ax)).length; tot=0; res={}
        for f in (2,3,4,5,1):
            best=None
            r1=range(-20,101,10) if f>1 else range(-60,41,10)
            g0=GRIP0[f]
            combos=[(g0[0]+d1,g0[1]+d2,g0[2]+d3,z) for d1 in range(-30,31,10) for d2 in range(-20,41,10) for d3 in range(-30,31,15) for z in (range(-30,31,5) if f>1 else (0,))]
            for a1,a2,a3,zz in combos:
                        segs=fk(f,(a1,a2,a3),zz); c=0; gaps=[]
                        c+=(zz/20)**2
                        for sg in segs:
                            ds=[dist(q) for q in sg]; c+=1e7*sum(max(0,RC-d)**2 for d in ds); gaps.append(min(ds)-RC)
                        w=(0,1,1) if f==1 else (1,1,1)
                        c+=sum(wi*(g/0.005)**2 for wi,g in zip(w,gaps))
                        # la punta del dedo da la vuelta a la barra: queda del lado opuesto a la palma
                        tp=segs[2][-1]-c0; tp=tp-ax*tp.dot(ax); th=math.degrees(tp.angle(NP_)) if tp.length>1e-6 else 0
                        c+=(max(0,(150 if f>1 else 120)-th)/10)**2
                        c+=sum(((x-y)/25)**2 for x,y in zip((a1,a2,a3),g0))   # cerca del agarre normal (que se ve natural)
                        # los dedos rodean la barra (cruzan por encima), no se acuestan a lo largo de ella
                        for sg in segs[1:]:
                            dv=(sg[-1]-sg[0]).normalized(); c+=(max(0,abs(dv.dot(ax))-0.45)/0.1)**2
                        mp=segs[1][2]-c0; mp=mp-ax*mp.dot(ax); thm=math.degrees(mp.angle(NP_))
                        if f>1: c+=(max(0,70-thm)/10)**2
                        if best is None or c<best[0]: best=(c,(a1,a2,a3,zz),[round(x*100,1) for x in gaps])
            res[f]=best; tot+=best[0]
        return tot,res
    GRIP0={1:(20,90,0),2:(80,0,40),3:(70,20,60),4:(60,15,60),5:(35,5,50)}
    resultados=[]
    for wy in (0.030,0.035,0.040):
        for hb in (0.085,0.09,0.095):
            for dk in (0.45,0.6,0.8):
                globals()["WY"]=wy; globals()["HB"]=hb; os.environ["DIAGK"]=str(dk)
                pose(0.0); bpy.context.view_layer.update(); ax,c0=ejes()
                pg=palma(ax,c0); mu=munecas_rectas(0); mub=max([float(x.split("doblada ")[1].split("°")[0]) for x in mu] or [0])
                tot,res=ajustar(ax,c0)
                c=tot+(pg/0.003)**2+(1e4 if pg<-0.006 else 0)+(max(0,mub-14)/2)**2
                resultados.append((c,wy,hb,dk,round(pg*100,2),mub,{f:res[f][1] for f in res},{f:res[f][2] for f in res}))
                log("MANO",round(c,1),"WY",wy,"HB",hb,"DIAG",dk,"palma cm",round(pg*100,2),"muñeca",mub)
    resultados.sort(key=lambda r:r[0])
    for r in resultados[:4]: log("MEJOR",r)
    raise SystemExit
if MODE=="dedosopt":
    # con el agarre en diagonal, cada dedo se cierra hasta tocar la barra sin atravesarla (se busca el cierre por dedo)
    pose(0.0); dg=bpy.context.evaluated_depsgraph_get()
    tubo=bpy.data.objects["barra_tubo"]; ax=(tubo.matrix_world.to_3x3()@Vector((0,0,1))).normalized(); c0=tubo.matrix_world.translation
    def pen(f,s="L"):
        bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
        gs={h.vertex_groups[n].index for n in h.vertex_groups.keys() if n.startswith(f"finger{f}-") and n.endswith("."+s)}
        m=-1
        for v in me.vertices:
            if any(g.group in gs and g.weight>.5 for g in v.groups):
                q=h.matrix_world@v.co; d=q-c0; r=(d-ax*d.dot(ax)).length; m=max(m,0.0145-r)
        he.to_mesh_clear(); return m*100
    base={f:GRIP[f] for f in GRIP}; res={}
    for f in (1,2,3,4,5):
        best=None
        for k in [x/20 for x in range(26,3,-1)]:
            GRIP[f]=tuple(a*k for a in base[f]); dedos("L")
            p_=pen(f)
            if p_<0.5: best=(k,round(p_,2)); break
        res[f]=best; GRIP[f]=tuple(a*(best[0] if best else 0.3) for a in base[f]); dedos("L")
        log("DEDOS",f,best,"->",tuple(round(a,1) for a in GRIP[f]))
    log("DEDOS GRIP",{f:tuple(round(a,1) for a in GRIP[f]) for f in GRIP}); raise SystemExit
if MODE=="revisar":
    revisar(pose,contactos=[("foot.R","banco","apoyado")],trayectoria=lambda t: (pose(t),BAR.location.copy())[1])
    revisar_piernas(pose,{"L":"piso_apoyo","R":None}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))
    render_plano(pose,(0,0.05,0.85),2.1,[i/(NP-1) for i in range(NP)],giro=math.radians(0),ocultar=("disco","manga","guia","poste","base","techo","carro")); raise SystemExit
# ---------- Cámaras ----------
CAMS={"mano_eje":((0.70,-0.03,1.31),(0.32,-0.03,1.31)),"mano_c":((0.42,-0.25,1.18),(0.32,-0.03,1.31)),"mano_d":((0.40,0.10,1.62),(0.32,-0.03,1.31)),"mano_a":((0.75,-0.45,1.42),(0.32,-0.03,1.30)),"mano_b":((0.62,0.45,1.62),(0.32,-0.03,1.30)),"brazos_frente":((0.3,-2.0,1.6),(0,0,1.25)),"brazos_lado":((2.4,-0.05,1.2),(0,-0.05,1.15)),"still":((2.8,-1.8,1.6),(0,0.05,0.70)),"lado":((3.4,0.0,0.85),(0,0.05,0.75)),
      "frente":((0.5,-3.4,1.0),(0,0,0.75)),"pies":((0.9,-1.1,0.35),(0.08,-0.3,0.15)),"atras":((1.2,1.6,0.8),(-0.1,0.5,0.4))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
for _o in bpy.data.objects:   # HIDE=disco,poste,... oculta piezas de la máquina en las cámaras de revisión
    if os.environ.get("HIDE") and any(_o.name.startswith(n) for n in os.environ["HIDE"].split(",")): _o.hide_render=True
luces((0,0,0.8))
render(EJ["blend"])
