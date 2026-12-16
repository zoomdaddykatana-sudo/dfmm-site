import cv2, numpy as np, json
from PIL import Image, ImageDraw
S='/tmp/claude-0/s/062971831483/scratchpad'
AFF=json.load(open(f'{S}/affines.json'))
def W(n):
    im=np.array(Image.open(f'{S}/cap/{n}.webp').convert('RGB')).astype(np.float32)
    return im.min(2)  # blancheur
seeds={'tourelle':[('A',393,383),('A',633,258)],'missile':[('A',457,273),('A',503,281)],
       'munitions':[('A',778,148)],'caisse':[('A',340,293)],'outils':[('A',163,381)]}
tpl={}
for k,l in seeds.items():
    ts=[]
    for n,x,y in l:
        w=W(n); c=w[y-14:y+14,x-14:x+14]; m=c>150
        ys,xs=np.nonzero(m); cx=int(round(xs.mean()))+x-14; cy=int(round(ys.mean()))+y-14
        ts.append(w[cy-11:cy+12,cx-11:cx+12])
    tpl[k]=ts
UI=[(60,90,395,280),(560,0,960,80),(1400,0,1536,691),(1040,570,1536,691),(0,660,700,691),(1270,0,1330,70),(700,655,1050,691)]
found=[]
for n in 'ABCDE':
    w=W(n); A=np.array(AFF[n])
    hits=[]
    for k,ts in tpl.items():
        for t in ts:
            r=cv2.matchTemplate(w,t,cv2.TM_CCOEFF_NORMED)
            ys,xs=np.nonzero(r>0.68)
            for y,x in zip(ys,xs): hits.append((r[y,x],k,x+11,y+11))
    hits.sort(reverse=True); keep=[]
    for s,k,x,y in hits:
        if any(x0<=x<x1 and y0<=y<y1 for x0,y0,x1,y1 in UI): continue
        if all((x-a)**2+(y-b)**2>14**2 for _,_,a,b in keep): keep.append((s,k,x,y))
    for s,k,x,y in keep:
        p=A@np.array([x,y,1.0]); found.append((k,p[0]/1536,p[1]/1536,n,float(s)))
    im=Image.open(f'{S}/cap/{n}.webp').convert('RGB'); d=ImageDraw.Draw(im)
    for s,k,x,y in keep:
        d.rectangle((x-12,y-12,x+12,y+12),outline=(255,200,0)); d.text((x+13,y-6),k[:4],fill=(255,255,0))
    im.save(f'{S}/det_{n}.png')
# union en coordonnées du fond
uni=[]
R=(9/1536)**2
for k,x,y,n,s in sorted(found,key=lambda f:-f[4]):
    if not all((x-x2)**2+(y-y2)**2>R for k2,x2,y2,_ in uni): continue
    caps={n2 for k2,x2,y2,n2,s2 in found if k2==k and (x-x2)**2+(y-y2)**2<=R}
    if len(caps)>=2: uni.append((k,x,y,n))
json.dump(uni,open(f'{S}/objets.json','w'))
from collections import Counter; print(Counter(u[0] for u in uni))
