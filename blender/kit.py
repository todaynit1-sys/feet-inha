import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix
FOGS=[]; WBG=[]
BG=(1.75,1.38,1.06)
TOP=(0.62,0.80,1.02)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def setup(w,h,spp,scale=100):
    import addon_utils; addon_utils.enable('cycles')
    sc=bpy.context.scene; sc.render.engine='CYCLES'
    p=bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type='ONEAPI'; p.get_devices()
    for d in p.devices: d.use=(d.type=='ONEAPI')
    c=sc.cycles; c.device='GPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=0.03
    c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True
    except Exception as e: print('denoise',e)
    c.max_bounces=6; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=6; c.transparent_max_bounces=8
    c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    r=sc.render; r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=scale; r.use_persistent_data=True
    r.image_settings.file_format='PNG'
    sc.view_settings.view_transform='AgX'
    try: sc.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    return sc
def mat(name,col,rough=.65,metal=0,trans=0,coat=0,fog=(26,75),emit=0,attr=None,sss=0,ior=1.45,bg=BG):
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear()
    o=N.new('ShaderNodeOutputMaterial'); b=N.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['IOR'].default_value=ior
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.05,.04,.03)
    if attr:
        a=N.new('ShaderNodeAttribute'); a.attribute_name=attr; L.new(a.outputs['Color'],b.inputs['Base Color'])
        if emit: L.new(a.outputs['Color'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    elif emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    if fog:
        cd=N.new('ShaderNodeCameraData'); mr=N.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'
        mr.inputs['From Min'].default_value=fog[0]; mr.inputs['From Max'].default_value=fog[1]
        e=N.new('ShaderNodeEmission'); e.inputs['Color'].default_value=(*bg,1); FOGS.append(e)
        lp=N.new('ShaderNodeLightPath'); mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'
        mx=N.new('ShaderNodeMixShader')
        L.new(cd.outputs['View Distance'],mr.inputs['Value']); L.new(mr.outputs['Result'],mu.inputs[0]); L.new(lp.outputs['Is Camera Ray'],mu.inputs[1])
        L.new(mu.outputs[0],mx.inputs[0]); L.new(b.outputs[0],mx.inputs[1]); L.new(e.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],o.inputs['Surface'])
    else: L.new(b.outputs[0],o.inputs['Surface'])
    return m
def add(me,name,m,loc=(0,0,0),rot=(0,0,0),bevel=0,parent=None,smooth=True,seg=3):
    ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob)
    ob.location=loc; ob.rotation_euler=rot
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    if bevel:
        b=ob.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=.6; b.harden_normals=True
    elif smooth:
        try: me.set_sharp_from_angle(angle=.7)
        except Exception: pass
    if parent: ob.parent=parent
    return ob
def box(c,s,m,bevel=.03,rot=0,parent=None,name='box'):
    """c = 바닥 중심, s = 크기"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts); bmesh.ops.translate(bm,vec=(0,0,s[2]/2),verts=bm.verts)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return add(me,name,m,c,(0,0,rot),min(bevel,min(s)*.4),parent)
def cyl(c,r,h,m,r2=None,seg=48,bevel=.02,parent=None,rot=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h); bmesh.ops.translate(bm,vec=(0,0,h/2),verts=bm.verts)
    me=bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free()
    return add(me,'cyl',m,c,rot,min(bevel,r*.4),parent)
def ball(c,r,m,sc=(1,1,1),parent=None,sub=4):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r); bmesh.ops.scale(bm,vec=sc,verts=bm.verts)
    me=bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free()
    return add(me,'ball',m,c,parent=parent)
def tube(pts,r,m,parent=None,smoothc=False):
    cu=bpy.data.curves.new('tube','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=4
    s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for i,p in enumerate(pts): s.points[i].co=(*p,1)
    if smoothc: s.use_smooth=True
    ob=bpy.data.objects.new('tube',cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(m)
    if parent: ob.parent=parent
    return ob
def prism(profile,depth,m,c=(0,0,0),rot=0,bevel=.03,parent=None):
    """profile = (x,z) 점, y 방향으로 depth 만큼"""
    bm=bmesh.new(); a=[bm.verts.new((x,-depth/2,z)) for x,z in profile]; b=[bm.verts.new((x,depth/2,z)) for x,z in profile]
    bm.faces.new(a); bm.faces.new(b[::-1]); n=len(a)
    for i in range(n): bm.faces.new((a[(i+1)%n],a[i],b[i],b[(i+1)%n]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('prism'); bm.to_mesh(me); bm.free()
    return add(me,'prism',m,c,(0,0,rot),bevel,parent)
def empty(loc=(0,0,0)):
    o=bpy.data.objects.new('e',None); bpy.context.scene.collection.objects.link(o); o.location=loc; return o
class Cloud:
    """점마다 위치·크기·색을 갖는 구 입자"""
    def __init__(s,n,m):
        s.n=n; s.me=bpy.data.meshes.new('cloud'); s.me.vertices.add(n)
        s.me.attributes.new('rad','FLOAT','POINT'); s.me.attributes.new('col','FLOAT_COLOR','POINT')
        s.ob=bpy.data.objects.new('cloud',s.me); bpy.context.scene.collection.objects.link(s.ob)
        g=bpy.data.node_groups.new('pts','GeometryNodeTree')
        g.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry')
        i=g.nodes.new('NodeGroupInput'); o=g.nodes.new('NodeGroupOutput'); q=g.nodes.new('GeometryNodeMeshToPoints'); a=g.nodes.new('GeometryNodeInputNamedAttribute'); a.data_type='FLOAT'; a.inputs['Name'].default_value='rad'
        sm=g.nodes.new('GeometryNodeSetMaterial'); sm.inputs['Material'].default_value=m
        g.links.new(i.outputs[0],q.inputs['Mesh']); g.links.new(next(x for x in a.outputs if x.enabled),q.inputs['Radius']); g.links.new(q.outputs[0],sm.inputs[0]); g.links.new(sm.outputs[0],o.inputs[0])
        md=s.ob.modifiers.new('g','NODES'); md.node_group=g
    def set(s,P,R,C):
        s.me.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel())
        s.me.attributes['rad'].data.foreach_set('value',R.astype(np.float32))
        s.me.attributes['col'].data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel()); s.me.update()
def lin(h):
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)
def camera(lens=70,f=2.0):
    cd=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',cd); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o
    cd.lens=lens; cd.dof.use_dof=True; cd.dof.aperture_fstop=f; cd.clip_end=400; return o
def aim(cam,loc,at,focus=None):
    loc=Vector(loc); at=Vector(at); cam.location=loc; cam.rotation_euler=(at-loc).to_track_quat('-Z','Y').to_euler()
    cam.data.dof.focus_distance=(Vector(focus if focus is not None else at)-loc).length
def light(sun_rot,energy,col,ang=1.2,world=(.8,.86,1.0),ws=.55,bg=BG):
    l=bpy.data.lights.new('sun','SUN'); l.energy=energy; l.color=col; l.angle=math.radians(ang)
    o=bpy.data.objects.new('sun',l); bpy.context.scene.collection.objects.link(o); o.rotation_euler=[math.radians(a) for a in sun_rot]
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w
    try: w.use_nodes=True
    except Exception: pass
    N=w.node_tree.nodes; L=w.node_tree.links; N.clear(); out=N.new('ShaderNodeOutputWorld'); a=N.new('ShaderNodeBackground'); b=N.new('ShaderNodeBackground'); lp=N.new('ShaderNodeLightPath'); mx=N.new('ShaderNodeMixShader')
    a.inputs[0].default_value=(*world,1); a.inputs[1].default_value=ws; tc=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=0.0; mr.inputs['From Max'].default_value=.20; mr.interpolation_type='SMOOTHSTEP'
    cm=N.new('ShaderNodeMix'); cm.data_type='RGBA'; cc=[s for s in cm.inputs if s.type=='RGBA']; cc[0].default_value=(*bg,1); cc[1].default_value=(*TOP,1); WBG[:]=[cc[0],cc[1],a]
    L.new(tc.outputs['Generated'],sp.inputs[0]); L.new(sp.outputs['Z'],mr.inputs['Value']); L.new(mr.outputs['Result'],cm.inputs[0]); L.new([s for s in cm.outputs if s.type=='RGBA'][0],b.inputs[0])
    L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); L.new(a.outputs[0],mx.inputs[1]); L.new(b.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0]); return o
