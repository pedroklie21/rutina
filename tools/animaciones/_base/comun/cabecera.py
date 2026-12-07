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
