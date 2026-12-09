from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import math
D='/tmp/claude-0/s/852896724582/scratchpad/dev/'
S=2000
NAVY=(8,22,58); BLUE=(40,150,255); LBLUE=(120,215,255); GOLD=(255,196,40); ORANGE=(255,120,30); WHITE=(255,255,255)
def layer(): return Image.new('RGBA',(S,S),(0,0,0,0))
def mask_poly(polys,w=0):
    m=Image.new('L',(S,S),0); d=ImageDraw.Draw(m)
    for p in polys: d.polygon(p,fill=255)
    return m
def colorize(m,color,blur=0,alpha=1.0):
    if blur: m=m.filter(ImageFilter.GaussianBlur(blur))
    m=m.point(lambda v:int(min(255,v*alpha)))
    L=Image.new('RGBA',(S,S),color+(0,)); L.putalpha(m); return L
def grow(m,r): return m.filter(ImageFilter.MaxFilter(r*2+1)) if r<=12 else grow(m.filter(ImageFilter.MaxFilter(25)),r-12)
def comp(base,*ls):
    for l in ls: base.alpha_composite(l)
    return base
def emblem():
    out=layer()
    cx=1000
    # streaks behind
    st=[]
    for (y,h,x0,x1) in [(1015,18,250,1750),(1205,14,330,1680)]:
        st.append([(x0,y+60),(x1,y-60),(x1,y-60+h),(x0,y+60+h)])
    sm=mask_poly(st[:1]); bm=mask_poly(st[1:])
    comp(out,colorize(sm,GOLD,18,1.2),colorize(sm,GOLD),colorize(bm,BLUE,16,1.2),colorize(bm,LBLUE))
    # chevron
    chev=[(cx-150,1170),(cx+150,1170),(cx,1360)]
    cm=mask_poly([chev])
    comp(out,colorize(grow(cm,22),LBLUE,10),colorize(grow(cm,12),GOLD),colorize(cm,NAVY))
    # mountains
    mts=[[(cx-330,1030),(cx-150,850),(cx-60,920),(cx+40,740),(cx+170,880),(cx+230,830),(cx+340,1030)]]
    mm=mask_poly(mts)
    comp(out,colorize(grow(mm,26),LBLUE,8),colorize(grow(mm,14),NAVY),colorize(mm,WHITE))
    shade=mask_poly([[(cx+40,740),(cx+170,880),(cx+230,830),(cx+340,1030),(cx+60,1030),(cx+90,900)],[(cx-150,850),(cx-60,920),(cx-110,1030),(cx-180,1030)]])
    shade=ImageChops.multiply(shade,mm)
    comp(out,colorize(shade,(70,150,230)))
    # cross (neon)
    cr=[[(cx-80,420),(cx+0,420),(cx+0,520),(cx+110,520),(cx+110,600),(cx+0,600),(cx+0,800),(cx-80,800),(cx-80,600),(cx-190,600),(cx-190,520),(cx-80,520)]]
    km=mask_poly(cr)
    comp(out,colorize(grow(km,30),ORANGE,26,1.3),colorize(grow(km,16),ORANGE),colorize(grow(km,8),NAVY),colorize(km,BLUE))
    inner=km.filter(ImageFilter.MinFilter(25))
    comp(out,colorize(inner,LBLUE))
    # wordmark
    f=ImageFont.truetype(D+'fonts/RussoOne-Regular.ttf',270)
    tm=Image.new('L',(S,S),0); d=ImageDraw.Draw(tm)
    word='TRANSF RMA'
    tw=d.textlength(word,font=f); x=cx-tw/2; y=1095
    d.text((x,y),word,font=f,fill=255,anchor='lm')
    ow=d.textlength('TRANSF',font=f); spw=d.textlength(' ',font=f)
    ocx=x+ow+spw/2; r=95
    d.ellipse((ocx-r,y-r,ocx+r,y+r),fill=255)
    shear=0.22
    tm=tm.transform((S,S),Image.AFFINE,(1,shear,-shear*y,0,1,0),resample=Image.BICUBIC)
    comp(out,colorize(grow(tm,28),LBLUE,6),colorize(grow(tm,16),NAVY),colorize(tm,WHITE))
    # gold lower half shading on letters
    half=Image.new('L',(S,S),0); ImageDraw.Draw(half).rectangle((0,y+30,S,S),fill=255)
    comp(out,colorize(ImageChops.multiply(tm,half),(255,224,150),0,0.55))
    # O as ball: orange/red with white stripe
    ball=Image.new('L',(S,S),0); ImageDraw.Draw(ball).ellipse((ocx-r+10,y-r+10,ocx+r-10,y+r-10),fill=255)
    ball=ball.transform((S,S),Image.AFFINE,(1,shear,-shear*y,0,1,0),resample=Image.BICUBIC)
    comp(out,colorize(ball,(235,70,40)))
    stripe=mask_poly([[(ocx-150,y+40),(ocx+150,y-60),(ocx+150,y-20),(ocx-150,y+80)]])
    stripe=ImageChops.multiply(stripe,ball)
    comp(out,colorize(stripe,WHITE))
    return out
em=emblem()
bb=em.getbbox(); pad=40
em_c=em.crop((bb[0]-pad,bb[1]-pad,bb[2]+pad,bb[3]+pad))
em_c.save(D+'out/logo_transforma_emblema.png')
# circular version
circ=Image.new('RGBA',(S,S),(0,0,0,0))
bg=Image.new('RGBA',(S,S),(10,35,90,255)); g=ImageDraw.Draw(bg)
for i in range(S):
    t=i/S; g.line([(0,i),(S,i)],fill=(int(6+20*t),int(25+30*(1-abs(t-.5)*2)),int(70+40*(1-t)),255))
sl=layer(); sd=ImageDraw.Draw(sl)
for (y0,col,h) in [(250,GOLD,40),(330,LBLUE,25),(1620,LBLUE,30),(1700,GOLD,45),(1780,BLUE,20)]:
    sd.polygon([(-100,y0+250),(S+100,y0-250),(S+100,y0-250+h),(-100,y0+250+h)],fill=col+(255,))
sl=Image.alpha_composite(sl.filter(ImageFilter.GaussianBlur(12)),sl)
bg.alpha_composite(sl)
em_s=em.resize((int(S*0.92),int(S*0.92)),Image.LANCZOS)
bg.alpha_composite(em_s,((S-em_s.width)//2,(S-em_s.height)//2+20))
m=Image.new('L',(S,S),0); ImageDraw.Draw(m).ellipse((0,0,S,S),fill=255)
circ.paste(bg,(0,0),m)
circ.resize((1200,1200),Image.LANCZOS).save(D+'out/logo_transforma_circulo.png')
prev=Image.new('RGBA',(1400,700),(20,20,24,255))
prev.alpha_composite(circ.resize((650,650),Image.LANCZOS),(20,25))
e=em_c.copy(); e.thumbnail((650,650)); prev.alpha_composite(e,(720,25+(650-e.height)//2))
prev.convert('RGB').save(D+'logoprev.jpg')
