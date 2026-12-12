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
