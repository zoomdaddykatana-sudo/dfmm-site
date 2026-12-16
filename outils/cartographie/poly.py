import cv2, numpy as np, sys, json
S='/tmp/claude-0/s/062971831483/scratchpad'
out={}
for n in 'ABCDE':
    for k in ['blanc','vert','rouge']:
        m=np.load(f'{S}/m_{n}_{k}.npy')
        nl,lab,st,_=cv2.connectedComponentsWithStats(m,8)
        for i in range(1,nl):
            x,y,w,h,a=st[i]
            if max(w,h)<120: continue
            c=(lab==i).astype(np.uint8)
            cs,_=cv2.findContours(c,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
            cnt=max(cs,key=len)[:,0,:]
            # endpoints: farthest pair (approx) 
            p=cnt; d=((p[:,None,:]-p[None,::4,:])**2).sum(-1)
            i1,j1=np.unravel_index(d.argmax(),d.shape); j1*=4
            a_,b_=sorted([i1,j1]); path=p[a_:b_+1]
            ap=cv2.approxPolyDP(path.reshape(-1,1,2).astype(np.int32),2.0,False)[:,0,:]
            out.setdefault(n,[]).append({'coul':k,'pts':ap.tolist()})
            print(n,k,ap.tolist())
json.dump(out,open(f'{S}/polylignes.json','w'))
