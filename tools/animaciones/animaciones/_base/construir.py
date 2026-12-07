"""Arma el guion de Blender de un ejercicio (un solo archivo .py, como el del press de banca) y sus .bat.
Uso: python3 construir.py <id> [carpeta_salida]
Partes: comun/cabecera.py + ejercicios/<id>.py (sección CONFIG) + comun/musculos.py + comun/escena.py + ejercicios/<id>.py (sección ESCENA)."""
import sys, os, re
AQUI=os.path.dirname(os.path.abspath(__file__))
def leer(p): return open(os.path.join(AQUI,p),encoding="utf-8").read()
def construir(ej, salida=None):
    src=leer(f"ejercicios/{ej}.py")
    cfg,esc=src.split("# === ESCENA ===",1)
    partes=[leer("comun/cabecera.py"),cfg,leer("comun/musculos.py"),leer("comun/escena.py"),"# === ESCENA ===\n"+esc]
    script="\n".join(partes)
    assert "/home/claude" not in script
    salida=salida or os.path.join(AQUI,"out",ej)
    os.makedirs(salida,exist_ok=True)
    nombre=ej.replace("-","_")
    open(os.path.join(salida,f"{nombre}.py"),"w",encoding="utf-8").write(script)
    PLANT=open(os.path.join(AQUI,"comun","plantilla.bat"),encoding="utf-8").read()
    for n,modo,args,msg,salida_txt in (("1_prueba","still",f"0.5 32 prueba_{nombre}.png","Tarda menos de un minuto.","salida_prueba.txt"),
                                       ("2_animacion","anim","0 32 x.png","Puede tardar varios minutos.","salida_animacion.txt")):
        bat=PLANT.replace("{SCRIPT}",f"{nombre}.py").replace("{ARGS}",f"{modo} {args}").replace("{MSG}",msg).replace("{SALIDA}",salida_txt)
        open(os.path.join(salida,f"{n}_{nombre}.bat"),"w",encoding="utf-8",newline="\r\n").write(bat)
    return os.path.join(salida,f"{nombre}.py")
if __name__=="__main__":
    print(construir(sys.argv[1], sys.argv[2] if len(sys.argv)>2 else None))
