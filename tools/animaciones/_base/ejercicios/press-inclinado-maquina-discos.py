# Ejercicio: Press inclinado en máquina de discos (press-inclinado-maquina-discos)
# Referencias: free-exercise-db "Leverage Incline Chest Press" (dominio público, fotos de inicio y fin) y guías de técnica.
# Máquina genérica de palanca (tipo Hammer Strength incline press), cargada con discos.
# Técnica: sentado con la espalda y la cabeza apoyadas en el respaldo, pies planos en el piso. Manijas a la altura del pecho
# alto, agarre prono; empuja hacia arriba y adelante (unos 40° sobre la horizontal) hasta casi estirar los brazos, sin trabar,
# con las manos un poco más juntas arriba, y baja con control. Antebrazos en la línea del empuje; codos a ~45–60° del tronco.
EJ=dict(id="press-inclinado-maquina-discos", principal="pecho", secundarios=["hombro_frontal","triceps"],
        blend="escena_press_inclinado_maquina_discos.blend",
        luces=[("key",(2.6,-1.2,3.2),2.0,150),("fill",(-2.6,-1.4,1.8),3,40),("rim",(-0.8,2.4,2.6),1.5,100)])
ITER_ALINEAR=30; ALINEAR_SUAVE=True   # la mano en línea con el antebrazo sin oscilar entre dos posturas
# === ESCENA ===
import numpy as np
pies_rigidos()
REC=math.radians(20)                         # el tronco reclinado hacia atrás (respaldo de la máquina)
root_local=rig.data.bones["root"].head_local.copy()
rig.rotation_euler=(-REC,0,0)
R=rig.rotation_euler.to_matrix()
ARRIBA=R@Vector((0,0,1)); FRENTE=R@Vector((0,-1,0)); X=Vector((1,0,0))
PELVIS=Vector((0,0.10,0.47))
rig.location=PELVIS-R@root_local
bpy.context.view_layer.update()
for m_ in h.modifiers:
    if m_.type=='SUBSURF': m_.show_viewport=False
def verts(grupos,peso=.4,filtro=None):
    """vértices (mundo) de los grupos, en la pose actual"""
    grupos=[grupos] if isinstance(grupos,str) else grupos
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); he=h.evaluated_get(dg); me=he.to_mesh()
    gi={h.vertex_groups[g_].index for g_ in grupos if g_ in h.vertex_groups}
    ps=[h.matrix_world@me.vertices[v.index].co for v in h.data.vertices if v.index<len(me.vertices) and any(g.group in gi and g.weight>peso for g in v.groups)]
    he.to_mesh_clear()
    return [p for p in ps if filtro(p)] if filtro else ps
# ---------- Piernas: rodillas a ~95°, pies planos en el piso, un poco por delante de las rodillas ----------
ANKZ=rig.data.bones["foot.L"].head_local.z+0.003
def colocar_piernas():
    # pies planos y quietos en el piso (pie rígido, C-22), rodillas a ~90°
    bpy.context.view_layer.update()
    HIP=rig.matrix_world@pb["upperleg01.L"].head
    for s_,sg in (("L",1),("R",-1)):
        A_=Vector((sg*0.17,HIP.y-0.50,ANKZ)); Rf=rot_pie(s_,10)
        poner_pie_rigido(s_,A_,Rf,rodilla=A_+Vector((sg*float(os.environ.get('RODX','0.06')),-0.6,0.9)))
colocar_piernas()
bpy.context.view_layer.update()
# ---------- Asiento y respaldo calculados desde el cuerpo (tangentes a glúteos/muslos y a la espalda) ----------
# pecho arriba: un poco de extensión en la espalda alta (la cabeza queda más cerca del respaldo)
PECHO=float(os.environ.get("PECHO","-4"))
for bn in ("spine01","spine02"): pb[bn].rotation_mode='XYZ'; pb[bn].rotation_euler=(math.radians(PECHO),0,0)
bpy.context.view_layer.update()
RODILLA=rig.matrix_world@pb["lowerleg01.L"].head
Y_FRENTE=RODILLA.y+0.14                                   # el asiento termina 14 cm antes de la rodilla (detrás del hueco de la rodilla)
HIPY=(rig.matrix_world@pb["upperleg01.L"].head).y
nalgas=verts(["pelvis.L","pelvis.R","upperleg01.L","upperleg01.R","upperleg02.L","upperleg02.R"],.3,filtro=lambda p: abs(p.x)<0.20)
gl=[p for p in nalgas if p.y>HIPY-0.03]                    # glúteos (atrás de la cadera)
mu=[p for p in nalgas if Y_FRENTE<p.y<HIPY-0.15]           # parte de abajo del muslo, sobre el asiento
mejor=None
for t10 in range(-80,121,5):                              # inclinación del asiento que toca a la vez glúteos y muslos
    t_=math.radians(t10/10); n_=Vector((0,math.sin(t_),math.cos(t_)))
    d=min(p.dot(n_) for p in gl)-min(p.dot(n_) for p in mu)
    if mejor is None or abs(d)<abs(mejor[1]): mejor=(t_,d)
TILT=mejor[0]
NS=Vector((0,math.sin(TILT),math.cos(TILT)))             # normal del asiento (hacia arriba)
hs=min(p.dot(NS) for p in gl+mu)                          # plano del asiento: p·NS = hs
def plano_respaldo():
    """ángulo del respaldo (desde la vertical) que toca a la vez la espalda alta y los glúteos"""
    alta=verts(["spine01","spine02","spine03"],filtro=lambda p: abs(p.x)<0.12)
    baja=verts(["pelvis.L","pelvis.R","spine04","spine05"],filtro=lambda p: abs(p.x)<0.14)
    mejor=None
    for a10 in range(0,401,5):
        a=math.radians(a10/10); n=Vector((0,math.cos(a),-math.sin(a)))
        d=max(p.dot(n) for p in alta)-max(p.dot(n) for p in baja)
        if mejor is None or abs(d)<abs(mejor[1]): mejor=(a,d)
    a=mejor[0]; n=Vector((0,math.cos(a),-math.sin(a)))
    return a,n,max(p.dot(n) for p in alta+baja)
ANG,NB,hb=plano_respaldo()                                # plano del respaldo: p·NB = hb (NB hacia atrás)
UB=Vector((0,math.sin(ANG),math.cos(ANG)))                 # a lo largo del respaldo, hacia arriba
log("Respaldo a",round(math.degrees(ANG),1),"° de la vertical · asiento a",round(math.degrees(TILT),1),"° (+ = sube hacia adelante)")
# ---------- Cabeza apoyada en el respaldo: el cuello se ajusta lo mínimo para que la nuca lo toque ----------
NECK=["neck01","neck02","neck03","head"]
for bn in NECK: pb[bn].rotation_mode='XYZ'
def nuca():
    return max(p.dot(NB) for p in verts("head",.6))-hb
cand=[]
for a in range(-16,17,2):                                 # como mucho ±16° de cuello en total
    for bn in NECK: pb[bn].rotation_euler=(math.radians(a/4),0,0)
    cand.append((a,nuca()))
ok=[c for c in cand if -0.010<=c[1]<=0.004]
a=min(ok,key=lambda c:abs(c[0]))[0] if ok else max([c for c in cand if c[1]<=0.004] or [(0,0)],key=lambda c:c[1])[0]
for bn in NECK: pb[bn].rotation_euler=(math.radians(a/4),0,0)
log("Cabeza: giro del cuello",a,"° · nuca a",round(-nuca()*100,1),"cm del respaldo")
bpy.context.view_layer.update()
SHW={s:hombro(s) for s in "LR"}
S=SHW["L"]
# ---------- Recorrido de las manijas (lado L; el R es espejo) ----------
ALC=L1+L2+HB-0.035                                        # brazos casi estirados arriba, sin trabar
DPUSH=Vector((0,-math.cos(math.radians(40)),math.sin(math.radians(40))))   # empuje hacia arriba y adelante, ~40° sobre la horizontal
G0=S+X*0.17-ARRIBA*0.06+FRENTE*0.22                       # abajo: manos a la altura del pecho alto, un poco por fuera de los hombros
G1=S+X*0.11+DPUSH*math.sqrt(max(0,ALC**2-0.11**2))        # arriba: brazos casi estirados en la dirección del empuje, manos más juntas
RMAN=float(os.environ.get('RMAN','0.016')); I0=(-X+FRENTE*float(os.environ.get('ANGM','0.0'))).normalized()                          # el índice apunta hacia adentro a lo largo de la manija (recta, horizontal)
M=(G0+G1)/2; CH=G1-G0
UPW=Vector((0,0,1))
nv=(UPW-CH.normalized()*UPW.dot(CH.normalized())).normalized()
RAD_K=1.0
PIV=M+nv*RAD_K                                            # eje de la palanca: arriba y atrás, a igual distancia de G0 y G1 (arco suave)
AX=(G0-PIV).cross(G1-PIV).normalized()
TH=(G0-PIV).angle(G1-PIV)
def mirror(v): return Vector((-v.x,v.y,v.z))
def manija(t,s="L"):
    Rl=Matrix.Rotation(TH*t,3,AX)
    g=PIV+Rl@(G0-PIV)
    return (g if s=="L" else mirror(g)), Rl
# ---------- Máquina ----------
# asiento: su cara de arriba en el plano p·NS = hs, centrado bajo los glúteos y el muslo
Y_ATRAS=PELVIS.y+0.16
c_seat=Vector((0,(Y_FRENTE+Y_ATRAS)/2,0)); c_seat.z=(hs-c_seat.y*NS.y)/NS.z
box("asiento",(0.38,(Y_ATRAS-Y_FRENTE)/math.cos(TILT),0.07),c_seat-NS*0.035,MPAD,rot=(-TILT,0,0))
# respaldo: su cara delantera en el plano p·NB = hb, del asiento hasta detrás de la cabeza
p_low=c_seat+Vector((0,0.20,0.02)); p_low=p_low+NB*(hb-p_low.dot(NB))
LB=0.92
c_back=p_low+UB*(LB/2)+NB*0.04
box("respaldo",(0.34,0.08,LB),c_back,MPAD,rot=(-ANG,0,0))
box("base_central",(0.08,1.30,0.05),(0,c_seat.y-0.25,0.025))
tubo("poste_asiento",(0,c_seat.y,0.05),(0,c_seat.y,c_seat.z-0.07),0.035)
tubo("soporte_respaldo",c_back+NB*0.05-UB*0.15,Vector((0,c_back.y+0.25,0.05)),0.03)
LEV={}
for s,sg in (("L",1),("R",-1)):
    f=(lambda v: v) if s=="L" else mirror
    P=f(PIV); ax=f(AX) if s=="L" else -mirror(AX)
    e=emp("palanca"+s,P.copy()); e.rotation_mode='QUATERNION'; LEV[s]=(e,ax)
    g0=f(G0); i0=f(I0)
    C=g0-i0*0.10                                          # extremo de afuera de la manija (detrás del meñique)
    tubo("manija"+s,(g0-i0*0.085)-P,(g0+i0*0.075)-P,RMAN,m=MGRIP,parent=e)
    tubo("union"+s,C-P,(C+ARRIBA*0.06+FRENTE*0.04)-P,0.022,parent=e)
    tubo("brazo"+s,(C+ARRIBA*0.06+FRENTE*0.04)-P,Vector((0,0,0)),0.03,parent=e)
    H=C+(P-C).normalized()*0.16                            # cuerno de los discos adelante de la mano, en la palanca
    tubo("cuerno"+s,H-P,(H+X*sg*0.30)-P,0.025,parent=e)
    discos("disco"+s,(H+X*sg*0.12)-P,(sg,0,0),parent=e,n=2)
    # estructura: poste delantero hasta el eje y el eje hacia afuera
    post=Vector((sg*(abs(P.x)+0.12),P.y,0))
    tubo("eje"+s,P,Vector((post.x,P.y,P.z)),0.028)
    tubo("poste"+s,Vector((post.x,P.y,0.05)),Vector((post.x,P.y,P.z+0.10)),0.045)
    tubo("riel"+s,Vector((post.x,P.y,0.04)),Vector((post.x,c_seat.y+0.35,0.04)),0.035)
tubo("travesano_alto",Vector((-(abs(PIV.x)+0.12),PIV.y,PIV.z+0.10)),Vector((abs(PIV.x)+0.12,PIV.y,PIV.z+0.10)),0.035)
tubo("travesano_bajo",Vector((-(abs(PIV.x)+0.12),c_seat.y+0.35,0.04)),Vector((abs(PIV.x)+0.12,c_seat.y+0.35,0.04)),0.035)
piso(); [setattr(o,'name','piso_apoyo') for o in sc.objects if getattr(o,'is_shadow_catcher',False)]
def elegir_codo(s,G,I,fr):
    """De todos los codos posibles (círculo alrededor del eje hombro-muñeca) elige el que deja el antebrazo
    más parecido a la línea del tronco y perpendicular a la manija (muñeca recta), con el codo por delante del tronco."""
    S_=SHW[s]; W_=G-ARRIBA*HB-fr*WY
    u=(W_-S_).normalized(); e1=(FRENTE-u*FRENTE.dot(u)).normalized(); e2=u.cross(e1)
    mejor=None
    for k in range(72):
        a=2*math.pi*k/72; Dk=e1*math.cos(a)+e2*math.sin(a); E=_codo(s,W_,Dk)
        fa=(W_-E).normalized(); lat=(E-S_).dot(X)*(1 if s=="L" else -1)
        c=fa.angle(DPUSH)+1.5*abs(fa.dot(I))+(3 if (E.dot(NB)>hb-0.03 and abs(E.x)<0.24) else 0)+(3 if lat<0.08 else 0)+0.6*abs(lat-0.16)
        if mejor is None or c<mejor[0]: mejor=(c,Dk)
    return mejor[1]
# El codo se calcula en 13 momentos (búsqueda fina) y entre ellos se interpola suave:
# así no salta de un cuadro a otro (con 72 posiciones fijas saltaba ~2 cm a 60 fps).
def _mejor_codo(s,G,I,fr):
    S_=SHW[s]; W_=G-ARRIBA*HB-fr*WY
    u=(W_-S_).normalized(); e1=(FRENTE-u*FRENTE.dot(u)).normalized(); e2=u.cross(e1)
    def costo(a):
        Dk=e1*math.cos(a)+e2*math.sin(a); E=_codo(s,W_,Dk)
        fa=(W_-E).normalized(); lat=(E-S_).dot(X)*(1 if s=="L" else -1)
        return fa.angle(DPUSH)+1.5*abs(fa.dot(I))+(3 if (E.dot(NB)>hb-0.03 and abs(E.x)<0.24) else 0)+(3 if lat<0.08 else 0)+0.6*abs(lat-0.16)
    a0=min((2*math.pi*k/720 for k in range(720)),key=costo)
    lo,hi=a0-0.02,a0+0.02                                  # refinamiento (sección áurea)
    for _ in range(40):
        m1=lo+(hi-lo)*0.382; m2=lo+(hi-lo)*0.618
        if costo(m1)<costo(m2): hi=m2
        else: lo=m1
    a=(lo+hi)/2; return e1*math.cos(a)+e2*math.sin(a)
def _datos_mano(t,s,sg):
    e,ax=LEV[s]; G,Rl=manija(t,s); Rm=Matrix.Rotation(TH*t,3,ax)
    i0=I0 if s=="L" else mirror(I0); return e,G,Rm,Rm@i0,Rm@FRENTE
TK=[k/12 for k in range(13)]
DK={s:[_mejor_codo(s,*_datos_mano(tk,s,sg)[1:2],*_datos_mano(tk,s,sg)[3:5]) for tk in TK] for s,sg in (("L",1),("R",-1))}
for s_ in "LR":                                          # suavizado de los nudos: sin quiebres bruscos
    for _ in range(3):
        k_=DK[s_]; DK[s_]=[k_[0]]+[((k_[i-1]+2*k_[i]+k_[i+1])/4).normalized() for i in range(1,12)]+[k_[12]]
def codo_suave(s,t):
    x=min(max(t,0),1)*12; i=min(int(x),11); f=x-i
    p0=DK[s][max(i-1,0)]; p1=DK[s][i]; p2=DK[s][i+1]; p3=DK[s][min(i+2,12)]
    v=0.5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f*f*f)   # Catmull-Rom
    return v.normalized()
def pose(t):
    for s,sg in (("L",1),("R",-1)):
        e,ax=LEV[s]
        G,Rl=manija(t,s)
        Rm=Matrix.Rotation(TH*t,3,ax)
        e.rotation_quaternion=Rm.to_quaternion()
        i0=I0 if s=="L" else mirror(I0)
        I=Rm@i0
        fr=Rm@FRENTE
        D=codo_suave(s,t)
        poner_mano(s,G,fr,I,D,alinear=True)
def keys(fr):
    key_brazos(fr); key_pies(fr)
    for s in "LR": LEV[s][0].keyframe_insert("rotation_quaternion",frame=fr)
if MODE=="anim":
    FPS=60; N=int(3.6*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=N-1
    for fr in range(N): pose(fase(fr/N)); keys(fr)
else:
    pose(float(argv[1]) if len(argv)>1 else 0.0)
if MODE=="temblor":
    log("NUDOS",[round(math.degrees(DK["L"][k].angle(DK["L"][k+1])),1) for k in range(12)])
    for fr in (160,162,163,164,165,166,168):
        t=fase(fr/216); pose(t); bpy.context.view_layer.update(); e=rig.matrix_world@pb["lowerarm01.L"].head
        log("CUADRO",fr,round(t,4),tuple(round(v*1000) for v in e),tuple(round(v,3) for v in codo_suave("L",t)))
    N=216; prev={}
    for fr in range(N):
        t=fase(fr/N); pose(t); bpy.context.view_layer.update()
        for s_ in "LR":
            e=rig.matrix_world@(pb[f"lowerarm01.{s_}"].head+pb[f"wrist.{s_}"].tail*2) if os.environ.get("MUN") else rig.matrix_world@pb[f"lowerarm01.{s_}"].head
            if s_=="R": e=Vector((-e.x,e.y,e.z))
            if s_ in prev and fr%1==0:
                pass
            prev.setdefault(s_,[]).append(e.copy())
    for s_ in "LR":
        P=prev[s_]; d2=[(P[i+1]-2*P[i]+P[i-1]).length*1000 for i in range(1,len(P)-1)]
        big=[(i,round(v,1)) for i,v in enumerate(d2,1) if v>3]
        log("TEMBLOR",s_,"max salto 2a dif mm",round(max(d2),1),"cuadros con >3 mm:",len(big),big[:12])
    raise SystemExit
if MODE=="probe":
    log("PROBE hombro",tuple(round(v,3) for v in S),"pivote",tuple(round(v,3) for v in PIV),"radio",round((G0-PIV).length,3),"giro°",round(math.degrees(TH),1),"eje",tuple(round(v,3) for v in AX))
    pies=verts(["foot.L","toe1-1.L","toe2-1.L"],.5); log("PROBE pie z min",round(min(p.z for p in pies),3))
    for g_ in ("pelvis.L","upperleg01.L","upperleg02.L","lowerleg01.L"):
        vv=verts(g_,.5); lo=min(vv,key=lambda p:p.dot(NS)); log("PROBE",g_,"punto más bajo",tuple(round(v,3) for v in lo),"p·NS",round(lo.dot(NS),3))
    todo=verts(["pelvis.L","upperleg01.L","upperleg02.L","lowerleg01.L"],.3,filtro=lambda p: 0<p.x<0.2)
    for yb in range(15,-45,-5):
        zz=[p.z for p in todo if yb/100-0.05<p.y<=yb/100]
        if zz: log("PROBE perfil y",yb/100,"z min",round(min(zz),3))
    log("PROBE rodilla",tuple(round(v,3) for v in rig.matrix_world@pb["lowerleg01.L"].head),"cadera",tuple(round(v,3) for v in rig.matrix_world@pb["upperleg01.L"].head),"hs",round(hs,3))
    for t in (0,0.5,1):
        pose(t); bpy.context.view_layer.update()
        e=rig.matrix_world@pb["lowerarm01.L"].head; w=rig.matrix_world@pb["wrist.L"].head
        hy=(rig.matrix_world@pb["wrist.L"].matrix).col[1].xyz; fa=(w-e).normalized()
        G_,_=manija(t)
        sh=S
        log("PROBE",t,"manija",tuple(round(v,3) for v in G_),"codo",tuple(round(v,3) for v in e),"muneca",tuple(round(v,3) for v in w),
            "antebrazo vs empuje°",round(math.degrees(fa.angle(DPUSH)),1),"de frente°",round(math.degrees(math.atan2(fa.x,fa.dot(ARRIBA))),1),"de lado°",round(math.degrees(math.atan2(-fa.dot(FRENTE),fa.dot(ARRIBA))),1),"mano-antebrazo°",round(math.degrees(hy.angle(fa)),1),torsiones())
    P_=[manija(t/20)[0] for t in range(21)]; a_,b_=P_[0],P_[-1]; u_=(b_-a_).normalized()
    log("PROBE arco: flecha",round(max(((p-a_)-u_*(p-a_).dot(u_)).length for p in P_)*100,1),"cm en",round((b_-a_).length*100),"cm")
    raise SystemExit
if MODE=="revisar":
    P_=[manija(t/20)[0] for t in range(21)]; a_,b_=P_[0],P_[-1]; u_=(b_-a_).normalized()
    log("Arco de la palanca (es una máquina de palanca, no se exige recto): flecha",round(max(((p-a_)-u_*(p-a_).dot(u_)).length for p in P_)*100,1),"cm")
    revisar(pose,contactos=[("spine02","respaldo","apoyado"),("head","respaldo","apoyado"),("upperleg01.L","asiento","apoyado"),("upperleg01.R","asiento","apoyado")])
    revisar_piernas(pose,{"L":"piso_apoyo","R":"piso_apoyo"}); raise SystemExit
if MODE=="plano":
    NP=int(os.environ.get("NP","30"))   # posturas de la 2D
    render_plano(pose,(0,0.05,1.0),2.2,[i/(NP-1) for i in range(NP)],giro=math.radians(15),ocultar=("discoL","cuernoL","brazoL","unionL","ejeL","posteL","rielL","discoR","cuernoR")); raise SystemExit
# ---------- Cámaras ----------
HAND=manija(float(argv[1]) if len(argv)>1 and MODE!="anim" else 0.0)[0]
CAMS={"still":((2.6,-2.6,2.0),(0,-0.15,0.95)),"pies":((0.9,-1.4,0.45),(0.15,-0.55,0.15)),"lado":((2.7,0.0,1.15),(0,0.02,1.02)),"lado2":((-2.7,0.0,1.15),(0,0.02,1.02)),
      "frente":((0.5,-3.4,1.3),(0,0.0,1.1)),"atras":((0.9,3.0,2.4),(0,0.0,1.1)),
      "cerca":(HAND+Vector((0.20,-0.42,0.10)),HAND),"cerca2":(HAND+Vector((0.05,0.15,0.40)),HAND),"cerca3":(HAND+Vector((-0.30,-0.25,-0.05)),HAND),"arriba":((1.2,-1.0,3.3),(0,0.1,1.1))}
loc,tgt=CAMS.get(MODE,CAMS["still"]); camara(loc,tgt)
luces((0,0.0,1.0))
render(EJ["blend"])
