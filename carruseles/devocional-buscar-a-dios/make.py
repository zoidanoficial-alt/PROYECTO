from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math
D='/tmp/claude-0/s/852896724582/scratchpad/dev/'
F=D+'fonts/'
W,H=1080,1350
ACC=(226,240,45)
WHITE=(255,255,255)
def font(n,s): return ImageFont.truetype(F+n,s)
TITLE='PermanentMarker-Regular.ttf'; BODY='PatrickHandSC-Regular.ttf'; HAND='GochiHand-Regular.ttf'

def base(path,off,box=None):
    im=Image.open(D+path).convert('RGB')
    if box: return im.crop(box).resize((W,H),Image.LANCZOS)
    s=W/im.width; im=im.resize((W,round(im.height*s)),Image.LANCZOS)
    return im.crop((0,off,W,off+H))
EMB=Image.open(D+'out/logo_transforma_emblema.png'); EMB.thumbnail((230,230),Image.LANCZOS)

class Layer:
    def __init__(s): s.im=Image.new('RGBA',(W,H),(0,0,0,0)); s.d=ImageDraw.Draw(s.im)
def text(L,xy,t,f,fill=WHITE,anchor='la',spacing=8,align='left'):
    L.d.multiline_text(xy,t,font=f,fill=fill,anchor=anchor,spacing=spacing,align=align)
def rotated(L,center,t,f,angle,fill=WHITE,spacing=0):
    tmp=Image.new('RGBA',(W*2,H),(0,0,0,0)); d=ImageDraw.Draw(tmp)
    d.multiline_text((W,H//2),t,font=f,fill=fill,anchor='mm',align='center',spacing=spacing)
    tmp=tmp.rotate(angle,resample=Image.BICUBIC,center=(W,H//2))
    L.im.alpha_composite(tmp,(center[0]-W,center[1]-H//2))
def curl_arrow(L,start,end,color=ACC,w=5,loop=True):
    # wavy path with a small loop, arrowhead at end
    (x0,y0),(x1,y1)=start,end
    pts=[]
    for i in range(61):
        t=i/60
        x=x0+(x1-x0)*t; y=y0+(y1-y0)*t
        nx,ny=-(y1-y0),(x1-x0); n=math.hypot(nx,ny); nx,ny=nx/n,ny/n
        off=18*math.sin(t*math.pi*1.2)
        pts.append((x+nx*off,y+ny*off))
    if loop:
        i=18; cx,cy=pts[i]
        lp=[(cx+16*math.cos(a)-16, cy+16*math.sin(a)) for a in [k/20*2*math.pi for k in range(21)]]
        pts=pts[:i]+lp+pts[i:]
    L.d.line(pts,fill=color,width=w,joint='curve')
    ang=math.atan2(y1-pts[-4][1],x1-pts[-4][0])
    for da in (2.5,-2.5):
        L.d.line([(x1,y1),(x1+26*math.cos(ang+da),y1+26*math.sin(ang+da))],fill=color,width=w)
def underline(L,x0,x1,y,color=ACC,w=6):
    pts=[(x0+(x1-x0)*t/30, y+4*math.sin(t/30*math.pi)-3*t/30) for t in range(31)]
    L.d.line(pts,fill=color,width=w,joint='curve')
def ellipse(L,box,color=ACC,w=5):
    x0,y0,x1,y1=box; cx,cy=(x0+x1)/2,(y0+y1)/2; rx,ry=(x1-x0)/2,(y1-y0)/2
    pts=[(cx+rx*math.cos(a)*(1+0.03*math.sin(3*a)),cy+ry*math.sin(a)) for a in [k/80*2.15*math.pi-0.3 for k in range(81)]]
    L.d.line(pts,fill=color,width=w,joint='curve')
def footer(L):
    return
    f=font(HAND,40)
    w1=L.d.textlength('Jóvenes ',font=f); w2=L.d.textlength('Transforma',font=f)
    x=W-70-(w1+w2); y=H-80
    L.d.text((x,y),'Jóvenes',font=f,fill=WHITE); L.d.text((x+w1,y),'Transforma',font=f,fill=ACC)
    L.logo=True
def finish(bg,L,name):
    sh=L.im.split()[3].filter(ImageFilter.GaussianBlur(6))
    shadow=Image.new('RGBA',(W,H),(0,0,0,0)); shadow.putalpha(sh.point(lambda v:int(v*0.55)))
    out=bg.convert('RGBA'); out.alpha_composite(shadow); out.alpha_composite(L.im)
    out.alpha_composite(EMB,(50,H-40-EMB.height))
    out.convert('RGB').save(D+'out/'+name,quality=95)

# 1 PORTADA
bg=base('12.jpg',0); L=Layer()
text(L,(80,60),'Devocional',font(HAND,58))
curl_arrow(L,(320,110),(400,190))
rotated(L,(560,330),'¿SIENTES A\nDIOS LEJOS?',font(TITLE,128),4,spacing=-6)
underline(L,560,960,452)
text(L,(W-80,520),'3 cosas que sí funcionan',font(HAND,62),fill=ACC,anchor='ra')
text(L,(W-140,H-150),'desliza',font(HAND,48),fill=ACC,anchor='ra')
L.d.line([(W-125,H-125),(W-70,H-125)],fill=ACC,width=5); L.d.line([(W-90,H-142),(W-70,H-125),(W-90,H-108)],fill=ACC,width=5)
footer(L); finish(bg,L,'01_portada.jpg')

# 2 CLAVE 1
bg=base('11.jpg',150); L=Layer()
text(L,(W-80,90),'Clave 1',font(HAND,58),fill=ACC,anchor='ra')
rotated(L,(560,830),'HÁBLALE\nDURANTE EL DÍA',font(TITLE,104),6,spacing=-6)
curl_arrow(L,(870,170),(930,330))
text(L,(W-70,400),'BREVE Y SINCERO,\nDE LO QUE ESTÁS\nVIVIENDO.',font(BODY,52),anchor='ra',align='right',spacing=4)
text(L,(80,1010),'NO LO GUARDES SOLO PARA\nLOS MOMENTOS FORMALES.',font(BODY,54),fill=ACC,spacing=4)
footer(L); finish(bg,L,'02_clave1.jpg')

# 3 CLAVE 2
bg=base('13.jpg',220); L=Layer()
text(L,(80,80),'Clave 2',font(HAND,58),fill=ACC)
rotated(L,(540,200),'SIN MÁSCARAS',font(TITLE,118),-4)
ellipse(L,(560,120,1020,290))
text(L,(80,520),'LLÉVALE LO QUE\nDE VERDAD TE\nINQUIETA,\nTAMBIÉN TUS\nFALLAS.',font(BODY,52),spacing=4)
curl_arrow(L,(150,840),(260,1000))
text(L,(80,1060),'LA HONESTIDAD ACERCA\nMÁS QUE LA FORMALIDAD.',font(BODY,50),fill=ACC,spacing=4)
footer(L); finish(bg,L,'03_clave2.jpg')

# 4 CLAVE 3
bg=base('16_look.jpg',0,(0,120,1334,120+1667)); L=Layer()
text(L,(W-80,80),'Clave 3',font(HAND,58),fill=ACC,anchor='ra')
rotated(L,(540,260),'AUNQUE NO\nLO SIENTAS',font(TITLE,124),-4,spacing=-8)
underline(L,380,900,402)
curl_arrow(L,(130,520),(200,700))
text(L,(80,760),'SU FIDELIDAD\nNO DEPENDE DE\nTU ESTADO\nDE ÁNIMO.',font(BODY,54),spacing=4)
footer(L); finish(bg,L,'04_clave3.jpg')

# 5 ORACION
bg=base('17_look.jpg',0,(170,150,1170,1400)); L=Layer()
text(L,(80,70),'Oración',font(HAND,64),fill=ACC)
curl_arrow(L,(300,110),(390,190),loop=False)
ora=('“HOY DECIDO BUSCARTE CON SINCERIDAD.\nAYÚDAME A AQUIETAR EL RUIDO INTERIOR\nPARA NOTAR TU PRESENCIA EN LO COTIDIANO,\n'
     'A HABLARTE CON HONESTIDAD SIN ESCONDER\nLO QUE SIENTO Y A CONFIAR EN TI INCLUSO\nCUANDO NO LO VEA TODO CLARO.”')
text(L,(540,215),ora,font(BODY,42),anchor='ma',align='center',spacing=6)
rotated(L,(540,1080),'AMÉN',font(TITLE,130),-5)
ellipse(L,(380,990,700,1170))
footer(L); finish(bg,L,'05_oracion.jpg')

# 6 PARA HOY
bg=base('13.jpg',0,(0,420,900,1545)); L=Layer()
text(L,(80,70),'Para hoy',font(HAND,64),fill=ACC)
rotated(L,(330,330),'HAZ DOS\nPAUSAS',font(TITLE,112),-5,spacing=-10)
text(L,(80,580),'A MEDIA MAÑANA\nY AL CERRAR EL DÍA:\n\nRESPIRA HONDO\nY DILE UNA FRASE\nDE CONFIANZA\nO GRATITUD.',font(BODY,52),spacing=4)
curl_arrow(L,(560,960),(640,1060),loop=False)
text(L,(1010,1060),'Mándaselo a alguien que\nnecesite una pausa hoy',font(HAND,48),fill=ACC,anchor='ra',align='right')
footer(L); finish(bg,L,'06_para_hoy.jpg')
