import json, numpy as np
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import split
from PIL import Image, ImageDraw
S='/tmp/claude-0/s/062971831483/scratchpad'
AFF=json.load(open(f'{S}/affines.json'))
XL,XR,YT,YB=76,1300,88,691
def ext(pts,d=400):
    p=np.array(pts,float)
    a=p[0]+(p[0]-p[1])/np.linalg.norm(p[0]-p[1])*d
    b=p[-1]+(p[-1]-p[-2])/np.linalg.norm(p[-1]-p[-2])*d
    return [tuple(a)]+[tuple(x) for x in p]+[tuple(b)]
P={
 'A':dict(L=[(76,360),(223,360),(273,371),(339,371),(355,410),(437,458),(452,494),(438,584),(424,691)],
          R=[(395,91),(423,150),(457,173),(479,199),(499,232),(501,281),(503,314),(526,330),(555,372),(606,383),(617,424),(615,495),(599,544),(585,609),(567,691)],
          att=[(333,444),(415,506)],dfn=[(556,284),(595,348)],obj=[('A',428,366)]),
 'B':dict(L=[(76,146),(258,281),(297,310),(326,380),(348,386),(376,376),(404,375),(428,365),(472,382),(497,404),(515,458),(502,487),(485,497),(471,593),(458,691)],
          R=[(556,76),(575,107),(607,123),(632,154),(671,176),(694,178),(688,207),(670,233),(666,253),(668,285),(668,310),(662,428),(682,460),(708,484),(751,503),(822,554),(835,608),(848,691)],
          att=[(377,404),(472,430)],dfn=[(700,262),(710,300),(710,402)],obj=[('B',577,320)]),
 'C':dict(L=[(579,88),(579,118),(576,155),(563,207),(562,236),(568,254),(562,267),(564,328),(583,378),(578,409),(565,438),(573,462),(574,476),(568,551),(582,579),(581,691)],
          R=[(735,88),(735,111),(735,207),(743,209),(743,294),(757,302),(805,302),(807,351),(808,401),(835,429),(854,521),(860,615),(864,691)],
          att=[(492,290),(510,396),(410,621)],dfn=[(776,224),(818,337)],obj=[('C',690,355)]),
 'D':dict(L=[(688,85),(687,139),(691,171),(674,184),(665,213),(666,231),(685,261),(737,260),(748,267),(757,267),(759,272),(758,290),(750,310),(750,380),(743,449),(751,487),(770,504),(766,522),(745,530),(754,551),(754,583),(762,597),(762,691)],
          R=[(928,80),(906,124),(895,138),(885,145),(885,159),(912,208),(911,217),(902,230),(900,280),(894,298),(900,341),(912,364),(938,389),(951,395),(963,396),(1016,412),(1020,416),(1032,452),(1034,519),(1019,605),(1010,691)],
          att=[(608,226),(652,373)],dfn=[(925,146),(942,234),(922,318)],obj=[('D1',782,241),('D2',780,155)]),
 'E':dict(L=[(911,91),(866,139),(830,159),(833,194),(827,207),(826,232),(822,240),(822,259),(829,298),(825,335),(827,364),(870,391),(876,420),(852,489),(838,547),(818,588),(817,602),(812,691)],
          R=[(1015,75),(1025,139),(1042,185),(1053,244),(1016,272),(1024,319),(1050,343),(1153,415),(1184,569),(1196,691)],
          att=[(785,190),(760,240),(800,302),(724,523)],dfn=[(1085,183),(1106,244),(1126,338)],obj=[('E1',940,282),('E2',931,170)]),
}
def tf(n,pts):
    A=np.array(AFF[n]); p=np.c_[np.array(pts,float),np.ones(len(pts))]@A.T
    return [[round(x/1536,4),round(y/1536,4)] for x,y in p]
lot=[]
for i,(n,d) in enumerate(P.items()):
    A_=np.array(AFF[n]); sc=np.hypot(A_[0,0],A_[1,0])
    fx=lambda X:(X-A_[0,2])/sc; fy=lambda Y:(Y-A_[1,2])/sc
    fr=box(fx(76),fy(385),fx(1310),fy(1000))
    pieces=list(split(fr,LineString(ext(d['L']))).geoms)
    verte=[g for g in pieces if any(g.contains(Point(p)) for p in d['att'])]
    reste=[g for g in pieces if g not in verte]
    assert len(verte)==1 and len(reste)==1, (n,len(pieces))
    p2=list(split(reste[0],LineString(ext(d['R']))).geoms)
    obj=Point(d['obj'][0][1],d['obj'][0][2])
    grise=[g for g in p2 if g.contains(obj)]; rouge=[g for g in p2 if not g.contains(obj)]
    assert len(grise)==1, (n,len(p2))
    rouge=[g for g in rouge if any(g.contains(Point(p)) for p in d['dfn']) or g.area>20000]
    zones=[]
    for t,gs in [('verte',verte),('rouge',rouge),('grise',grise)]:
        for g in gs:
            g=g.simplify(0.5)
            zones.append({'t':t,'n':(n if t=='grise' else ''),'p':tf(n,list(g.exterior.coords)[:-1])})
    m=[]
    for (l,x,y) in d['obj']:
        q=tf(n,[(x,y)])[0]; m.append({'t':'lettre','n':l,'x':q[0],'y':q[1],'c':'#FFFFFF'})
    for (x,y) in d['att']:
        q=tf(n,[(x,y)])[0]; m.append({'t':'attaque','n':'Déploiement','x':q[0],'y':q[1],'c':'#35D66F'})
    for (x,y) in d['dfn']:
        q=tf(n,[(x,y)])[0]; m.append({'t':'defense','n':'Déploiement','x':q[0],'y':q[1],'c':'#E53935'})
    nom='Phase '+n+(' (D1, D2)' if n=='D' else ' (E1, E2)' if n=='E' else '')
    lot.append({'carte':'cyclone','nom':nom,'ordre':i+1,'donnees':{'z':zones,'m':m,'v':[]}})
json.dump(lot,open(f'{S}/cyclone-phases-dfmm.json','w'),ensure_ascii=False,indent=1)
# rendu de contrôle sur le fond TFH
T=Image.open('/home/user/dfmm-site/cartes/tacforcehub/cyclone.webp').convert('RGB').resize((1536,1536))
col={'verte':(53,214,111),'rouge':(229,57,53),'grise':(201,206,214)}
tiles=[]
for ph in lot:
    im=T.copy().convert('RGBA'); ov=Image.new('RGBA',im.size,(0,0,0,0)); dr=ImageDraw.Draw(ov)
    for z in ph['donnees']['z']:
        pts=[(x*1536,y*1536) for x,y in z['p']]; c=col[z['t']]
        dr.polygon(pts,fill=c+(50,),outline=c+(255,),width=3)
    for mk in ph['donnees']['m']:
        x,y=mk['x']*1536,mk['y']*1536; c=tuple(int(mk['c'][i:i+2],16) for i in (1,3,5))
        dr.ellipse((x-9,y-9,x+9,y+9),fill=c+(255,)); 
        if mk['t']=='lettre': dr.text((x+10,y-18),mk['n'],fill=(255,255,255,255))
    im=Image.alpha_composite(im,ov).convert('RGB').crop((0,250,1536,1050)).resize((768,400))
    ImageDraw.Draw(im).text((10,10),ph['nom'],fill=(255,255,0)); tiles.append(im)
W=Image.new('RGB',(1536,1200))
for i,t in enumerate(tiles): W.paste(t,((i%2)*768,(i//2)*400))
W.save(f'{S}/controle.png')
print('ok',[ (p['nom'],len(p['donnees']['z']),len(p['donnees']['m'])) for p in lot])
