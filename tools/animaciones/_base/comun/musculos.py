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
