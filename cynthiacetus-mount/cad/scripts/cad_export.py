"""Exchange formats without external libraries: 3MF (slicers), GLB (glTF 2.0 binary with node hierarchy and animations;
phones and desktop viewers, Blender), STEP AP214 faceted B-rep (CAD: one body per part, named)."""
import numpy as np, json, struct, zipfile, io, datetime


# ------------------------------------------------------------------ 3MF
def write_3mf(path, objects, unit='millimeter'):
    """objects: [(name, V (n,3), F (m,3), rgb or None)]"""
    out = io.StringIO()
    out.write('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="%s" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
              'xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">\n<resources>\n' % unit)
    cols = [o[3] for o in objects if o[3] is not None]
    if cols:
        out.write('<m:colorgroup id="1">\n')
        for c in cols: out.write('<m:color color="#%02X%02X%02X"/>\n' % tuple(int(255 * x) for x in c))
        out.write('</m:colorgroup>\n')
    ci = 0
    for i, (name, V, F, rgb) in enumerate(objects):
        attr = ' pid="1" pindex="%d"' % ci if rgb is not None else ''
        if rgb is not None: ci += 1
        out.write('<object id="%d" name="%s" type="model"%s>\n<mesh>\n<vertices>\n' % (i + 2, name, attr))
        out.write(''.join('<vertex x="%.4f" y="%.4f" z="%.4f"/>\n' % tuple(v) for v in V))
        out.write('</vertices>\n<triangles>\n')
        out.write(''.join('<triangle v1="%d" v2="%d" v3="%d"/>\n' % tuple(f) for f in F))
        out.write('</triangles>\n</mesh>\n</object>\n')
    out.write('</resources>\n<build>\n')
    for i in range(len(objects)): out.write('<item objectid="%d"/>\n' % (i + 2))
    out.write('</build>\n</model>\n')
    ct = ('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
          '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', ct); z.writestr('_rels/.rels', rels); z.writestr('3D/3dmodel.model', out.getvalue())


# ------------------------------------------------------------------ GLB
def vertex_normals(V, F):
    N = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(N, F[:, k], fn)
    return (N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)).astype(np.float32)


def quat_axis_angle(axis, deg):
    a = np.radians(deg) / 2; ax = np.asarray(axis, float) / np.linalg.norm(axis)
    return np.r_[ax * np.sin(a), np.cos(a)]


def write_glb(path, meshes, nodes, roots, animations=(), scale=0.001):
    """meshes: [(name, V, F, rgb)], vertices in mm (written in metres with `scale`).
    nodes: [dict(name, mesh=index or None, translation=(3,) mm, children=[node indices])]
    animations: [dict(name, channels=[(node, times (k,), quats (k,4))])]"""
    buf = bytearray(); views = []; accs = []
    def add(arr, target=None, comp=5126, typ='VEC3', minmax=False):
        nonlocal buf
        while len(buf) % 4: buf += b'\0'
        b = arr.tobytes(); off = len(buf); buf += b
        v = dict(buffer=0, byteOffset=off, byteLength=len(b));
        if target: v['target'] = target
        views.append(v)
        a = dict(bufferView=len(views) - 1, componentType=comp, count=int(arr.shape[0]), type=typ)
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    gm = []; mats = []
    for name, V, F, rgb in meshes:
        Vm = (np.asarray(V, np.float32) * scale).astype(np.float32); Nn = vertex_normals(np.asarray(V, float), F)
        ip = add(Vm, 34962, minmax=True); inn = add(Nn, 34962); ii = add(np.asarray(F, np.uint32).reshape(-1), 34963, comp=5125, typ='SCALAR')
        mats.append(dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=list(rgb) + [1.0], metallicFactor=0.0, roughnessFactor=0.75)))
        gm.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=ip, NORMAL=inn), indices=ii, material=len(mats) - 1)]))
    gn = []
    for n in nodes:
        d = dict(name=n['name'])
        if n.get('mesh') is not None: d['mesh'] = n['mesh']
        if n.get('translation') is not None: d['translation'] = (np.asarray(n['translation'], float) * scale).tolist()
        if n.get('children'): d['children'] = n['children']
        gn.append(d)
    ganims = []
    for an in animations:
        samplers = []; channels = []
        for node, times, quats in an['channels']:
            it = add(np.asarray(times, np.float32).reshape(-1), typ='SCALAR', minmax=True)
            accs[it]['min'] = [float(np.min(times))]; accs[it]['max'] = [float(np.max(times))]
            iq = add(np.asarray(quats, np.float32), typ='VEC4')
            samplers.append(dict(input=it, output=iq, interpolation='LINEAR'))
            channels.append(dict(sampler=len(samplers) - 1, target=dict(node=node, path='rotation')))
        ganims.append(dict(name=an['name'], samplers=samplers, channels=channels))
    while len(buf) % 4: buf += b'\0'
    js = dict(asset=dict(version='2.0', generator='cynthiacetus-mount'), scene=0, scenes=[dict(nodes=roots)], nodes=gn, meshes=gm,
              materials=mats, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))])
    if ganims: js['animations'] = ganims
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4: jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(buf)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total)); f.write(struct.pack('<II', len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack('<II', len(buf), 0x004E4942)); f.write(bytes(buf))


# ------------------------------------------------------------------ STEP (AP214, faceted B-rep, one body per part)
def write_step(path, parts, name='Cynthiacetus mount'):
    """parts: [(name, V, F)] in mm."""
    L = []; n = [0]
    def e(s):
        n[0] += 1; L.append('#%d=%s;' % (n[0], s)); return n[0]
    now = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S')
    ctx = e("APPLICATION_CONTEXT('automotive design')")
    e("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#%d)" % ctx)
    pc = e("PRODUCT_CONTEXT('',#%d,'mechanical')" % ctx)
    prod = e("PRODUCT('%s','%s','',(#%d))" % (name, name, pc))
    pdf = e("PRODUCT_DEFINITION_FORMATION('','',#%d)" % prod)
    pdc = e("PRODUCT_DEFINITION_CONTEXT('part definition',#%d,'design')" % ctx)
    pd = e("PRODUCT_DEFINITION('design','',#%d,#%d)" % (pdf, pdc))
    pds = e("PRODUCT_DEFINITION_SHAPE('','',#%d)" % pd)
    lu = e("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))")
    au = e("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))")
    su = e("(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())")
    unc = e("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-04),#%d,'distance_accuracy_value','')" % lu)
    gctx = e("(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#%d))GLOBAL_UNIT_ASSIGNED_CONTEXT((#%d,#%d,#%d))REPRESENTATION_CONTEXT('',''))" % (unc, lu, au, su))
    o = e("CARTESIAN_POINT('',(0.,0.,0.))"); dz = e("DIRECTION('',(0.,0.,1.))"); dx = e("DIRECTION('',(1.,0.,0.))")
    ax = e("AXIS2_PLACEMENT_3D('',#%d,#%d,#%d)" % (o, dz, dx))
    breps = []
    for pname, V, F in parts:
        pts = [e("CARTESIAN_POINT('',(%.4f,%.4f,%.4f))" % tuple(v)) for v in V]
        faces = []
        for f in F:
            lp = e("POLY_LOOP('',(#%d,#%d,#%d))" % (pts[f[0]], pts[f[1]], pts[f[2]]))
            ob = e("FACE_OUTER_BOUND('',#%d,.T.)" % lp); faces.append(e("FACE('',(#%d))" % ob))
        sh = e("CLOSED_SHELL('',(%s))" % ','.join('#%d' % x for x in faces))
        breps.append(e("FACETED_BREP('%s',#%d)" % (pname.replace("'", ''), sh)))
    rep = e("FACETED_BREP_SHAPE_REPRESENTATION('%s',(#%d,%s),#%d)" % (name, ax, ','.join('#%d' % b for b in breps), gctx))
    e("SHAPE_DEFINITION_REPRESENTATION(#%d,#%d)" % (pds, rep))
    head = ("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('%s'),'2;1');\nFILE_NAME('%s','%s',(''),(''),'','','');\n"
            "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n" % (name, path.split('/')[-1], now))
    with open(path, 'w') as f:
        f.write(head); f.write('\n'.join(L)); f.write('\nENDSEC;\nEND-ISO-10303-21;\n')


# ------------------------------------------------------------------ full-precision writers (streamed, for meshes of millions of triangles)
def write_3mf_stream(path, objects, unit='millimeter', fmt='%.5f'):
    """as write_3mf, but every object is written straight into the zip entry; coordinates to 0.00001 mm."""
    ct = ('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
          '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    vf = '<vertex x="%s" y="%s" z="%s"/>\n' % (fmt, fmt, fmt)
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        z.writestr('[Content_Types].xml', ct); z.writestr('_rels/.rels', rels)
        with z.open('3D/3dmodel.model', 'w', force_zip64=True) as f:
            w = lambda s: f.write(s.encode('utf8'))
            w('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="%s" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
              'xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">\n<resources>\n' % unit)
            cols = [o[3] for o in objects if o[3] is not None]
            if cols:
                w('<m:colorgroup id="1">\n' + ''.join('<m:color color="#%02X%02X%02X"/>\n' % tuple(int(255 * x) for x in c) for c in cols) + '</m:colorgroup>\n')
            ci = 0
            for i, (name, V, F, rgb) in enumerate(objects):
                attr = ' pid="1" pindex="%d"' % ci if rgb is not None else ''
                if rgb is not None: ci += 1
                w('<object id="%d" name="%s" type="model"%s>\n<mesh>\n<vertices>\n' % (i + 2, name, attr))
                V = np.asarray(V, float)
                for s in range(0, len(V), 200000): w(''.join(vf % tuple(v) for v in V[s:s + 200000].tolist()))
                w('</vertices>\n<triangles>\n')
                F = np.asarray(F, np.int64)
                for s in range(0, len(F), 400000): w(''.join('<triangle v1="%d" v2="%d" v3="%d"/>\n' % tuple(t) for t in F[s:s + 400000].tolist()))
                w('</triangles>\n</mesh>\n</object>\n')
            w('</resources>\n<build>\n' + ''.join('<item objectid="%d"/>\n' % (i + 2) for i in range(len(objects))) + '</build>\n</model>\n')


def write_step_stream(path, parts, name='Cynthiacetus mount', fmt='%.5f'):
    """as write_step (AP214 faceted B-rep, one named body per part), every vertex and triangle as it is, written as it goes."""
    now = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S')
    with open(path, 'w') as fo:
        fo.write("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('%s'),'2;1');\nFILE_NAME('%s','%s',(''),(''),'','','');\n"
                 "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n" % (name, path.split('/')[-1], now))
        n = [0]
        def e(s):
            n[0] += 1; fo.write('#%d=%s;\n' % (n[0], s)); return n[0]
        ctx = e("APPLICATION_CONTEXT('automotive design')")
        e("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#%d)" % ctx)
        pc = e("PRODUCT_CONTEXT('',#%d,'mechanical')" % ctx)
        prod = e("PRODUCT('%s','%s','',(#%d))" % (name, name, pc))
        pdf = e("PRODUCT_DEFINITION_FORMATION('','',#%d)" % prod)
        pdc = e("PRODUCT_DEFINITION_CONTEXT('part definition',#%d,'design')" % ctx)
        pd = e("PRODUCT_DEFINITION('design','',#%d,#%d)" % (pdf, pdc))
        pds = e("PRODUCT_DEFINITION_SHAPE('','',#%d)" % pd)
        lu = e("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))")
        au = e("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))")
        su = e("(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())")
        unc = e("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),#%d,'distance_accuracy_value','')" % lu)
        gctx = e("(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#%d))GLOBAL_UNIT_ASSIGNED_CONTEXT((#%d,#%d,#%d))REPRESENTATION_CONTEXT('',''))" % (unc, lu, au, su))
        o = e("CARTESIAN_POINT('',(0.,0.,0.))"); dz = e("DIRECTION('',(0.,0.,1.))"); dx = e("DIRECTION('',(1.,0.,0.))")
        ax = e("AXIS2_PLACEMENT_3D('',#%d,#%d,#%d)" % (o, dz, dx))
        pf = "#%%d=CARTESIAN_POINT('',(%s,%s,%s));\n" % (fmt, fmt, fmt)
        breps = []
        for pname, V, F in parts:
            V = np.asarray(V, float); F = np.asarray(F, np.int64); p0 = n[0] + 1
            for s in range(0, len(V), 200000):
                fo.write(''.join(pf % ((p0 + s + k,) + tuple(v)) for k, v in enumerate(V[s:s + 200000].tolist())))
            n[0] += len(V); f0 = n[0] + 1
            for s in range(0, len(F), 200000):
                L = []
                for k, t in enumerate((F[s:s + 200000] + p0).tolist()):
                    b = f0 + 3 * (s + k)
                    L.append("#%d=POLY_LOOP('',(#%d,#%d,#%d));\n#%d=FACE_OUTER_BOUND('',#%d,.T.);\n#%d=FACE('',(#%d));\n" % (b, t[0], t[1], t[2], b + 1, b, b + 2, b + 1))
                fo.write(''.join(L))
            n[0] += 3 * len(F)
            faces = range(f0 + 2, f0 + 3 * len(F), 3)
            sh = n[0] + 1; fo.write('#%d=CLOSED_SHELL(\'\',(%s));\n' % (sh, ','.join('#%d' % x for x in faces))); n[0] = sh
            breps.append(e("FACETED_BREP('%s',#%d)" % (pname.replace("'", ''), sh)))
        rep = e("FACETED_BREP_SHAPE_REPRESENTATION('%s',(#%d,%s),#%d)" % (name, ax, ','.join('#%d' % b for b in breps), gctx))
        e("SHAPE_DEFINITION_REPRESENTATION(#%d,#%d)" % (pds, rep))
        fo.write('ENDSEC;\nEND-ISO-10303-21;\n')
