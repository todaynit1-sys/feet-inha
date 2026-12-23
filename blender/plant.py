from kit import *
def build(only=False):
    random.seed(4); M={}
    M['w']=mat('white',lin('#EDEAE4'),.7); M['g']=mat('grey',lin('#CFCBC3'),.75); M['d']=mat('dark',lin('#4A5058'),.4); M['road']=mat('road',lin('#BDB9B1'),.85)
    M['gl']=mat('glass',lin('#26323D'),.12,coat=.6); M['line']=mat('line',lin('#F7F5F0'),.7); M['t']=mat('tree',lin('#B9C2A4'),.85); M['steel']=mat('steel',lin('#C9CCCE'),.28,metal=1)
    M['gr']=mat('green',lin('#2557D6'),.4,coat=.3); M['co']=mat('band',lin('#8D9296'),.6); M['flask']=mat('flask',(1,1,1),.02,trans=1); M['grd']=mat('ground',lin('#E3DFD7'),.85)
    w,g,d=M['w'],M['g'],M['d']
    bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=160); me=bpy.data.meshes.new('grd'); bm.to_mesh(me); bm.free(); add(me,'grd',M['grd'])
    def windows(x0,x1,y,z,n,s=.18,h=.16):
        for i in range(n): box((x0+(x1-x0)*(i+.5)/n,y,z),((x1-x0)/n*.62,.03,h),M['gl'],.005)
    def saw(c,wd,dp,h,n,rot=0):
        e=empty(c); e.rotation_euler[2]=rot; p=[(-wd/2,0),(wd/2,0)]; s=wd/n
        pr=[(-wd/2,0)]
        for i in range(n): pr+=[(-wd/2+i*s,h),(-wd/2+i*s,h+s*.45)] if i else [(-wd/2,h+s*.45)]
        pr+=[(wd/2,h),(wd/2,0)]
        prism(pr,dp,w,parent=e,bevel=.025)
        for i in range(int(wd/.42)):
            box((-wd/2+.3+i*.42,-dp/2-.005,h*.34),(.26,.03,h*.32),M['gl'],.005,parent=e)
        for i in range(n): box((-wd/2+i*s-.012,0,h+s*.08),(.03,dp*.9,s*.28),M['gl'],.004,parent=e)
        return e
    def hall(x,y,wd,dp,h):
        box((x,y,0),(wd,dp,h),w,.035); box((x,y,h),(wd*.94,dp*.92,.05),g,.02)
        k=max(2,int(wd/.45)); windows(x-wd/2+.1,x+wd/2-.1,y-dp/2-.004,h*.55,k,h=h*.16)
        for i in range(random.randint(2,5)):
            a,b=x+random.uniform(-.36,.36)*wd,y+random.uniform(-.34,.34)*dp; q=random.random()
            if q<.6: box((a,b,h+.05),(random.uniform(.2,.42),random.uniform(.2,.36),random.uniform(.1,.26)),g if q<.3 else w,.02)
            else: cyl((a,b,h+.05),.08,.3,g); cyl((a,b,h+.35),.12,.05,w)
    def tank(x,y,r,h):
        cyl((x,y,0),r,h,w,seg=72,bevel=.03); cyl((x,y,h),r*.99,r*.16,g,r2=.05,seg=72,bevel=.01)
        for z in (.33,.66,.97): cyl((x,y,h*z),r*1.015,.035,g,seg=72,bevel=.008)
        n=int(18*r/.6)
        for i in range(n):
            a=i/n*6.283; tube([(x+r*math.cos(a),y+r*math.sin(a),h),(x+r*math.cos(a),y+r*math.sin(a),h+.13)],.007,g)
        tube([(x+r*math.cos(i/40*6.284),y+r*math.sin(i/40*6.284),h+.13) for i in range(41)],.009,g)
        tube([(x+(r+.05)*math.cos(-2.6+i*.06),y+(r+.05)*math.sin(-2.6+i*.06),h*i/40) for i in range(41)],.022,g)
    def sph(x,y,r):
        ball((x,y,r*1.55),r,w,sub=5)
        for i in range(8):
            a=i/8*6.283; tube([(x+r*.93*math.cos(a),y+r*.93*math.sin(a),0),(x+r*.93*math.cos(a),y+r*.93*math.sin(a),r*1.45)],.035,g)
        tube([(x+r*1.01*math.cos(i/40*6.284),y+r*1.01*math.sin(i/40*6.284),r*1.55) for i in range(41)],.02,g)
    def column(x,y,r,h):
        cyl((x,y,0),r*1.25,.25,g); cyl((x,y,.25),r,h,w); ball((x,y,h+.25),r,w,(1,1,.6))
        z=.9
        while z<h:
            cyl((x,y,z),r*1.75,.03,g,bevel=.005); tube([(x+r*1.72*math.cos(i/28*6.284),y+r*1.72*math.sin(i/28*6.284),z+.16) for i in range(29)],.008,g); z+=.85
        tube([(x+r*1.1,y-.05,h),(x+r*2.6,y-.05,h),(x+r*2.6,y-.05,.6),(x+r*5,y-.05,.6)],.035,M['steel'])
    def stack(x,y,h,r=.3):
        cyl((x,y,0),r*1.5,.5,w); cyl((x,y,.4),r,h-.4,w,r2=r*.7,seg=72)
        for k,z in enumerate((.965,.88,.795)): cyl((x,y,h*z-.16),r*.72+(1-z)*r*.34,.2,M['co'],bevel=.006,seg=72)
        cyl((x,y,h),r*.76,.05,g,seg=72); cyl((x,y,h+.03),r*.58,.03,d,seg=48)
        for z in (.5,.72): cyl((x,y,h*z),r*1.45,.035,g,bevel=.005); tube([(x+r*1.42*math.cos(i/28*6.284),y+r*1.42*math.sin(i/28*6.284),h*z+.17) for i in range(29)],.009,g)
    def rack(x0,x1,y,z=.95,n=5):
        k=int((x1-x0)/.9)
        for i in range(k+1):
            x=x0+(x1-x0)*i/k
            for s in (-.24,.24): box((x,y+s,0),(.05,.05,z),g,.006)
            box((x,y,z-.05),(.05,.6,.05),g,.006)
        for i in range(n): tube([(x0-.2,y-.2+.1*i,z+.045),(x1+.2,y-.2+.1*i,z+.045)],.022+.012*(i%2),w if i%3 else M['steel'])
    def tree(x,y,s):
        cyl((x,y,0),.02*s,.2*s,g,seg=8,bevel=0); ball((x,y,.36*s),.2*s,M['t'],(1,1,1.15),sub=3)
    M['f']=dict(windows=windows,saw=saw,hall=hall,tank=tank,sph=sph,column=column,stack=stack,rack=rack,tree=tree)
    if only: return M
    # 주 공장
    saw((4.1,3.2,0),4.6,2.6,1.15,5); hall(7.9,3.4,2.3,2.4,1.6); hall(3.1,6.4,3,1.9,1.9); stack(2.5,1.25,6.4,.36); stack(4.15,1.35,4.7,.3)
    box((3.3,1.3,0),(2.6,1.0,.55),w,.03); box((3.3,1.3,.55),(2.4,.8,.06),g,.02)
    for i in range(3): tank(6.4+i*1.36,.95,.58,1.05)
    sph(10.9,1.1,.72); sph(10.9,3.2,.72); column(6.0,6.1,.26,4.2); column(6.9,6.4,.2,3.1); column(7.7,6.1,.3,3.6)
    rack(4.9,11.5,2.02); rack(1,9,5.0,1.1); hall(10.6,6.2,2.4,1.8,1.3)
    # 길
    box((0,-1.05,-.02),(120,1.5,.04),M['road'],0); box((-.55,20,-.02),(1.3,40,.045),M['road'],0)
    for i in range(-30,32): box((i*1.1,-1.05,.021),(.5,.045,.004),M['line'],0)
    for y in (-.22,-1.88): box((0,y,0),(120,.06,.05),w,.01)
    for i in range(26): tree(-9+i*.95+random.uniform(-.15,.15),-.02+random.uniform(-.04,.04),random.uniform(.8,1.25))
    for i in range(26): tree(-10+i*1.0+random.uniform(-.2,.2),-2.2+random.uniform(-.1,.1),random.uniform(.8,1.25))
    # 앞쪽·뒤쪽 블록
    for ix in range(-9,9):
        for iy in range(0,9):
            x,y=ix*4.1+random.uniform(-.2,.2),iy*4.2+ (9.6 if -1<ix<4 else 1.8)
            if -1<=ix<3 and iy==0 and x<-0.8: x=-3.4
            if y<8.5 and -1.6<x<13: continue
            if abs(x+.55)<2.25: continue
            if random.random()<.12: tank(x,y,.7,.9); continue
            if random.random()<.3: saw((x,y,0),3.0,2.3,random.uniform(.7,1.2),random.choice((3,4)))
            else: hall(x,y,random.uniform(2.2,3.1),random.uniform(1.8,2.8),random.uniform(.7,2.4))
            if ix>1 and random.random()<.2: stack(x+1.0,y-1.7,random.uniform(2.6,4),.18)
    for ix in range(-7,8): hall(ix*3.6+random.uniform(-.3,.3),-4.3+random.uniform(-.1,.1),random.uniform(2.2,2.9),2.2,random.uniform(.5,.95))
    return M
def van(M):
    e=empty(); w=M['w']
    prism([(-.62,.13),(.62,.13),(.66,.2),(.64,.36),(.5,.42),(.33,.70),(-.6,.70),(-.64,.62),(-.64,.2)],.52,w,parent=e,bevel=.035)
    prism([(.485,.43),(.33,.665),(.20,.665),(.20,.43)],.528,M['gl'],parent=e,bevel=.008)
    prism([(.535,.425),(.505,.425),(.345,.685),(.372,.685)],.42,M['gl'],parent=e,bevel=.004)
    box((-.2,0,.27),(.84,.527,.055),M['gr'],.004,parent=e)
    for x in (-.4,.4):
        for s in (-1,1): cyl((x,s*.2,.12),.12,.09,M['d'],parent=e,rot=(math.pi/2*-s,0,0)); cyl((x,s*.285,.12),.065,.012,M['g'],parent=e,rot=(math.pi/2*-s,0,0),bevel=.003)
    box((-.3,0,.70),(.3,.3,.08),M['g'],.02,parent=e); cyl((-.02,0,.70),.018,.42,M['steel'],parent=e,bevel=.003); cyl((-.02,0,1.1),.05,.07,w,parent=e); return e
def drone(M):
    e=empty(); w=M['w']; ps=[]
    ball((0,0,0),.24,w,(1.25,.9,.42),e,5); ball((0,0,.045),.18,M['gl'],(1.1,.75,.4),e,5)
    ball((.2,0,-.09),.065,M['d'],(1,1,1),e)
    disc=mat('disc',lin('#59616A'),.3); disc.node_tree.nodes['Principled BSDF' if 'Principled BSDF' in disc.node_tree.nodes else disc.node_tree.nodes[1].name].inputs['Alpha'].default_value=.10
    for a in (45,135,225,315):
        c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); x,y=c*.62,s*.62
        tube([(c*.15,s*.15,.02),(x,y,.07)],.03,w,e); cyl((x,y,.03),.055,.11,M['d'],parent=e); cyl((x,y,.158),.34,.003,disc,parent=e,bevel=0,seg=72)
        p=empty((x,y,.155)); p.parent=e; box((0,0,0),(.66,.05,.008),M['d'],.003,parent=p); ps.append(p)
        cyl((x,y,-.0),.057,.018,M['gr'],parent=e,bevel=.002)
    for s in (-1,1): tube([(-.16,s*.12,-.05),(-.2,s*.24,-.27)],.012,M['d'],e); tube([(.16,s*.12,-.05),(.2,s*.24,-.27)],.012,M['d'],e); tube([(-.3,s*.24,-.27),(.3,s*.24,-.27)],.014,M['d'],e)
    tube([(0,0,-.08),(0,0,-.62)],.006,M['d'],e); cyl((0,0,-.70),.05,.09,M['steel'],parent=e); ball((0,0,-.86),.17,M['flask'],(1,1,1),e,5); ball((0,0,-.86),.158,M['flask'],(1,1,1),e,5).hide_render=True
    return e,ps
PAL=np.array([lin('#E8401F'),lin('#FF7A2E'),lin('#FFB552'),lin('#F6DDB4')])
class Plume:
    def __init__(s,M,src,n,seed,big=1):
        r=np.random.default_rng(seed); s.src=np.array(src); s.n=n; s.ph=r.random(n); s.a=r.random(n)*6.283; s.q=r.random(n)**.62*(1+(r.random(n)<.10)*r.random(n)*.7); s.z=r.normal(size=n); s.k=r.random((n,3))*6.283; s.sz=r.lognormal(-.3,.7,n).clip(.2,4.5)*big; s.v=r.uniform(.85,1.15,n)
        s.c=Cloud(n,M); s.life=15.
    def at(s,t):
        u=(s.ph+t/s.life*1.0)%1.; d=u**1.0; X=d*17*s.v
        rise=1.75*(1-np.exp(-X/1.6))+.10*X; spread=.20+.185*X**.92
        th=s.a+.35*np.sin(X*.5+s.k[:,0]); y=np.cos(th)*s.q*spread; z=np.sin(th)*s.q*spread*.72
        T=t*.75; am=np.clip(X/5,0,1)
        P=np.empty((s.n,3))
        P[:,0]=X*.93+am*(.35*np.sin(X*1.1-T*1.4+z*1.6)+.12*np.sin(y*5+T+s.k[:,1]*.3))
        P[:,1]=-X*.26+y+am*(.42*np.sin(X*.8-T*1.1+z*2.1)+.14*np.sin(z*6+X*2-T))
        P[:,2]=rise+z+am*(.46*np.sin(X*.95-T*1.25+y*1.7)+.15*np.sin(y*5.5+X*2.3-T*1.6))
        P+=s.src
        R=.0175*s.sz*np.clip(u*30,0,1)*np.clip((1-u)*5,0,1)*(1+.35*np.clip(X/8,0,1))
        c=np.clip(X/11*2.6+ (s.q-.5)*.8+s.z*.16,0,2.999); i=c.astype(int); f=(c-i)[:,None]; C=PAL[i]*(1-f)+PAL[i+1]*f
        return P,R,C
    def set(s,t): s.c.set(*s.at(t))
