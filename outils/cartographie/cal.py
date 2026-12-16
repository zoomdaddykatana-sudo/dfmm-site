import cv2, numpy as np, sys, json
S='/tmp/claude-0/s/062971831483/scratchpad'
T=cv2.imread('/home/user/dfmm-site/cartes/tacforcehub/cyclone.webp',0)
SC=1536/4096
t=cv2.resize(T,None,fx=SC,fy=SC,interpolation=cv2.INTER_AREA)
cl=cv2.createCLAHE(3.0,(8,8))
t=cl.apply(t)
sift=cv2.SIFT_create(8000)
kt,dt=sift.detectAndCompute(t,None)
res={}
for n in sys.argv[1:]:
    from PIL import Image
    c=np.array(Image.open(f'{S}/cap/{n}.webp').convert('L'))
    m=np.full(c.shape,255,np.uint8)
    for (x0,y0,x1,y1) in [(60,90,395,280),(560,0,960,80),(0,0,560,45),(1400,0,1536,691),(1040,570,1536,691),(0,660,700,691),(1260,0,1340,60)]:
        m[y0:y1,x0:x1]=0
    c2=cl.apply(c)
    kc,dc=sift.detectAndCompute(c2,m)
    bf=cv2.BFMatcher()
    mm=bf.knnMatch(dc,dt,k=2)
    g=[a for a,b in mm if a.distance<0.75*b.distance]
    src=np.float32([kc[a.queryIdx].pt for a in g]); dst=np.float32([kt[a.trainIdx].pt for a in g])
    A,inl=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=4,maxIters=20000)
    A=A.copy(); A[:, :]/=1  # in t coords
    s=np.hypot(A[0,0],A[1,0]); ang=np.degrees(np.arctan2(A[1,0],A[0,0]))
    print(n,len(g),int(inl.sum()),'scale',round(s,4),'angle',round(ang,2),'tx',A[0,2],A[1,2])
    res[n]=(A/ np.array([[1,1,1],[1,1,1]])).tolist()
    # overlay check: warp capture onto tfh
    W=cv2.warpAffine(np.array(Image.open(f'{S}/cap/{n}.webp').convert('RGB'))[:,:,::-1],A,(t.shape[1],t.shape[0]))
    base=cv2.cvtColor(t,cv2.COLOR_GRAY2BGR)
    o=cv2.addWeighted(base,0.5,W,0.5,0)
    cv2.imwrite(f'{S}/ov_{n}.jpg',o[250:1100,250:1350])
json.dump(res,open(f'{S}/affines.json','w'))
