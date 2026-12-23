import sys,os,time; sys.path.insert(0,'.')
from plant import *
# blender -b -P hero.py -- 장면(ab|c) 폭 배율 spp 출력폴더 시작 끝 간격 [오프셋]
a=sys.argv[sys.argv.index('--')+1:]; SC,W,PC,SPP,OUT,F0,F1,ST=a[0],int(a[1]),int(a[2]),int(a[3]),a[4],int(a[5]),int(a[6]),int(a[7]); OFF=int(a[8]) if len(a)>8 else 0
FPS=24; os.makedirs(OUT,exist_ok=True); H=round(W*9/16)
def ss(x,a,b): x=min(1,max(0,(x-a)/(b-a))); return x*x*x*(x*(6*x-15)+10)
def path(keys,t):
    ks=[k[0] for k in keys]; vs=[np.array(k[1],float) for k in keys]; n=len(ks)
    if t<=ks[0]: return vs[0]
    if t>=ks[-1]: return vs[-1]
    i=max(j for j in range(n) if ks[j]<=t); h=ks[i+1]-ks[i]; u=(t-ks[i])/h
    m=[(vs[min(j+1,n-1)]-vs[max(j-1,0)])/(ks[min(j+1,n-1)]-ks[max(j-1,0)]) for j in range(n)]; m[0]=m[0]*.5; m[-1]=m[-1]*0
    return (2*u**3-3*u*u+1)*vs[i]+(u**3-2*u*u+u)*h*m[i]+(3*u*u-2*u**3)*vs[i+1]+(u**3-u*u)*h*m[i+1]
reset(); sc=setup(W,H,SPP,PC)
light((66,0,-112),7.5,(1,.74,.48),ang=1.0,world=(.50,.68,1.0),ws=.34); sc.view_settings.exposure=-.02
pm=mat('pt',(1,1,1),.22,coat=.6,attr='col',emit=.12)
cam=camera(50,.4)
if SC=='ab':
    M=build(); P1=Plume(pm,(2.5,1.25,6.45),46000,1); P2=Plume(pm,(4.15,1.35,4.75),22000,2,.9)
    v=van(M); v.scale=(1.35,)*3; v.rotation_euler=(0,0,-math.pi/2); d,ps=drone(M); d.scale=(1.6,)*3
    lm=mat('trace',lin('#1F4FD8'),.3,emit=.55,coat=.5); L=[]
    r=np.random.default_rng(8)
    for k in range(7):
        an=k/7*6.283; pts=[]
        for X in np.linspace(5.2,.0,90):
            sp=(.06+.10*X**.92)*(.55+.45*(k%2)); rise=1.75*(1-np.exp(-X/1.6))+.10*X; w=min(1,X/5)
            pts.append((2.5+X*.93,1.25-X*.26+math.cos(an+X*.35)*sp+w*.12*math.sin(X*1.3+k),6.45+rise+math.sin(an+X*.35)*sp+w*.12*math.sin(X*1.1+k*2)))
        o=tube(pts,.021,lm); o.data.use_fill_caps=True; L.append(o)
    cyl_r=[]
    for k in range(3):
        o=tube([(math.cos(i/64*6.2832),math.sin(i/64*6.2832),0) for i in range(65)],.02,lm); o.location=(2.5,1.25,6.35); cyl_r.append(o)
    LOC=[(0,(-4.9,-21.2,8.9)),(5.2,(-3.5,-18.4,8.3)),(7.5,(1.9,-9.6,8.8)),(10.6,(-.2,-4.9,8.5)),(11.6,(-.6,-4.7,8.45))]
    AT=[(0,(.7,1.2,5.3)),(5.2,(1.1,1.0,5.6)),(7.4,(2.0,-.4,7.3)),(9.0,(1.25,.7,7.0)),(10.6,(1.15,1.2,6.75)),(11.6,(1.1,1.2,6.7))]
    FO=[(0,(3.5,.8,5.5)),(5.2,(4.6,-.3,7)),(7.5,(5.7,-1.2,7.6)),(10.6,(2.6,1.2,6.6)),(11.6,(2.6,1.2,6.6))]
    ST_=[(0,.40),(5.2,.36),(7.5,.75),(11.6,.75)]
    def frame(t):
        T=t+4; k=1-.62*ss(t,7.6,10.0); X=P1.at(T); P1.c.set(X[0],X[1]*k,X[2]); X=P2.at(T); P2.c.set(X[0],X[1]*(1-.3*ss(t,7.6,10)),X[2])
        q=ss(t,.2,3.4); b=.06*math.sin(t*1.7)
        d.location=(5.9+6.5*(1-q),-1.2-2.0*(1-q),8.1+2.2*(1-q)+b); d.rotation_euler=(.03*math.sin(t*1.3)+.10*(1-q),-.20*(1-q)*min(1,q*6)+.02*math.sin(t*1.9),-.5+.7*(1-q))
        for i,p in enumerate(ps): p.rotation_euler[2]=t*(47 if i%2 else -43)+i
        v.location=(-.55,15-2.1*t,0)
        for i,o in enumerate(L):
            e=ss(t,6.9+i*.08,9.7+i*.08); o.hide_render=e<=.001; o.data.bevel_factor_end=e
        for k,o in enumerate(cyl_r):
            u=((t-10.0)/1.5-k/3); on=t>10.0 and u>0; o.hide_render=not on
            if on: u%=1; s=.35+.85*u; o.scale=(s,s,1); o.data.bevel_depth=.034*(1-u)
        cam.data.dof.aperture_fstop=float(path([(k,(x,)) for k,x in ST_],t)[0]); aim(cam,path(LOC,t),path(AT,t),path(FO,t))
else:
    G=mat('floor',lin('#E9E3D8'),.6,fog=(16,38)); bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=90); me=bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); add(me,'f',G)
    W_=mat('porc',lin('#F1EEE8'),.3,coat=.6,fog=None); root=empty((0,0,0))
    a0=.62; nodes=[]
    for i in range(-14,15):
        for j in range(-12,13):
            for s in (0,1):
                x=a0*1.732*(i+j/2)+ (a0*.866 if s else 0); y=a0*1.5*j+(a0*.5 if s else 0)
                if abs(x)<6.4 and abs(y)<4.6: nodes.append((x,y))
    N=np.array(nodes); hz=lambda x,y,t:1.55+.16*np.sin(x*.75+t*.7)+.14*np.sin(y*.9-t*.55)
    # 결합선
    D=np.linalg.norm(N[:,None]-N[None],axis=2); E=[(i,j) for i in range(len(N)) for j in range(i) if abs(D[i,j]-a0)<.02]
    def cage(): 
        cu=bpy.data.curves.new('b','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.045; cu.bevel_resolution=3
        for _ in E: s=cu.splines.new('POLY'); s.points.add(1)
        o=bpy.data.objects.new('b',cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(W_); return cu
    bonds=cage()
    # 나노 입자: 면심입방 격자를 깎은 덩어리 3개
    def cluster(c,R,s):
        out=[]
        k=int(R/s)+2
        for i in range(-k,k+1):
            for j in range(-k,k+1):
                for l in range(-k,k+1):
                    if (i+j+l)%2: continue
                    p=np.array((i,j,l))*s*.7071
                    if abs(p).sum()<R*1.42 and abs(p).max()<R*.98: out.append(p)
        o=np.array(out); an=.5; o=o@np.array([[math.cos(an),-math.sin(an),0],[math.sin(an),math.cos(an),0],[0,0,1]]); return o+np.array(c)
    CL=[((.75,-.2,0),1.15)]
    parts=[cluster((c[0],c[1],R*.92+.32),R,.30) for c,R in CL]; Tt=np.concatenate(parts); r=np.random.default_rng(3)
    n=len(Tt); nn=len(N); ex=1500; tot=n+nn+ex; cloud=Cloud(tot,mat('gl',(1,1,1),.12,coat=1,attr='col',emit=.05,fog=None))
    st=r.normal(size=(tot,3))*np.array((3.4,2.4,1.5))+np.array((1.5,0,4.4)); dl=r.random(tot); ph=r.random((tot,3))*6.283; PRE=np.array([lin('#F4EFE6'),lin('#C9D8F5'),lin('#E4D3B8')]); col0=PRE[r.integers(0,3,tot)]
    GR=np.array([lin('#1C3FB0'),lin('#2F63E0'),lin('#8DB4F7'),lin('#13235E')]); g1=GR[r.choice(4,n,p=[.35,.35,.2,.1])]; por=np.tile(np.array(lin('#F1EEE8')),(nn,1))
    szx=r.lognormal(-3.3,.5,ex)
    def frame(t):
        t=t-11.0; z=hz(N[:,0],N[:,1],t); sheet=np.c_[N,z]
        cz=np.concatenate([np.full(len(p),float(hz(np.array(c[0]),np.array(c[1]),t))) for p,(c,R) in zip(parts,CL)]); tg=Tt.copy(); tg[:,2]+=cz-.12
        P=np.empty((tot,3)); C=np.empty((tot,3)); R=np.empty(tot)
        sw=st+.35*np.sin(t*1.3+ph)+np.array((.25,-.05,-.08))*t
        def go(i0,i1,tgt,c1,r0,r1,b,dur,order):
            e=np.clip((t-b-order*1.7)/dur,0,1); e=1-(1-e)**3; ee=e[:,None]; an=(1-e)*1.9; q=sw[i0:i1]-tgt
            q=np.c_[q[:,0]*np.cos(an)-q[:,1]*np.sin(an),q[:,0]*np.sin(an)+q[:,1]*np.cos(an),q[:,2]]
            P[i0:i1]=tgt+q*(1-ee); f=np.clip((e-.72)/.28,0,1)[:,None]; C[i0:i1]=col0[i0:i1]*(1-f)+c1*f; R[i0:i1]=r0*(1-e)+r1*e
        go(0,n,tg,g1,.055+.07*dl[:n],.149,.5,1.5,(Tt[:,2]-Tt[:,2].min())/(np.ptp(Tt[:,2]))*.8+.2*dl[:n])
        go(n,n+nn,sheet,por,.05,.115,-.9,1.3,np.clip(np.hypot(N[:,0]-1,N[:,1])/7,0,1)*.7+dl[n:n+nn]*.1)
        P[n+nn:]=sw[n+nn:]+np.array((0,0,.4)); C[n+nn:]=col0[n+nn:]; R[n+nn:]=szx*(1-.55*ss(t,1.5,4))
        cloud.set(P,R,C)
        S=P[n:n+nn]; err=np.linalg.norm(S-sheet,axis=1); vis=np.clip(1-err/.25,0,1)
        for (i,j),s in zip(E,bonds.splines):
            w=min(vis[i],vis[j]); A=S[i]; B=A+(S[j]-A)*max(w,.001); s.points[0].co=(*A,1); s.points[1].co=(*B,1); s.points[0].radius=s.points[1].radius=w
        an=-1.72+.055*t; rad=11.2-.32*t; aim(cam,(-1.0+rad*math.cos(an),rad*math.sin(an),6.3-.12*t),(-1.55,0,2.0),(.6,-1.1,2.6)); cam.data.lens=50; cam.data.dof.aperture_fstop=.55
for f in range(F0+OFF,F1,ST):
    fp=os.path.abspath(f'{OUT}/{SC}_{f:04d}.png')
    if os.path.exists(fp): continue
    t0=time.time(); frame(f/FPS); sc.render.filepath=fp; bpy.ops.render.render(write_still=True); print('OK',f,round(time.time()-t0,1),flush=True)
