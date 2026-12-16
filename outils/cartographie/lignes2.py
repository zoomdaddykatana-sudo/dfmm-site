import cv2, numpy as np, sys
from PIL import Image
S='/tmp/claude-0/s/062971831483/scratchpad'
UI=[(60,90,395,280),(560,0,960,80),(1400,0,1536,691),(1040,570,1536,691),(0,660,700,691)]
for n in sys.argv[1:]:
    im=np.array(Image.open(f'{S}/cap/{n}.webp').convert('RGB')).astype(int)
    r,g,b=im[...,0],im[...,1],im[...,2]
    mn=im.min(2)
    masks={'vert':(g-r>35)&(g>90),'rouge':(r-g>45)&(r>110),'blanc':(mn>120)&(im.max(2)-mn<40)}
    out=np.zeros(im.shape,np.uint8)
    col={'vert':(0,255,0),'rouge':(255,60,60),'blanc':(255,255,255)}
    for k,m in masks.items():
        m=m.astype(np.uint8)
        for (x0,y0,x1,y1) in UI: m[y0:y1,x0:x1]=0
        nl,lab,st,_=cv2.connectedComponentsWithStats(m,8)
        keep=np.zeros_like(m)
        for i in range(1,nl):
            x,y,w,h,a=st[i]
            if max(w,h)>=120 and a < 0.25*w*h: keep[lab==i]=1
        np.save(f'{S}/m_{n}_{k}.npy',keep)
        out[keep>0]=col[k]
    Image.fromarray(out).save(f'{S}/l_{n}.png')
