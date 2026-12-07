# C-14 · Press de banca v2 (anatómico). Vista lateral, cabeza a la izquierda, y hacia abajo.
import math, re
S=(126.0,153.0); L1,L2=58.0,52.0; ZH=30.0
H_TOP=(132.0,46.0); H_BOT=(146.0,132.0)
POLE=(0.2,0.8,0.6)    # codos debajo de la barra: abajo y afuera, sin irse hacia los pies
def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def add(a,b): return tuple(x+y for x,y in zip(a,b))
def mul(a,k): return tuple(x*k for x in a)
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def norm(a): return math.sqrt(dot(a,a))
def unit(a): n=norm(a); return mul(a,1/n)
def ik(h2):
    S3=(S[0],S[1],0.0); H3=(h2[0],h2[1],ZH)
    d3=sub(H3,S3); d=min(norm(d3),L1+L2-0.01); u=unit(d3)
    p=sub(POLE,mul(u,dot(POLE,u))); v=unit(p)
    a=math.acos(max(-1,min(1,(L1*L1+d*d-L2*L2)/(2*L1*d))))
    E3=add(S3,mul(add(mul(u,math.cos(a)),mul(v,math.sin(a))),L1)); return (E3[0],E3[1])
def ease(t): return t*t*(3-2*t)
def lerp(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
def pos(f):
    if f<=.10: return 0
    if f<=.55: return ease((f-.10)/.45)
    if f<=.62: return 1
    if f<=.85: return 1-ease((f-.62)/.23)
    return 0
FR=sorted(set([0,.10,.55,.62,.85,1]+[round(.10+i*.45/18,4) for i in range(19)]+[round(.62+i*.23/12,4) for i in range(13)]))
def ang(a,b): return math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))
def frame(t):
    # barra con una curva leve (J): baja un poco más vertical al principio
    H=lerp(H_TOP,H_BOT,t)   # barra en línea recta
    E=ik(H)
    return dict(H=H,E=E,r1=ang(S,E)+90,k1=norm(sub(E,S))/L1,r2=ang(E,H)+90,k2=norm(sub(H,E))/L2)
OFF=(5,-3)  # brazo de atrás, corrido para dar profundidad
T={
 "U": lambda F,o=(0,0): f"translate({S[0]+o[0]}px,{S[1]+o[1]}px) rotate({F['r1']:.2f}deg) scale(1,{F['k1']:.3f})",
 "F": lambda F,o=(0,0): f"translate({F['E'][0]+o[0]:.2f}px,{F['E'][1]+o[1]:.2f}px) rotate({F['r2']:.2f}deg) scale(1,{F['k2']:.3f})",
 "M": lambda F,o=(0,0): f"translate({F['H'][0]+o[0]:.2f}px,{F['H'][1]+o[1]:.2f}px) rotate({F['r2']:.2f}deg)",
 "B": lambda F,o=(0,0): f"translate({F['H'][0]:.2f}px,{F['H'][1]:.2f}px)",
}
GROUPS=[("U",(0,0)),("F",(0,0)),("M",(0,0)),("B",(0,0)),("Uf",OFF),("Ff",OFF),("Mf",OFF)]
def tf(g,F):
    k=g[0]; o=OFF if g.endswith("f") else (0,0); return T[k](F,o)
def keyframes():
    out=[]
    for g,_ in GROUPS:
        out.append(f"@keyframes g2{g}{{"+"".join(f"{f*100:.2f}%{{transform:{tf(g,frame(pos(f)))}}}" for f in FR)+"}")
    return "\n".join(out)
DUR="3.6s"
CSS_BASE="""
.g2 .sk{fill:var(--body,#C9CFD7)} .g2 .sk2{fill:var(--body,#C9CFD7);filter:brightness(.86)}
.g2 .mu{fill:#000;fill-opacity:.06} .g2 .sh{fill:#000;fill-opacity:.10} .g2 .hl{fill:#fff;fill-opacity:.22}
.g2 .ol{stroke:var(--muted,#5A636E);stroke-opacity:.6;stroke-width:1.1;stroke-linejoin:round;stroke-linecap:round}
.g2 .olp{fill:none;stroke:var(--muted,#5A636E);stroke-opacity:.6;stroke-width:1.1;stroke-linecap:round}
.g2 .sep{fill:none;stroke:var(--muted,#5A636E);stroke-opacity:.45;stroke-width:.9;stroke-linecap:round}
.g2 .fib{fill:none;stroke:#000;stroke-opacity:.16;stroke-width:.7;stroke-linecap:round}
.g2 .mp{fill:var(--accent,#C8242F)} .g2 .ms{fill:var(--accent,#C8242F);fill-opacity:.42}
.g2 .eq{fill:var(--muted,#5A636E)} .g2 .eq2{fill:var(--muted,#5A636E);fill-opacity:.72} .g2 .eq3{fill:var(--muted,#5A636E);fill-opacity:.4}
.g2 .pad{fill:var(--muted,#5A636E);fill-opacity:.9} .g2 .pi{fill:var(--muted,#5A636E);fill-opacity:.16}
.g2 .hair{fill:var(--muted,#5A636E);fill-opacity:.55} .g2 .far{filter:brightness(.82)}
"""
def anim_css():
    sel=",".join(f".g2.anim .a{g}" for g,_ in GROUPS)
    rules=" ".join(f".g2.anim .a{g}{{animation-name:g2{g}}}" for g,_ in GROUPS)
    return keyframes()+f"\n{sel}{{animation-duration:{DUR};animation-iteration-count:infinite;animation-timing-function:linear}}\n{rules}\n@media (prefers-reduced-motion:reduce){{{sel}{{animation:none}}}}"

# ---------- Formas (coordenadas locales) ----------
def upper(far=False):
    m = "" if far else ""
    return f'''<path class="sk" d="M-12.5,5 C-14,-12 -11,-33 -8.5,-49 C-7.5,-56 -4.5,-60 0,-60 C5,-60 8,-56 8.5,-49 C10.5,-33 14,-13 12.5,5 C6,10 -6,10 -12.5,5 Z"/>
<path class="olp" d="M-12.8,-15 C-12.4,-24 -10.6,-36 -8.5,-49 C-7.5,-56 -4.5,-60 0,-60 C5,-60 8,-56 8.5,-49 C10.5,-36 12.6,-24 13,-15"/>
<path class="ms" d="M-12.5,5 C-14.5,-9 -11,-21 -4,-29 C2,-22 10,-11 12.5,5 C5,10 -5,10 -12.5,5 Z"/>
<path class="hl" d="M-10,0 C-11,-8 -8,-17 -3,-23 C-4,-14 -5,-6 -5,1 Z"/>

<path class="mu" d="M-9,-27 C-12,-37 -10,-48 -6.5,-55 C-3.5,-48 -2.5,-37 -3.5,-28 Z"/>
<path class="sep" d="M-3.5,-28 C-2.5,-37 -3.5,-48 -6.5,-55"/>
<path class="ms" d="M1.5,-14 C10,-21 12.5,-39 8.5,-55 C4.5,-50 1,-38 0,-24 Z"/>
<path class="fib" d="M5,-22 C8,-30 9,-40 7,-50"/>'''
def fore():
    return '''<path class="sk ol" d="M-8.5,5 C-10.5,-9 -8.5,-30 -5,-47 L5,-47 C7.5,-30 10.5,-10 8.5,5 C4,8 -4,8 -8.5,5 Z"/>
<path class="mu" d="M-8.5,3 C-9.5,-9 -7.5,-21 -4.5,-30 C-2.5,-19 -1.5,-8 -2.5,3 Z"/>
<path class="sep" d="M-2.5,3 C-1.5,-8 -2.5,-19 -4.5,-30"/>
<path class="sh" d="M3,4 C6,-8 6,-24 4,-40 L5,-46 C7.5,-30 10,-10 8.5,5 Z"/>'''
def hand():
    # puño agarrando la barra (la barra se ve de punta); el pulgar queda detrás de la barra, no se ve
    return '''<path class="sk ol" d="M-8,-3 C-9,-9 -5,-12 0,-12 C6,-12 9,-8 9,-2 C9,5 6,9 1,9 C-4,9 -8,5 -8,-3 Z"/>
<path class="sep" d="M-6,-6 C-2,-8 3,-8 7,-5 M-7,0 C-3,-2 3,-2 8,1 M-6,5 C-2,3 3,3 7,6"/>'''
def barend():
    return '<circle r="5.2" class="eq"/><circle r="2.2" class="eq3"/>'

def svg(modo):
    anim = modo=="anim"; F=frame({"anim":0,"ini":0,"fin":1}[modo])
    st=lambda g: f' style="transform:{tf(g,F)}"'
    cls=lambda g: f'a{g}'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="44 -12 326 296" class="g2{' anim' if anim else ''}" role="img">
<ellipse cx="210" cy="275" rx="150" ry="5" class="pi"/>
<g class="{cls('B')}"{st('B')}><circle r="36" class="eq2"/><circle r="31" class="eq3"/><circle r="24" class="eq2"/><circle r="8.5" class="eq"/><circle r="4" class="eq3"/></g>
<g class="far">
<g class="{cls('Uf')}"{st('Uf')}>{upper(True)}</g>
<g class="{cls('Ff')}"{st('Ff')}>{fore()}</g>
<g class="{cls('Mf')}"{st('Mf')}>{hand()}</g>
</g>
<rect x="60" y="181" width="238" height="12" rx="5" class="pad"/>
<path class="eq" d="M66,193 L292,193 L292,197 L66,197 Z"/>
<rect x="102" y="197" width="9" height="70" class="eq2"/><rect x="250" y="197" width="9" height="70" class="eq2"/>
<rect x="84" y="265" width="45" height="7" rx="3" class="eq"/><rect x="232" y="265" width="45" height="7" rx="3" class="eq"/>
<!-- pierna (una sola silueta: cadera, muslo, rótula, espinilla y gemelo) -->
<path class="sk ol" d="M236,155 C258,149 292,147 314,148 C323,148 329,152 331,159 C333,167 334,178 334,192 C335,214 335,234 334,252 L319,253 C315,239 305,219 304,199 C303,189 305,182 309,178 C300,180 284,181 270,181 C258,181 248,180 240,176 Z"/>
<path class="mu" d="M268,151.5 C284,148.5 300,148 314,150 C302,157 286,159 270,159 Z"/>
<path class="sep" d="M270,159 C286,159 302,157 314,150"/>
<path class="mu" d="M272,163.5 C288,162 302,161 318,163 C312,171 296,174 276,175 Z"/>
<path class="sep" d="M272,163.5 C288,162 302,161 318,163 M309,178 C312,171 316,166 318,163"/>
<ellipse cx="325" cy="158" rx="5" ry="6.5" class="mu"/>
<path class="sep" d="M320,153 C324,151 329,153 330,158 C330,163 327,166 323,166"/>
<path class="mu" d="M307,184 C303,198 304,214 311,230 C315,216 317,198 315,184 Z"/>
<path class="sep" d="M311,230 C315,216 317,198 315,184 M327,172 C329,198 330,226 329,248"/>
<path class="sh" d="M246,178 C262,181 290,181 309,178 C300,180 284,181 270,181 C258,181 250,180 246,178 Z M309,184 C304,198 304,216 313,238 L319,253 C315,239 305,219 304,199 C304,192 306,187 309,184 Z"/>
<path class="eq" d="M314,250 C320,247 331,247 336,251 C346,255 356,261 358,267 L358,272 L312,272 C310,264 310,256 314,250 Z"/>
<path class="eq3" d="M312,268 L358,268 L358,272 L312,272 Z"/>
<!-- cuello (detrás del torso) -->
<path class="sk ol" d="M95,159 C102,155 110,151.5 120,148 L118,181 L86,181 Z"/>
<path class="sh" d="M88,181 C96,176 106,174 118,175 L118,181 Z"/>
<path class="sep" d="M92,170 C100,162 108,155 117,150"/>
<!-- torso -->
<path class="sk" d="M106,170 L112,181 L262,181 C270,178 272,170 268,162 C264,157 258,155 252,155 C246,153 238,152 230,151 C218,149 202,147 190,146 C184,146 179,146 174,145 C166,140 156,137 146,137 C134,138 126,141 118,146 C114,148 110,150 108,153 C106,158 105,164 106,170 Z"/>
<path class="olp" d="M246,153.4 C238,152 230,151 230,151 C218,149 202,147 190,146 C184,146 179,146 174,145 C166,140 156,137 146,137 C134,138 126,141 118,146 C114,148 110,150 108,153 C106,158 105,164 106,170 L112,181 L246,181"/>
<path class="mu" d="M126,166 C150,168 176,172 202,176 L204,181 L128,181 Z"/>
<path class="sep" d="M126,166 C150,168 176,172 202,176"/>
<path class="mu" d="M182,152 C200,151 222,152 242,155 C240,164 234,171 222,173 C206,171 191,164 182,152 Z"/>
<path class="sep" d="M182,152 C191,164 206,171 222,173 C234,171 240,164 242,155"/>
<path class="sh" d="M112,181 L248,181 C256,181 262,178 264,172 C230,176 160,176 116,172 Z"/>
<path class="mu" d="M172,151 l9,-2 l-2,6 Z M176,158 l9,-2 l-2,6 Z M180,165 l9,-2 l-2,6 Z"/>
<path class="sep" d="M190,146.5 l1,6 M204,147.5 l1,6 M218,149 l1,6 M232,151 l1,5"/><path class="hl" d="M180,146 C200,146 222,148 244,153 C222,151 200,149 180,148 Z"/>
<path class="mu" d="M232,176 C242,168 256,166 268,170 C268,177 262,181 252,181 L236,181 Z"/>
<path class="sep" d="M240,154 C246,159 250,165 252,172"/>
<path class="mp" d="M118,147 C126,140 138,136 149,137 C161,138 169,141 175,147 C167,153 151,157 135,157 C126,156 120,152 118,147 Z"/>
<path class="hl" d="M124,145 C132,140 142,138 151,139 C158,140 164,142 168,145 C156,145 138,146 124,145 Z"/>
<path class="fib" d="M126,152 C138,145 152,141 166,143 M127,155 C140,150 154,148 170,148 M125,149 C134,142 144,139 156,139"/>
<!-- cuello y cabeza (sin rasgos: solo el perfil hasta la nariz) -->
<path class="sk ol" d="M66,166 C66,153 74,146 83,146 C86,146 88,146 89.5,145 C91,143 92.5,141.5 94,141.8 C95.6,142.3 96,145 95.4,147.6 C97.6,148.6 99.6,150.6 100.6,153 C102.8,154.2 104,156 103.4,158.6 C102,163 99,167 96,170 C92,176 88,180 81,180.5 C72,180.5 66,175 66,166 Z"/>
<!-- hombro: cúpula del deltoides, de donde sale el brazo -->
<circle cx="126" cy="153" r="12.5" class="sk"/>
<path class="olp" d="M114.3,157.3 A12.5,12.5 0 0 1 132.3,142.2"/>
<!-- brazo de adelante -->
<g class="{cls('U')}"{st('U')}>{upper()}</g>
<g class="{cls('F')}"{st('F')}>{fore()}</g>
<g class="{cls('M')}"{st('M')}>{hand()}</g>
<g class="{cls('B')}"{st('B')}>{barend()}</g>
</svg>'''
def standalone(modo):
    css=CSS_BASE+(anim_css() if modo=="anim" else "")
    s=svg(modo).replace('role="img">','role="img" aria-labelledby="t d">\n<title id="t">Press de banca con barra</title>\n<desc id="d">Acostado en el banco, baja la barra a la parte baja del pecho con los codos a unos 45° y la empuja hasta estirar los brazos. Principal: pecho. Secundarios: hombro anterior y tríceps.</desc>\n<style>'+css+'</style>',1)
    return re.sub(r"<!--.*?-->","",s)
if __name__=="__main__":
    for m in ("anim","ini","fin"):
        open(f"v2-press-banca-{m}.svg","w").write(standalone(m))
        open(f"v2-inner-{m}.svgfrag","w").write(re.sub(r"<!--.*?-->","",svg(m)))
    open("v2-canvas.css","w").write(CSS_BASE.strip()+"\n"+anim_css())
    print("ok", frame(1)['E'])
