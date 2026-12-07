"""Convierte los cuadros planos (modo "plano" del guion de Blender) en la animación 2D (SVG con CSS).
Uso: python3 vectorizar.py <carpeta_plano> <salida.svg> "<título>" "<descripción>"
Clases de color (ver render_plano): B = equipo; G = parte del cuerpo (0,25 lejos, 0,5 tronco, 0,75 pierna cercana, 1 brazo cercano);
R = músculo (0,5 secundario, 1 principal). Colores con var(--body), var(--muted) y var(--accent), como el press de banca."""
import sys, os, glob, re
import numpy as np
from PIL import Image
import potrace

def srgb(x):  # lineal → 0..255 (sRGB)
    return 255*(12.92*x if x<=0.0031308 else 1.055*x**(1/2.4)-0.055)
G_NIV=np.array([srgb(v) for v in (0.25,0.5,0.75,1.0)])
R_NIV=np.array([0,srgb(0.5),255])

def clases(png):
    a=np.array(Image.open(png).convert("RGBA")).astype(float)
    alpha=a[...,3]>127
    eq=alpha&(a[...,2]>127)
    cuerpo=alpha&~eq
    gi=np.abs(a[...,1][...,None]-G_NIV[None,None,:]).argmin(-1)
    ri=np.abs(a[...,0][...,None]-R_NIV[None,None,:]).argmin(-1)
    return eq,cuerpo,gi,ri

from PIL import ImageFilter
def suave(mask, r=5):
    """suaviza los bordes de una máscara (filtro de mediana) para que las curvas salgan limpias"""
    im=Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(r))
    return np.array(im)>127
def trazar(mask, k, ox, oy, r=5, turd=20):
    if r>1: mask=suave(mask,r)
    if mask.sum()<12: return ""
    bm=potrace.Bitmap(~mask)   # potracer rellena lo "oscuro" (False)
    pl=bm.trace(turdsize=turd, alphamax=1.1, opticurve=True, opttolerance=0.6)
    f=lambda p: f"{(p.x-ox)*k:.1f},{(p.y-oy)*k:.1f}"
    d=[]
    for c in pl:
        d.append("M"+f(c.start_point))
        for s in c.segments:
            if s.is_corner: d.append("L"+f(s.c)+" "+f(s.end_point))
            else: d.append("C"+f(s.c1)+" "+f(s.c2)+" "+f(s.end_point))
        d.append("Z")
    return "".join(d)

CSS="""
.g2 .sk{fill:var(--body,#C9CFD7)}
.g2 .ol{stroke:var(--muted,#5A636E);stroke-opacity:.6;stroke-width:1.1;stroke-linejoin:round}
.g2 .mp{fill:var(--accent,#C8242F);stroke:var(--accent,#C8242F);stroke-width:.7;stroke-linejoin:round}
.g2 .ms{fill:var(--accent,#C8242F);fill-opacity:.38;stroke:var(--accent,#C8242F);stroke-opacity:.75;stroke-width:.6;stroke-linejoin:round}
.g2 .ln{fill:var(--muted,#5A636E);fill-opacity:.7}
.g2 .sep{fill:var(--muted,#5A636E);fill-opacity:.4} .g2 .sh{fill:#000;fill-opacity:.10} .g2 .hl{fill:#fff;fill-opacity:.22}
.g2 .eq{fill:var(--muted,#5A636E);fill-opacity:.85} .g2 .pi{fill:var(--muted,#5A636E);fill-opacity:.16}
.g2 .far{filter:brightness(.82)}
"""
def fase(f):
    if f<=.10: return 0
    if f<=.55: x=(f-.10)/.45; return x*x*(3-2*x)
    if f<=.62: return 1
    if f<=.85: x=(f-.62)/.23; return 1-x*x*(3-2*x)
    return 0

def armar(carpeta, salida, titulo, desc, ancho=326, estilo="plano"):
    pngs=sorted(glob.glob(os.path.join(carpeta,"p_*.png")))
    datos=[clases(p) for p in pngs]
    # recorte común a todos los cuadros
    tot=np.zeros_like(datos[0][0])
    for eq,cu,gi,ri in datos: tot|=eq|cu
    ys,xs=np.where(tot); m=12
    x0,x1,y0,y1=max(0,xs.min()-m),xs.max()+m,max(0,ys.min()-m),ys.max()+m
    k=ancho/(x1-x0); W=ancho; H=(y1-y0)*k
    grupos=[]
    for i,(eq,cu,gi,ri) in enumerate(datos):
        sub=lambda a: a[y0:y1,x0:x1]
        eq_,cu_,gi_,ri_=sub(eq),sub(cu),sub(gi),sub(ri)
        T=lambda mask: trazar(mask,k,0,0)
        capas=[]
        if (p:=T(eq_)): capas.append(f'<path class="eq" d="{p}"/>')
        for nivel,lejos in ((0,True),(1,False),(2,False),(3,False)):
            base=cu_&(gi_==nivel)
            if base.sum()<12: continue
            g=[]
            if (p:=T(base)): g.append(f'<path class="sk ol" d="{p}"/>')
            if (p:=T(base&(ri_==1))): g.append(f'<path class="ms" d="{p}"/>')
            if (p:=T(base&(ri_==2))): g.append(f'<path class="mp" d="{p}"/>')
            capas.append(f'<g{" class=\"far\"" if lejos else ""}>'+"".join(g)+"</g>")
        if estilo=="ilustrado":
            sp=pngs[i].replace(os.sep+"p_",os.sep+"s_")
            if os.path.exists(sp):
                lum=sub(np.array(Image.open(sp).convert("L")).astype(float)); vis=sub(cu)
                if vis.sum()>100:
                    lo,hi=np.percentile(lum[vis],34),np.percentile(lum[vis],90)
                    if (p:=trazar(vis&(lum<lo),k,0,0,r=7,turd=60)): capas.append(f'<path class="sh" d="{p}"/>')
                    if (p:=trazar(vis&(lum>hi),k,0,0,r=7,turd=60)): capas.append(f'<path class="hl" d="{p}"/>')
            dp=pngs[i].replace(os.sep+"p_",os.sep+"d_")
            if os.path.exists(dp):
                da=np.array(Image.open(dp).convert("RGBA"))[...,3]>90
                if (p:=trazar(sub(da)&sub(cu),k,0,0,r=1,turd=10)): capas.append(f'<path class="sep" d="{p}"/>')
        lp=pngs[i].replace(os.sep+"p_",os.sep+"l_")
        if os.path.exists(lp):
            la=np.array(Image.open(lp).convert("RGBA"))[...,3]>90
            if (p:=trazar(sub(la),k,0,0,r=1,turd=8)): capas.append(f'<path class="ln" d="{p}"/>')
        grupos.append(capas)
    n=len(grupos)
    # línea de tiempo: en cada instante se ve el cuadro más cercano a la fase
    N=216; idx=[round(fase(j/N)*(n-1)) for j in range(N)]   # 60 pasos por segundo en 3,6 s
    kf=[]
    for i in range(n):
        pasos=[]; prev=None
        for j in range(N):
            on=idx[j]==i
            if on!=prev: pasos.append(f"{j/N*100:.2f}%{{visibility:{'visible' if on else 'hidden'}}}"); prev=on
        kf.append(f"@keyframes c{i}{{{''.join(pasos)}100%{{visibility:{'visible' if idx[-1]==i else 'hidden'}}}}}")
    anim="\n".join(kf)+"\n"+" ".join(f".g2.anim .c{i}{{animation:c{i} 3.6s step-end infinite}}" for i in range(n))
    anim+="\n.g2 .cu{visibility:hidden} .g2 .c0{visibility:visible}\n@media (prefers-reduced-motion:reduce){.g2.anim .cu{animation:none}}"
    cuerpo="\n".join(f'<g class="cu c{i}">'+"".join(c)+"</g>" for i,c in enumerate(grupos))
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" class="g2 anim" role="img" aria-labelledby="t d">
<title id="t">{titulo}</title>
<desc id="d">{desc}</desc>
<style>{CSS.strip()}
{anim}</style>
{cuerpo}
</svg>'''
    open(salida,"w",encoding="utf-8").write(svg)
    # poses quietas (inicio = primer cuadro, fin = último): solo ese dibujo, sin animación
    for nombre,i in (("inicio",0),("fin",n-1)):
        quieto=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" class="g2" role="img" aria-labelledby="t d">
<title id="t">{titulo}</title>
<desc id="d">{desc}</desc>
<style>{CSS.strip()}</style>
<g class="cu">{"".join(grupos[i])}</g>
</svg>'''
        open(salida.replace(".svg",f"-{nombre}.svg"),"w",encoding="utf-8").write(quieto)
    return os.path.getsize(salida)

if __name__=="__main__":
    print(armar(sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4],estilo=sys.argv[5] if len(sys.argv)>5 else "plano"))
