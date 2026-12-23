"""과제 5장면(p1-p5), 논문 13장면(v1-v5, b1-b4, a1-a4)
blender -b -P scenes.py -- 장면 폭 배율 spp 출력폴더 간격 [시작]"""
import sys,os,time,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from plant import *
from bpy_extras.object_utils import world_to_camera_view
a=sys.argv[sys.argv.index('--')+1:]; SC,W,PC,SPP,OUT,ST=a[0],int(a[1]),int(a[2]),int(a[3]),a[4],int(a[5]); FROM=int(a[6]) if len(a)>6 else 0
WIDE=SC[0] in 'pw'; H=round(W*9/16) if WIDE else round(W*3/4); FPS=24
DUR=dict(p1=5.5,p2=6,p3=5.5,p4=6,p5=5.5,v1=5,v2=5.5,v3=5,v4=5.5,v5=5,b1=5,b2=5,b3=5,b4=5.5,a1=5,a2=5.5,a3=5.5,a4=5,w2=0,w3=0,w4=0)[SC]
def seg(t,a,b): return min(1,max(0,(t-a)/(b-a)))
def ss(t,a,b): x=seg(t,a,b); return x*x*x*(x*(6*x-15)+10)
def eo(t,a,b): return 1-(1-seg(t,a,b))**3
def mix(a,b,p): return np.array(a,float)*(1-p)+np.array(b,float)*p
HEAT=np.array([lin('#F3EEE4'),lin('#FFD9A0'),lin('#FFA64A'),lin('#F4622B'),lin('#D9341A')])
def heat(v):
    v=np.clip(np.asarray(v,float),0,1)*3.999; i=v.astype(int); f=(v-i)[...,None]; return HEAT[i]*(1-f)+HEAT[i+1]*f
class Bars:
    """바닥에서 솟는 사각 기둥 묶음"""
    def __init__(s,P,w,m,z0=0):
        P=np.asarray(P,float); s.n=len(P); w=np.broadcast_to(np.asarray(w,float),(s.n,)); V=[]; F=[]
        c=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*.5
        for i,(p,ww) in enumerate(zip(P,w)):
            z=z0 if np.isscalar(z0) else z0[i]
            for q in c: V.append((p[0]+q[0]*ww,p[1]+q[1]*ww,z))
            for q in c: V.append((p[0]+q[0]*ww,p[1]+q[1]*ww,z+.001))
            b=i*8; F+=[(b+4,b+5,b+6,b+7)]+[(b+j,b+(j+1)%4,b+4+(j+1)%4,b+4+j) for j in range(4)]
        s.V=np.array(V); s.me=bpy.data.meshes.new('bars'); s.me.from_pydata(V,[],F); s.me.attributes.new('col','FLOAT_COLOR','POINT'); add(s.me,'bars',m,smooth=False); s.base=s.V[::8,2]
    def set(s,h,C):
        V=s.V.copy(); h=np.maximum(np.asarray(h,float),.001)
        for j in range(4,8): V[j::8,2]=s.base+h
        s.me.attributes['position'].data.foreach_set('vector',V.astype(np.float32).ravel())
        s.me.attributes['col'].data.foreach_set('color',np.c_[np.repeat(C,8,0),np.ones(s.n*8)].astype(np.float32).ravel()); s.me.update()
class Puffs:
    """여러 배출구의 작은 연기"""
    def __init__(s,src,per,m,seed=1,L=2.6,sz=.03,wind=(1,-.25)):
        r=np.random.default_rng(seed); s.src=np.repeat(np.asarray(src,float),per,0); s.id=np.repeat(np.arange(len(src)),per); s.n=len(s.src); s.ph=r.random(s.n); s.a=r.random(s.n)*6.283; s.q=r.random(s.n)**.6; s.z=r.normal(size=s.n); s.sz=r.lognormal(-.2,.55,s.n)*sz; s.L=L; s.w=wind; s.c=Cloud(s.n,m)
    def set(s,t,k=1,life=5.):
        u=(s.ph+t/life)%1; X=u*s.L; am=np.clip(X,0,1); sp=.05+.17*X
        P=s.src.copy(); P[:,0]+=X*s.w[0]+am*.1*np.sin(X*3-t+s.z); P[:,1]+=X*s.w[1]+np.cos(s.a)*s.q*sp+am*.09*np.sin(X*2.4-t*1.1+s.z*2)
        P[:,2]+=.5*(1-np.exp(-X/.45))+.13*X+np.sin(s.a)*s.q*sp*.75+am*.1*np.sin(X*2.8-t*1.2+s.z)
        kk=k[s.id] if isinstance(k,np.ndarray) else k
        R=s.sz*np.clip(u*25,0,1)*np.clip((1-u)*4,0,1)*kk; c=np.clip(X/s.L*2.6+s.z*.25,0,2.999); i=c.astype(int); f=(c-i)[:,None]; s.c.set(P,R,PAL[i]*(1-f)+PAL[i+1]*f)
def plume_mat(): return mat('pt',(1,1,1),.22,coat=.6,attr='col',emit=.12)
def park(M,R=4,big=True,pitch=3.5,seed=5,trees=True):
    """길로 나뉜 소규모 사업장 단지. 작은 굴뚝 끝 좌표를 돌려준다"""
    random.seed(seed); f=M['f']; ch=[]
    for i in range(-R,R+1): 
        for v in (0,1):
            c=((i+.5)*pitch,0,-.018) if v else (0,(i+.5)*pitch,-.02); s=(.95,pitch*(2*R+2),.04) if v else (pitch*(2*R+2),.95,.04)
            box(c,s,M['road'],0)
    for i in range(-R,R+1):
        for j in range(-R,R+1):
            x,y=i*pitch,j*pitch
            if big and i==0 and j==0:
                f['saw']((x,y+.45,0),2.3,1.4,.95,4); f['stack'](x-.55,y-.75,4.6,.27); f['tank'](x+.65,y-.75,.42,.75); continue
            t=random.random()
            if t<.36: f['saw']((x,y,0),2.2,2.1,random.uniform(.6,.95),random.choice((3,4))); c=(x+.8,y+.7,1.55)
            elif t<.7: f['hall'](x,y,random.uniform(1.8,2.3),random.uniform(1.6,2.2),random.uniform(.55,1.25)); c=(x-.55,y+.45,1.75)
            elif t<.88: f['hall'](x-.6,y,1.0,2.1,random.uniform(.6,1.1)); f['hall'](x+.65,y+.45,1.1,1.1,.6); f['tank'](x+.65,y-.62,.42,.6); c=(x-.5,y+.6,1.6)
            else: f['hall'](x,y+.5,2.1,1.0,.8); [f['tank'](x-.65+k*.66,y-.6,.3,.6) for k in range(3)]; c=(x+.5,y+.6,1.5)
            cyl((c[0],c[1],0),.075,c[2],M['w'],seg=20); cyl((c[0],c[1],c[2]),.09,.03,M['d'],seg=20,bevel=.004); ch.append((c[0],c[1],c[2]+.04))
            if trees:
                for k in range(3): 
                    if random.random()<.6: f['tree'](x-1.1+k*1.1+random.uniform(-.2,.2),y-1.2,random.uniform(.6,.95))
    return np.array(ch)
def studio(col='#E9E3D8',fog=(16,40)):
    g_=bpy.data.objects.get('grd')
    if g_: bpy.data.objects.remove(g_)
    G=mat('floor',lin(col),.6,fog=fog); bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=120); me=bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); return add(me,'f',G)
def route(P,n=1200):
    """모서리를 둥글린 길"""
    P=[np.array(p,float) for p in P]; out=[P[0]]; r=.55
    for i in range(1,len(P)-1):
        a=P[i]+(P[i-1]-P[i])/np.linalg.norm(P[i-1]-P[i])*r; b=P[i]+(P[i+1]-P[i])/np.linalg.norm(P[i+1]-P[i])*r
        for u in np.linspace(0,1,14): out.append((1-u)**2*a+2*u*(1-u)*P[i]+u*u*b)
    out.append(P[-1]); out=np.array(out); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(out,axis=0),axis=1))]; s=np.linspace(0,d[-1],n); return np.c_[np.interp(s,d,out[:,0]),np.interp(s,d,out[:,1])],d[-1]
def on(R,u):
    x=np.clip(u,0,1)*(len(R)-1); i=int(min(x,len(R)-2)); f=x-i; p=R[i]*(1-f)+R[i+1]*f; q=R[min(i+6,len(R)-1)]-R[max(i-6,0)]; return p,math.atan2(q[1],q[0])
def soot(c,R,m,n=80,seed=1,r=.24):
    """검은 알갱이가 뭉친 블랙카본 덩어리"""
    rr=np.random.default_rng(seed); P=[np.zeros(3)]
    while len(P)<n:
        v=rr.normal(size=3); v/=np.linalg.norm(v); base=P[rr.integers(len(P))]+v*r*1.55
        if np.linalg.norm(base)<R: P.append(base)
    bm=bmesh.new()
    for p in P: bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r*rr.uniform(.85,1.1),matrix=Matrix.Translation(Vector(p)))
    me=bpy.data.meshes.new('soot'); bm.to_mesh(me); bm.free(); return add(me,'soot',m,c)
def fragment(c,s,m,seed):
    r=np.random.default_rng(seed); bm=bmesh.new()
    for _ in range(16): 
        v=r.normal(size=3); v/=np.linalg.norm(v); bm.verts.new(Vector(v*r.uniform(.7,1.1)*np.array((1,.75,.6))*s))
    h=bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.delete(bm,geom=[g for g in h['geom_interior'] if isinstance(g,bmesh.types.BMVert)],context='VERTS')
    me=bpy.data.meshes.new('frag'); bm.to_mesh(me); bm.free(); return add(me,'frag',m,c,bevel=s*.05,smooth=False,seg=2)
def fibre(c,s,m,seed):
    r=np.random.default_rng(seed); k=r.random(4)*6; o=tube([((u-.5)*2.6*s,math.sin(u*5+k[0])*.32*s,math.sin(u*4+k[1])*.26*s) for u in np.linspace(0,1,40)],.05*s,m); o.location=c; return o
reset(); sc=setup(W,H,SPP,PC); SUN=light((60,0,-112),7.2,(1,.76,.52),ang=1.2,world=(.50,.68,1.0),ws=.40); sc.view_settings.exposure=0
cam=camera(50,.5); TR={}; BLUE=lin('#1F4FD8'); blue=mat('blue',BLUE,.3,emit=.45,coat=.5)

if SC in('p1','v1','p4','v3','p2','v2'):
    M=build(True); R=4 if SC in('p1','p2','p4') else 5; ch=park(M,R,big=SC[0]=='p',trees=SC!='v3'); pm=plume_mat()
if SC=='p1':
    pf=Puffs(ch,150,pm,sz=.034); BP=Plume(pm,(-.55,-.75,4.65),1,3)
    box((-.55,-1.2,2.55),(.34,.24,.34),blue,.03); rg=[tube([(math.cos(i/64*6.2832),math.sin(i/64*6.2832),0) for i in range(65)],.03,blue) for _ in range(3)]
    TR={'tms':lambda t:(-.55,-.75,3.6),'gap':lambda t:(3.5*1,-3.5*1,1.6)}; lag=np.clip(np.linalg.norm(ch[:,:2],axis=1)/14,0,1)
    def frame(t):
        k=np.array([ss(t,1.6+l*1.4,2.8+l*1.4) for l in lag]); pf.set(t+6,k)
        for i,o in enumerate(rg):
            u=(t*.45+i/3)%1; s=.42+.75*u; o.location=(-.55,-.75,3.6); o.scale=(s,s,1); o.data.bevel_depth=.034*(1-u)
        e=ss(t,.2,4.6); aim(cam,mix((-3.4,-9.2,5.6),(-6.2,-17.5,11.6),e),mix((-.1,-.4,2.75),(.4,-.6,1.0),e),(0,-1,2.4)); cam.data.dof.aperture_fstop=.5+.6*e
if SC=='v1':
    pf=Puffs(ch,50,pm,sz=.03)
    def frame(t):
        pf.set(t+6,.9); e=ss(t,-.6,5.4); aim(cam,mix((-3.5,-12.5,5.2),(-9.5,-19.5,14.6),e),mix((.8,-1,1.2),(.6,-.2,.2),e),(0,-2,.6)); cam.data.dof.aperture_fstop=.55+.4*e
if SC in('p2','v2'):
    P=3.5; h=P/2
    if SC=='p2': RT,LEN=route([(-3*P-h-2,-h),(2*P+h,-h),(2*P+h,P)])
    else: RT,LEN=route([(-P-h,-2*P-.6),(-P-h,P+h),(h,P+h),(h,-h),(P+h,-h),(P+h,-2*P-1)])
    if SC=='p2': TR['van']=lambda t:(v.location.x,v.location.y,1.35)
    v=van(M); v.scale=(1.0,)*3 if SC=='p2' else (1.35,)*3; N=int(LEN/(.30 if SC=='p2' else .15)); U=np.linspace(0,1,N); PT=np.array([on(RT,u)[0] for u in U])
    g=lambda c,s,am: am*np.exp(-((U-c)/s)**2)
    val=(.10+g(.42,.055,.62)+g(.60,.04,.95)+g(.25,.04,.35)+.04*np.sin(U*90)) if SC=='p2' else (.09+g(.24,.035,.8)+g(.50,.04,1.)+g(.74,.035,.85)+g(.62,.02,.3)+.025*np.sin(U*150))
    bm_=mat('bar',(1,1,1),.35,coat=.4,attr='col',emit=.08); B=Bars(PT,.17 if SC=='p2' else .13,bm_); C=heat(val); pf=Puffs(ch,40,pm,sz=.026)
    if SC=='p2':
        rr=np.random.default_rng(3); n=1500; Z=rr.random((n,3)); sz=rr.lognormal(-.3,.5,n)*.017; hz=Cloud(n,pm); cc=PAL[rr.integers(0,3,n)]
    def frame(t):
        u=(.24+.52*seg(t,-.3,6.6)) if SC=='p2' else ss(t,-.9,5.6)*.93; q,an=on(RT,u); v.location=(q[0],q[1],0); v.rotation_euler=(0,0,an); pf.set(t+6,.8)
        back=.72/LEN if SC=='p2' else .8/LEN; g=np.array([eo(u-x,back,back+.035) for x in U]); B.set(val*g*(1.55 if SC=='p2' else 2.3),C)
        if SC=='p2':
            X=np.empty((n,3)); X[:,0]=q[0]+(Z[:,0]*9-3.2-t*.5)%9-3.2; X[:,1]=q[1]-1.3+Z[:,1]*3.4+.15*np.sin(t+Z[:,2]*9); X[:,2]=.35+Z[:,2]*2.1+.1*np.sin(t*1.3+Z[:,0]*20)
            I=np.array((q[0]-.02,q[1],1.15)); d=X-I; r=np.linalg.norm(d,axis=1); w=np.clip(1-r/1.5,0,1)**1.4; X=X-d*w[:,None]*.85; hz.set(X,sz*np.clip(r/.25,0,1),cc)
            aim(cam,(q[0]+4.9-.10*t,q[1]-.62+.05*t,3.05-.05*t),(q[0]-1.5,q[1]+.1,.42),(q[0]+.3,q[1],.7)); cam.data.lens=42; cam.data.dof.aperture_fstop=.5
        else:
            e=ss(t,0,5.5); an2=-1.95+.16*e; aim(cam,(1+19*math.cos(an2),19*math.sin(an2),16.5-1.5*e),(.2,-.4,.2),(1,-2,.5)); cam.data.dof.aperture_fstop=1.0
if SC=='v3':
    st=.62; G=np.array([(x,y) for x in np.arange(-12,12.1,st) for y in np.arange(-12,14,st)]); HS=[(-5.2,-1.9,1.0),(1.7,4.6,.95),(5.4,-3.6,1.05)]
    val=sum(k*np.exp(-((G[:,0]-x)**2+(G[:,1]-y)**2)/2.6) for x,y,k in HS); keep=val>.045; G=G[keep]; val=val[keep]; B=Bars(G,st*.80,mat('bar',(1,1,1),.35,coat=.4,attr='col',emit=.08)); C=heat(val*.95)
    ow=np.array([min(range(3),key=lambda k:(g[0]-HS[k][0])**2+(g[1]-HS[k][1])**2) for g in G])
    for k,(x,y,_) in enumerate(HS): TR[f'h{k+1}']=(lambda x,y:lambda t:(x,y,3.35))(x,y)
    rg=[tube([(x+2.15*math.cos(i/90*6.2832),y+2.15*math.sin(i/90*6.2832),.06) for i in range(91)],.045,blue) for x,y,_ in HS]
    def frame(t):
        g=np.array([eo(t,.7+.45*k,2.1+.45*k) for k in ow]); B.set(val*3.1*g,C)
        for k,o in enumerate(rg): e=ss(t,1.9+.4*k,2.9+.4*k); o.hide_render=e<=0; o.data.bevel_factor_end=e
        e=ss(t,-.4,5.4); an=-1.9+.14*e; aim(cam,(.4+20.5*math.cos(an),20.5*math.sin(an),14.5+.5*e),(.4,-.2,.7),(0,-1,1)); cam.data.dof.aperture_fstop=.9
if SC=='p4':
    s0=np.array((7.8,4.2)); si=int(np.argmin(np.linalg.norm(ch[:,:2]-s0,axis=1))); src=ch[si]; pf=Puffs(ch,40,pm,sz=.024)
    big=Plume(pm,src+np.array((0,0,.02)),17000,5,.8)
    # 바람을 따라 왼쪽 아래로 흐르게 돌려 놓는다
    def fl(t,k):
        P_,R_,C_=big.at(t+5); d=P_-src; d*=.82; c,s=math.cos(math.radians(200)),math.sin(math.radians(200)); x=d[:,0]*c-d[:,1]*s; y=d[:,0]*s+d[:,1]*c; big.c.set(np.c_[x+src[0],y+src[1],d[:,2]*.42+src[2]],R_*1.05*k,C_)
    van_=van(M); van_.scale=(1.3,)*3; van_.location=(-5.25,-3.9,0); van_.rotation_euler=(0,0,1.57)
    fx=(-1.75,-5.25); box((fx[0],fx[1],0),(.8,.7,.85),M['w'],.04); box((fx[0],fx[1],.85),(.88,.78,.06),blue,.02); cyl((fx[0],fx[1],.9),.03,1.0,M['steel']); cyl((fx[0],fx[1],1.85),.09,.1,M['w'])
    SN=[(-8.7,1.75),(-1.75,1.75),(1.75,-1.75),(5.25,-5.25)]
    for x,y in SN: cyl((x,y,0),.035,1.25,M['g']); box((x,y,1.2),(.26,.2,.3),blue,.04)
    A=[(-5.25,-3.9,1.55),(fx[0],fx[1],2.0)]+[(x,y,1.5) for x,y in SN]; L=[]
    for k,q in enumerate(A):
        q=np.array(q); e=src+np.array((0,0,.05)); pts=[]
        for u in np.linspace(0,1,70): p=q*(1-u)+e*u; p[2]+=math.sin(u*math.pi)*(.5+.10*np.linalg.norm(e-q)); pts.append(p)
        L.append(tube(pts,.04,blue))
    rg=[tube([(math.cos(i/64*6.2832),math.sin(i/64*6.2832),0) for i in range(65)],.05,blue) for _ in range(3)]
    TR={'src':lambda t:tuple(src+np.array((0,0,.35))),'hot':lambda t:(1.2,2.0,3.2)}
    def frame(t):
        pf.set(t+6,.5); fl(t,1-.45*ss(t,2.2,4))
        for i,o in enumerate(L): e=ss(t,1.3+.14*i,3.5+.14*i); o.hide_render=e<=.001; o.data.bevel_factor_end=e
        for i,o in enumerate(rg):
            u=(t-3.6)*.5-i/3; o.hide_render=u<=0; u%=1; s=.3+1.5*u; o.location=(src[0],src[1],src[2]+.02); o.scale=(s,s,1); o.data.bevel_depth=.05*(1-u)
        e=ss(t,-.4,5.8); aim(cam,mix((-6.8,-20.5,12.6),(-3.6,-18.4,12.8),e),mix((-.2,.2,.8),(1.0,.9,1.0),e),mix((-1,-3,1),src,e)); cam.data.dof.aperture_fstop=.9
if SC=='p3':
    M=build(True); studio(); pm=plume_mat(); NZ=[5.35-.5*i for i in range(10)]; rr=np.random.default_rng(2)
    for i,z in enumerate(NZ):
        cyl((0,0,z),1.5-.02*i,.07,M['w'],seg=96,bevel=.02); cyl((0,0,z-.012),1.52-.02*i,.022,blue if False else M['g'],seg=96,bevel=.004)
    for k in range(3): an=k/3*6.283+.5; cyl((1.62*math.cos(an),1.62*math.sin(an),0),.045,6.5,M['steel'])
    cyl((0,0,0),1.95,.22,M['w'],seg=96,bevel=.05); cyl((0,0,.22),1.6,.06,M['g'],seg=96)
    for z in (6.25,): tube([(1.62*math.cos(i/80*6.2832),1.62*math.sin(i/80*6.2832),z) for i in range(81)],.05,M['steel'])
    cyl((0,0,6.45),.38,1.0,M['steel'],r2=1.0,seg=80,bevel=.01); cyl((0,0,7.4),1.0,3.5,M['w'],seg=80)
    n=3000; cl=rr.choice(10,n,p=np.array([4,5,7,9,11,13,14,14,12,11])/100); T0=rr.random(n)*4.6-1.6; ra=1.32*np.sqrt(rr.random(n)); th=rr.random(n)*6.283; RR=(.105-.0088*cl)*rr.uniform(.85,1.12,n); c=Cloud(n,pm); cc=PAL[np.clip((cl/9*2.6+rr.normal(size=n)*.25),0,2.99).astype(int)]
    TR={'big':lambda t:(1.6,-.3,5.45),'small':lambda t:(1.45,-.3,.9)}
    def frame(t):
        u=np.maximum(t-T0,0); z=7.2-(1.5*u+1.6*u*u); land=np.array(NZ)[cl]+.07+RR; zz=np.maximum(z,land); sp=np.clip((7.0-zz)/1.6,0,1); r=ra*(.18+.82*sp); P_=np.c_[r*np.cos(th),r*np.sin(th),zz]; c.set(P_,RR*(t>T0),cc)
        e=ss(t,-.4,5.6); an=-1.75+.35*e; aim(cam,(16.2*math.cos(an),16.2*math.sin(an),mix((7.0,),(5.4,),e)[0]),(.0,0,mix((4.0,),(3.55,),e)[0]),(0,-1.2,3.6)); cam.data.lens=46; cam.data.dof.aperture_fstop=.7
if SC=='p5':
    M=build(True); studio(); f=M['f']; pm=plume_mat(); Z=[.25,2.55,4.85]; S=2.0
    for z in Z: box((0,0,z),(4.4,4.4,.16),M['w'],.06)
    e0=[o for o in bpy.data.objects]; random.seed(2)
    f['saw']((-1.0,.9,0),1.7,1.5,.7,3); f['hall'](1.1,1.1,1.5,1.3,.8); f['stack'](-1.6,-.35,2.0,.13); f['tank'](1.35,-.55,.36,.55); box((0,-1.35,0),(4.3,.6,.012),M['road'],0); [f['tree'](-1.8+k*.45,-.85,.7) for k in range(9)]
    for o in bpy.data.objects:
        if o not in e0 and o.parent is None: o.location.z+=Z[0]+.16
    vv=van(M); vv.scale=(.95,)*3
    pf=Puffs([(-1.6,-.35,Z[0]+2.2)],700,pm,sz=.026,L=2.4)
    rr=np.random.default_rng(5); gx=np.array([(-1.75+i*.5,-1.75+j*.5) for i in range(8) for j in range(8)]); hb=np.array([.12+1.0*math.exp(-((x-.5)**2+(y-.3)**2)/1.5)+.12*rr.random() for x,y in gx]); B1=Bars(gx,.34,mat('bar',(1,1,1),.35,coat=.4,attr='col',emit=.08),Z[1]+.16)
    hx=np.array([(-1.88+i*.268,-1.88+j*.268) for i in range(15) for j in range(15)]); hv=np.array([math.exp(-((x-.6)**2+(y-.5)**2)/.9)+.6*math.exp(-((x+1.0)**2+(y+.8)**2)/.5) for x,y in hx]); B2=Bars(hx,.235,bpy.data.materials['bar'],Z[2]+.16)
    n=900; q=rr.random((n,3)); up=Cloud(n,mat('up',BLUE,.3,emit=.6,attr='col',coat=.3)); bc=np.tile(np.array(BLUE),(n,1)); TR={'l1':lambda t:(-2.2,-2.2,Z[0]+.1),'l2':lambda t:(-2.2,-2.2,Z[1]+.1),'l3':lambda t:(-2.2,-2.2,Z[2]+.1)}
    # 결과가 나가는 선
    OG=[tube([(2.2+u*2.5,1.2-k*1.6-u*.3,Z[2]+.08-u*u*(.15+k*.75)) for u in np.linspace(0,1,40)],.035,blue) for k in range(3)]
    for k in range(3): TR[f'o{k+1}']=(lambda k:lambda t:(4.7,.9-k*1.6,Z[2]-.07-k*.75))(k)
    def frame(t):
        vv.location=(-2+.55*t,-1.35,Z[0]+.175); pf.set(t+5); g=eo(t,.8,2.4); B1.set(hb*g*1.15,heat(hb*.9)); g2=np.array([eo(t,1.8+.05*(i//15),2.8+.05*(i//15)) for i in range(225)]); B2.set(.02+hv*.22*g2,np.array([mix(lin('#EDE8DE'),c,p) for c,p in zip(heat(.08+hv*.92),g2)]))
        zz=(q[:,2]+t*.28)%1; z=Z[0]+.4+zz*(Z[2]-Z[0]-.3); s=1.95; edge=(q[:,0]*4).astype(int); w=(q[:,0]*4)%1*2*s-s; x=np.where(edge%2==0,w,np.where(edge==1,s,-s)); y=np.where(edge%2==1,w,np.where(edge==0,-s,s)); up.set(np.c_[x,y,z],.024*(.6+q[:,1])*np.clip(np.sin(zz*3.14)*3,0,1),bc)
        for k,o in enumerate(OG): e=ss(t,2.8+.25*k,4.0+.25*k); o.hide_render=e<=.001; o.data.bevel_factor_end=e
        e=ss(t,-.4,5.6); an=-2.12+.14*e; aim(cam,(.6+15*math.cos(an),15*math.sin(an),8.6),(.75,0,2.95),(-.5,-1.5,3)); cam.data.dof.aperture_fstop=.9
if SC=='v4':
    M=build(True); random.seed(11); f=M['f']; pm=plume_mat(); f['hall'](0,1.0,4.6,3.2,1.7); f['saw']((-5.2,1.2,0),4.0,3.0,1.2,4); f['hall'](5.4,1.6,3.4,2.8,1.1); f['tank'](3.6,-1.7,.5,.9); f['tank'](4.8,-1.7,.5,.9)
    SRC=[(-.9,.7,2.62),(0,.7,2.75),(.9,.7,2.62)]
    for x,y,z in SRC: cyl((x,y,1.7),.17,z-1.74,M['w']); cyl((x,y,z-.06),.2,.05,M['g'])
    for i in range(-6,7):
        for j in range(1,7): f['hall'](i*4.3+random.uniform(-.2,.2),2.2+j*4.2,random.uniform(2.4,3.3),random.uniform(2,3),random.uniform(.7,1.9))
    box((0,-3.0,-.02),(90,1.4,.04),M['road'],0); [f['tree'](-9+k*.95,-2.05,1) for k in range(20)]; vv=van(M); vv.scale=(1.35,)*3
    ps_=[Plume(pm,s,9000,20+i,.85) for i,s in enumerate(SRC)]; d,ps=drone(M); d.scale=(1.35,)*3
    rr=np.random.default_rng(4); n=170; q=rr.normal(size=(n,3)); q/=np.linalg.norm(q,axis=1)[:,None]; q*=.135*rr.random(n)[:,None]**.4; ins=Cloud(n,pm); ic=PAL[rr.integers(0,3,n)]
    pos=lambda t:np.array((2.3+3.5*(1-ss(t,-.6,1.9)),-1.15-1.0*(1-ss(t,-.6,1.9)),5.35+1.5*(1-ss(t,-.6,1.9))+.05*math.sin(t*1.8))); TR={'dr':lambda t:tuple(pos(t)+np.array((0,0,.55))),'fl':lambda t:tuple(pos(t)+np.array((.2,0,-1.16)))}
    def frame(t):
        for p in ps_:
            P_,R_,C_=p.at(t+4); D=P_-p.src; D*=np.array((.60,.40,.95)); D[:,1]+=.12*D[:,0]; D[:,2]+=.35*D[:,0]; p.c.set(p.src+D,R_*.86,C_)
        o=pos(t); d.location=o; d.rotation_euler=(.03*math.sin(t*1.3),-.1*(1-ss(t,-.6,1.9)),-.45)
        for i,p in enumerate(ps): p.rotation_euler[2]=t*(47 if i%2 else -43)+i
        k=np.clip((t-1.9)/2.4*n-np.arange(n),0,1); an=t*.6; Q=np.c_[q[:,0]*np.cos(an)-q[:,1]*np.sin(an),q[:,0]*np.sin(an)+q[:,1]*np.cos(an),q[:,2]]*1.35; ins.set(o+np.array((0,0,-1.161))+Q,.02*k,ic)
        vv.location=(-4.5+.9*t,-3.0,0); e=ss(t,-.2,5.4); aim(cam,mix((-2.2,-12.6,6.4),(.6,-8.8,6.0),e),mix((1.0,.2,3.5),(1.75,.1,4.5),e),mix((2.3,-1.1,4.6),(2.3,-1.15,4.6),e)); cam.data.dof.aperture_fstop=.55
if SC=='v5':
    M=build(True); studio(); f=M['f']; V=[(0,1,[1,.78,.16,.1,.14,.08]),(0,2,[.74,.12,1,.14,.1,.15]),(0,3,[1,.14,.1,.7,.12,.09])]; gm=mat('gnd',lin('#3A4653'),.35,coat=.4); PX=[-4.1,0,4.1]; BB=[]; bc=mat('bar',(1,1,1),.3,coat=.5,attr='col',emit=.10)
    for k,x in enumerate(PX):
        box((x,0,0),(3.5,3.6,.5),M['w'],.08); e0=set(bpy.data.objects); random.seed(k)
        if k==0: f['hall'](x-.75,.85,1.5,1.5,.95); [f['tank'](x+.45+.72*(i%2),.5+.75*(i//2),.27,.7) for i in range(4)]
        elif k==1: f['saw']((x-.35,.85,0),2.2,1.5,.85,3); f['hall'](x+1.2,.85,.7,1.4,.6)
        else: f['hall'](x-.6,.85,1.8,1.5,.8); f['hall'](x+.95,1.1,.9,1.0,1.1); cyl((x+.95,.3,0),.09,1.5,M['w'])
        for o in bpy.data.objects:
            if o not in e0 and o.parent is None: o.location.z+=.5
        pts=[(x-1.36+q*.52+s*.21,-1.05) for q in range(6) for s in (0,1)]; b=Bars(pts,.185,bc,.5); hh=np.repeat(V[k][2],2); col=np.array([lin('#3A4653') if i%2==0 else BLUE for i in range(12)]); lo=hh<.3; col[lo]=np.array([lin('#A9AEB3') if i%2==0 else lin('#A9BCE8') for i in range(12)])[lo]; BB.append((b,hh,col)); TR[f'c{k+1}']=(lambda x:lambda t:(x,-1.05,3.45))(x); TR[f'n{k+1}']=(lambda x:lambda t:(x,-1.85,.0))(x)
    def frame(t):
        for k,(b,hh,col) in enumerate(BB): b.set(2.15*hh*np.array([eo(t,.5+k*.25+i//2*.06+(i%2)*.7,1.5+k*.25+i//2*.06+(i%2)*.7) for i in range(12)]),col)
        e=ss(t,-.4,5.4); aim(cam,(-.9+1.6*e,-17.6,8.4),(0,0,1.45),(0,-1,1.6)); cam.data.lens=50; cam.data.dof.aperture_fstop=1.0
if SC[0]=='b':
    ink=mat('ink',lin('#15171B'),.38,coat=.5,fog=None); gls=mat('gls',(.86,.91,.97),.0,trans=1,fog=None,ior=1.18); glo=mat('glo',lin('#FFC27A'),.0,trans=1,fog=None,ior=1.18); amb=mat('amb',lin('#F58A2B'),.35,coat=.6,emit=.12); wh=mat('wh',lin('#F1EEE8'),.45,coat=.3); ray=mat('ray',lin('#FFB45C'),.4,emit=2.2)
    sc.cycles.transmission_bounces=8; sc.cycles.transparent_max_bounces=12
def big_ball(c,R,m): o=ball(c,R,m,sub=6); o.visible_shadow=False; return o
if SC=='b1':
    studio(); big_ball((0,0,2.3),1.7,gls); s=soot((0,0,2.3),.62,ink,85,1,.17); RY=[]
    for y in (-.3,.35):
        for z in (-1.15,-.45,.2,.85,1.5): RY.append((z,y,tube([(-11,y,2.3+z),(11,y,2.3+z)] if abs(z)>.6 else [(-11,y,2.3+z),(-.45,y,2.3+z)],.032,ray)))
    TR={'core':lambda t:(.35,-.5,2.0)}
    def frame(t):
        for i,(z,y,o) in enumerate(RY): e=eo(t,.7+i*.05,2.6+i*.05); o.hide_render=e<=0; o.data.bevel_factor_end=e
        s.rotation_euler=(0,0,.25*t); e=ss(t,-.4,5.4); an=-1.75+.3*e; aim(cam,(10.8*math.cos(an),10.8*math.sin(an),3.7),(0,0,2.2),(0,-.6,2.3)); cam.data.dof.aperture_fstop=.55
if SC=='b2':
    studio(); r=np.random.default_rng(7); idx=set(r.choice([i for i in range(100) if i!=44],20,replace=False).tolist())|{44}; assert len(idx)==21
    s1=soot((0,0,-50),.17,ink,40,2,.062).data; s3=[soot((0,0,-50),.125,ink,22,5+i,.05).data for i in range(3)]; g1=big_ball((0,0,-50),.42,gls).data; g2=big_ball((0,0,-50),.42,glo).data
    def inst(me,c,rz=0): o=bpy.data.objects.new('i',me); sc.collection.objects.link(o); o.location=c; o.rotation_euler=(0,0,rz); o.visible_shadow=me not in(g1,g2); return o
    F=None
    for i in range(100):
        x,y=(i%10-4.5)*1.02,(i//10-4.5)*1.02; m=i in idx; inst(g2 if m else g1,(x,y,.44))
        if m:
            for k in range(3): an=k*2.094+i; inst(s3[k],(x+.18*math.cos(an),y+.18*math.sin(an),.44+.07*(k-1)),i)
        else: inst(s1,(x,y,.44),i)
        if i==44: F=(x,y,.44)
    TR={'one':lambda t:(F[0],F[1],.9)}
    def frame(t):
        e=ss(t,.3,3.6); aim(cam,mix((F[0]-.6,F[1]-2.6,1.75),(-1.6,-15.2,14.6),e),mix(F,(.1,-1.75,.0),e),mix(F,(0,-.5,.4),e)); cam.data.dof.aperture_fstop=.12+1.0*e
if SC=='b3':
    studio(); X=(-2.1,2.1); big_ball((X[0],0,5.35),.95,gls); big_ball((X[1],0,5.35),.95,glo); soot((X[0],0,5.35),.5,ink,85,3,.12); [soot((X[1]+.42*math.cos(k*2.094+.5),.42*math.sin(k*2.094+.5)*.6,5.35+.42*math.sin(k*2.094+.5)*.8),.24,ink,36,9+k,.09) for k in range(3)]
    b1=box((X[0],0,0),(1.5,1.5,1),wh,.05); b2=box((X[1],0,0),(1.5,1.5,1),amb,.05); RY=[tube([(x+dx,-.1,11),(x+dx,-.1,5.6 if abs(dx)<.4 else 4.0)],.026,ray) for x in X for dx in (-.7,-.35,0,.35,.7)]
    TR={'b1':lambda t:(X[0],-.75,2.0*eo(t,1.2,2.6)+.05),'b2':lambda t:(X[1],-.75,3.62*eo(t,1.2,3.0)+.05),'n1':lambda t:(X[0],-1.2,0),'n2':lambda t:(X[1],-1.2,0)}
    def frame(t):
        h=max(.02,2.0*eo(t,1.2,2.6)); b1.scale=(1,1,h); h=max(.02,3.62*eo(t,1.2,3.0)); b2.scale=(1,1,h)
        for i,o in enumerate(RY): e=eo(t,.3+(i%5)*.05,1.3+(i%5)*.05); o.data.bevel_factor_end=max(e,.001)
        e=ss(t,-.4,5.4); aim(cam,(-1.6+2.4*e,-14.6,5.0),(0,0,3.15),(0,-.7,3.2)); cam.data.dof.aperture_fstop=.9
if SC=='b4':
    LA=[[[70,-160],[71,-128],[68,-95],[60,-94],[52,-80],[62,-76],[58,-62],[47,-56],[44,-66],[35,-76],[25,-80],[30,-90],[22,-98],[16,-88],[8,-80],[18,-104],[32,-116],[42,-124],[56,-132],[60,-148],[56,-162],[65,-166]],[[11,-74],[8,-60],[0,-50],[-7,-35],[-22,-41],[-34,-54],[-45,-66],[-54,-69],[-40,-73],[-18,-71],[-5,-81]],[[36,-6],[37,10],[31,24],[30,33],[12,43],[11,51],[-4,40],[-20,35],[-34,24],[-33,18],[-15,12],[4,9],[5,-6],[14,-17],[28,-12]],[[37,-8],[44,-1],[50,2],[57,10],[62,6],[71,26],[68,60],[76,104],[70,150],[66,-172+360],[60,162],[54,138],[40,124],[30,121],[21,108],[9,105],[21,90],[8,78],[24,67],[28,50],[14,44],[30,34],[36,30],[40,20],[44,9]],[[82,-35],[76,-20],[66,-36],[60,-44],[70,-54],[78,-70]],[[-12,132],[-12,142],[-26,153],[-38,147],[-34,135],[-34,116],[-22,114]]]
    def inside(la,lo,P):
        c=False; j=len(P)-1
        for i in range(len(P)):
            if (P[i][0]>la)!=(P[j][0]>la) and lo<(P[j][1]-P[i][1])*(la-P[i][0])/(P[j][0]-P[i][0])+P[i][1]: c=not c
            j=i
        return c
    studio(); RG=2.55; C0=np.array((0,0,3.0)); sph=ball(tuple(C0),RG,mat('sea',lin('#DCE1E6'),.35,coat=.5,fog=None),sub=6); n=26000; i=np.arange(n); la=np.degrees(np.arcsin(1-2*(i+.5)/n)); lo=(i*137.50776)%360-180
    ok=np.array([any(inside(a_,o_,P) or inside(a_,o_+360,P) for P in LA) for a_,o_ in zip(la,lo)]); la,lo=la[ok],lo[ok]
    def xyz(la,lo,r,rot): la=np.radians(la); lo=np.radians(lo+rot); return np.c_[r*np.cos(la)*np.sin(lo),-r*np.cos(la)*np.cos(lo),r*np.sin(la)]
    land=Cloud(len(la),mat('land',(1,1,1),.5,attr='col',fog=None)); lc=np.tile(np.array(lin('#5C6A78')),(len(la),1)); FR=[[40,-120],[54,-112],[-8,-58],[-14,-50],[4,22],[-12,24],[60,-105],[-20,-60]]; rr=np.random.default_rng(1); m=1100; fk=np.repeat(np.arange(8),m); fa=np.array(FR,float)[fk]; ph=rr.random(len(fk)); dv=rr.normal(size=(len(fk),2)); sm=Cloud(len(fk),plume_mat()); sr=rr.lognormal(-.2,.5,len(fk))*.026; TL=np.array(Matrix.Rotation(math.radians(-14),3,'Y')@Matrix.Rotation(math.radians(8),3,'X'))
    tube([(1.9*math.cos(q/60*6.283),1.9*math.sin(q/60*6.283),.02) for q in range(61)],.02,wh)
    def frame(t):
        rot=86-t*3.6; P_=xyz(la,lo,RG+.012,rot)@TL.T+C0; land.set(P_,np.full(len(la),.040),lc); g=ss(t,1.0,3.2); u=(ph+t*.13)%1; sp=2+13*u; A_=fa[:,0]+dv[:,0]*sp*.45; O_=fa[:,1]+dv[:,1]*sp*.5+u*16; Q=xyz(A_,O_,1,rot)*(RG+.05+.42*u+.05*np.abs(dv[:,:1])) if False else xyz(A_,O_,1,rot)*(RG+.05+.26*u)[:,None]; sm.set(Q@TL.T+C0,sr*np.clip(u*12,0,1)*np.clip((1-u)*3,0,1)*g,PAL[np.clip(u*2.9,0,2).astype(int)])
        e=ss(t,-.4,5.8); aim(cam,(-1.5+1.2*e,-11.6+.5*e,4.4),(0,0,2.9),(0,-2.4,3.2)); cam.data.dof.aperture_fstop=.8
if SC[0]=='a' and SC!='a4': mp=mat('mp',lin('#F4662B'),.35,coat=.5,emit=.10,fog=None); mp2=mat('mp2',lin('#FFA04A'),.35,coat=.5,emit=.10,fog=None)
if SC in('a1','a3'):
    M=build(True); random.seed(8); win=mat('win',lin('#2A3A48'),.15,coat=.6)
    lit=win.node_tree; EM=[x for x in lit.nodes if x.type=='BSDF_PRINCIPLED'][0]; EM.inputs['Emission Color'].default_value=(1,.62,.28,1)
    for i in range(-9,10):
        for j in range(0,9):
            x,y=i*2.5+random.uniform(-.25,.25),j*2.7+random.uniform(-.2,.2); w,dp=random.uniform(1.2,1.85),random.uniform(1.2,1.8); h=random.uniform(1.6,4.4)+(random.random()<.22)*2.6
            box((x,y,0),(w,dp,h),M['w'],.04); box((x,y,h),(w*.6,dp*.6,.22),M['g'],.02); z=.45
            if j<6:
                while z<h-.2:
                    if random.random()<.88: box((x-w*random.uniform(0,.08),y-dp/2-.004,z),(w*random.uniform(.55,.8),.03,.13),win,0); box((x-w/2-.004,y,z),(.03,dp*.72,.13),win,0)
                    z+=.34
    for k in range(28): M['f']['tree'](-14+k*1.02,-1.6,1.1)
    rr=np.random.default_rng(6); OB=[]; n=78 if SC=='a1' else 84
    for k in range(n):
        s=rr.uniform(.08,.21)*(1.0 if SC=='a1' else .85); c=(rr.uniform(-6.5,6.5),rr.uniform(-7.5,1.5),rr.uniform(1.6,8.0) if SC=='a1' else rr.uniform(1.0,6.2)); m=mp if k%3 else mp2; q=k%3
        o=fragment(c,s,m,k) if q==0 else fibre(c,s*1.7,m,k) if q==1 else ball(c,s*.62,m,sub=4); OB.append((o,np.array(c),rr.random(6)*6.28,s))
    if SC=='a1': F=np.array((1.15,-6.0,5.35)); o=fragment(tuple(F),.42,mp,99); OB.append((o,F,np.array((0.,1,2,0,0,0)),.4)); TR={'mp':lambda t:(1.15+.12*math.sin(t*.7),-6,5.35+.1*math.sin(t*.9))}
    DAY=[np.array(BG),np.array(TOP)]; NI=[np.array(lin('#5A6C8C')),np.array(lin('#26385C'))]
    def frame(t):
        for k,(o,c,p,s) in enumerate(OB):
            o.location=c+np.array((.12*math.sin(t*.7+p[0])+(0 if k==n else .10*t),.1*math.sin(t*.6+p[1]),.1*math.sin(t*.9+p[2]))); o.rotation_euler=(p[3]+t*.3,p[4]+t*.22,p[5]+t*.26)
            if SC=='a3': g=1 if k<52 else ss(t,2.4+(k-52)*.05,3.0+(k-52)*.05); o.scale=(max(g,.001),)*3
        e=ss(t,-.4,5.6)
        if SC=='a1': aim(cam,(-.8+.7*e,-13.2+.6*e,5.6),(0,-1,4.3),(1.1,-6,5.3)); cam.data.dof.aperture_fstop=.42
        else:
            q=ss(t,1.3,3.4); b0,b1=mix(DAY[0],NI[0],q),mix(DAY[1],NI[1],q); WBG[0].default_value=(*b0,1); WBG[1].default_value=(*b1,1); WBG[2].inputs[0].default_value=(*mix((.5,.68,1),(.22,.38,.95),q),1); WBG[2].inputs[1].default_value=.40+.18*q
            for f_ in FOGS: f_.inputs['Color'].default_value=(*b0,1)
            SUN.data.energy=7.2*(1-ss(t,1.3,2.9)); SUN.data.color=tuple(mix((1,.76,.52),(1,.42,.18),ss(t,1.0,2.6))); SUN.rotation_euler=(math.radians(60+24*ss(t,.6,3)),0,math.radians(-112)); EM.inputs['Emission Strength'].default_value=2.0*ss(t,2.2,3.6)
            for m_ in (mp,mp2): [x for x in m_.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Emission Strength'].default_value=.10+.75*q
            aim(cam,(-.8+1.2*e,-13.6,4.6),(0,-1,3.5),(0,-3.4,3.4)); cam.data.dof.aperture_fstop=.55
if SC=='a2':
    M=build(True); studio(); cyl((0,0,0),2.3,.22,M['w'],seg=120,bevel=.06); cyl((0,0,.22),1.7,.05,M['g'],seg=120,bevel=.01); fr=fragment((0,0,2.15),.88,mp,4); FE=[x for x in mp.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0]
    tur=empty((0,1.55,6.1)); tur.rotation_euler=(0,0,0); OBJ=[]
    cyl((0,1.55,6.0),2.35,.32,M['w'],seg=120,bevel=.06); cyl((0,1.55,6.32),1.2,4,M['w'],seg=100)
    for k in range(3):
        an=-math.pi/2+k*2.094; e_=empty((1.55*math.cos(an),1.55*math.sin(an),0)); e_.parent=tur; cyl((0,0,-1.15),.46,1.15,M['steel'],parent=e_,seg=80); cyl((0,0,-1.75),.24,.62,M['w'],r2=.46,parent=e_,seg=80); cyl((0,0,-1.0),.475,.14,[blue,amb_:=mat('amb2',lin('#F58A2B'),.4),M['d']][k],parent=e_,seg=80,bevel=.01); cyl((0,0,-1.8),.17,.07,M['gl'],parent=e_,seg=60); OBJ.append(e_)
    beam=cyl((0,0,3.0),.045,1.35,blue,seg=24,bevel=0); cone=cyl((0,0,2.7),.35,1.65,mat('cone',lin('#FFB45C'),.5,emit=1.2),r2=.14,seg=60,bevel=0); cm=cone.data.materials[0]; [x for x in cm.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Alpha'].default_value=.16
    grid=[tube([(-1.15,-1.0,z),(1.15,-1.0,z)],.012,blue) for z in (0,)]
    def frame(t):
        r=2.094*(ss(t,1.75,2.35)+ss(t,3.55,4.15)); tur.rotation_euler=(0,0,-r); fr.rotation_euler=(.25*math.sin(t*.4),.1,.35*t); a_=ss(t,.4,.8)*(1-ss(t,1.5,1.8)); cone.hide_render=a_<=.01; cone.scale=(max(a_,.01),max(a_,.01),1); FE.inputs['Emission Strength'].default_value=.10+.75*a_
        b_=ss(t,2.35,2.6)*(1-ss(t,3.3,3.6)); beam.hide_render=b_<=.01; beam.scale=(max(b_,.01),max(b_,.01),1); c_=t>4.1; grid[0].hide_render=not c_; grid[0].location=(0,0,1.4+1.5*((t-4.1)*.9%1))
        e=ss(t,-.4,5.6); an=-1.72+.28*e; aim(cam,(11.2*math.cos(an),11.2*math.sin(an),3.6),(0,.1,3.0),(0,-.5,2.3)); cam.data.dof.aperture_fstop=.6
if SC=='a4':
    studio(); s=.38; N=230; mu,sg=math.log(2.5)+.185,.730; e0=math.log(2.5)-7*.231; Phi=lambda x:.5*(1+math.erf((x-mu)/sg/1.41421)); cnt=[round(N*(Phi(e0+(k+1)*.231)-Phi(e0+k*.231))) for k in range(17)]; PT=[]; Bn=[]
    for k,c_ in enumerate(cnt):
        for q in range(c_): PT.append(((k-8)*s,0,.21+(q//2)*s*.80)); PT[-1]=(PT[-1][0],(-.19 if q%2 else .19),PT[-1][2]); Bn.append(k)
    PT=np.array(PT); Bn=np.array(Bn); rr=np.random.default_rng(2); cl=Cloud(len(PT),mat('gl',(1,1,1),.25,coat=.8,attr='col',emit=.08)); RR=.055+.0085*Bn; A1,A2,A3=lin('#FFB552'),lin('#F4622B'),lin('#9AA1A8'); CC=np.array([A1 if k<7 else A2 if k<13 else A3 for k in Bn]); x25,x10=(7-8.5)*s,(13-8.5)*s; pl=mat('pl',BLUE,.3,emit=.4); Q=[box((x,0,0),(.03,1.3,1),pl,0) for x in (x25,x10)]; box((0,0,-.03),(17*s+.5,1.7,.06),mat('tr',lin('#F1EEE8'),.5),.02); T0=.3+Bn*.05+PT[:,2]*.45+rr.random(len(PT))*.15
    TR={'x25':lambda t:(x25,-.65,0),'x10':lambda t:(x10,-.65,0),'t25':lambda t:(x25,-.65,3.9),'t10':lambda t:(x10,-.65,4.5),'lo':lambda t:(-8.5*s,-.9,0),'hi':lambda t:(8.5*s,-.9,0)}; print('CNT',cnt,sum(cnt[:7])/sum(cnt),sum(cnt[:13])/sum(cnt))
    def frame(t):
        u=np.clip((t-T0)/.75,0,1); P_=PT.copy(); P_[:,2]+=(1-u*u)*7; cl.set(P_,RR*(u>0),CC)
        for k,o in enumerate(Q): o.scale=(1,1,max(.01,(3.9 if k==0 else 4.5)*eo(t,2.0+.6*k,2.9+.6*k)))
        e=ss(t,-.4,5.4); aim(cam,(-1.6+1.8*e,-12.6,4.0),(0,0,2.2),(0,-.3,2)); cam.data.dof.aperture_fstop=.9
if SC=='w2':
    M=build(True); studio(); f=M['f']; random.seed(3); box((-1.9,.2,0),(3.6,3.4,.3),M['w'],.08); e0=set(bpy.data.objects); f['saw']((-2.0,.6,0),2.4,1.7,1.0,4); f['tank'](-.75,-.7,.4,.7); f['stack'](-3.1,-.8,2.5,.15)
    for o in bpy.data.objects:
        if o not in e0 and o.parent is None: o.location.z+=.3
    P_=Puffs([(-3.1,-.8,2.85)],900,plume_mat(),sz=.03,L=2.6); P_.set(9)
    pap=mat('pap',lin('#F7F4EE'),.7); ln=mat('ln',lin('#8D949B'),.6)
    for i in range(22): o=box((1.75,-.35,.0+i*.045),(1.7,2.2,.036),pap,.006); o.rotation_euler=(0,0,random.uniform(-.07,.07)-.12)
    c_=empty((1.75,-.35,.995)); c_.rotation_euler=(0,0,-.12)
    for i in range(7): b=box((-.12 if i else -.3,.8-i*.25,0),(1.15 if i else .8,.055 if i else .1,.008),ln if i else blue,0,parent=c_)
    def frame(t): aim(cam,(-2.2,-12.4,6.6),(-.2,.1,1.25),(.4,-.6,1.2)); cam.data.dof.aperture_fstop=.8
if SC=='w3':
    M=build(True); ch=park(M,5,big=False,trees=False); pm=plume_mat(); pf=Puffs(ch,330,pm,sz=.032,L=5.5,wind=(1,.12))
    def frame(t): pf.set(9); aim(cam,(-6,-17,9.5),(.2,-.4,.8),(0,-2,1.5)); cam.data.dof.aperture_fstop=.6
if SC=='w4':
    studio(); wa=mat('wa',lin('#F1EEE8'),.3,coat=.6); bd=mat('bd',lin('#B9BEC3'),.35,.3); d_=.95
    for L_ in range(1):
        z=1.6+L_*1.55; q_=[]
        for i in range(-7,8):
            for j in range(-7,8):
                for k in (0,1):
                    x=d_*1.5*i; y=d_*1.7320508*(j+.5*(i%2)); x+=k*d_; q_.append((x,y,z+.30*math.sin(x*.8+.4)+.18*math.sin(y*.8)))
        q_=[p for p in q_ if abs(p[0])<4.6 and abs(p[1])<3.9]
        for n_,p in enumerate(q_):
            h=n_%17==5; ball(p,.30 if h else .235,blue if h else wa,sub=4)
            for r_ in q_[n_+1:]:
                if np.linalg.norm(np.array(p[:2])-np.array(r_[:2]))<d_*1.05: tube([p,r_],.055,bd)
    def frame(t): aim(cam,(-3.4,-8.6,6.4),(.1,-.2,1.35),(-.3,-1.2,1.7)); cam.data.dof.aperture_fstop=.45
N_=max(1,round((DUR+(.5 if DUR else 0))*FPS)); os.makedirs(OUT,exist_ok=True); tj={k:[] for k in TR}
for f in range(FROM,N_,ST):
    t=f/FPS; frame(t); bpy.context.view_layer.update()
    for k in TR: v_=world_to_camera_view(sc,cam,Vector(TR[k](t))); tj[k].append([round(v_.x,4),round(1-v_.y,4)])
    fp=os.path.abspath(f'{OUT}/{SC}_{f:04d}.png')
    if os.path.exists(fp): continue
    t0=time.time(); sc.render.filepath=fp; bpy.ops.render.render(write_still=True); print('OK',SC,f,round(time.time()-t0,1),flush=True)
if FROM==0 and ST==1: json.dump(tj,open(f'{OUT}/{SC}.json','w'))
print('DONE',SC,flush=True)
