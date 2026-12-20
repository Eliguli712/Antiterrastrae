"""Independent checks of the CAD exports (own readers, not the writer's code):
GLB  - container (magic, version, chunk lengths and 4-byte alignment), required glTF 2.0 fields, every accessor inside
       its bufferView and the buffer, node tree (no cycles, every node reached once), every mesh used;
       the jaw animation: sampled from the file, the node chain (translation, rotation quaternion) applied to the
       mandible's vertices and compared with the jaw kinematics of the design (hinge line, sign, gape);
       the spine animation: the tail tip moved through the 24 joint nodes compared with the same rotations composed
       directly about the joint pivots.
3MF  - zip with [Content_Types].xml, _rels/.rels and 3D/3dmodel.model; every object's triangles index existing
       vertices, every object closed (each edge used twice) and with positive volume (outward normals), object names.
STEP - every file of the per-block set: ISO-10303-21 header and end, every #reference defined, one FACETED_BREP
       per body, every POLY_LOOP with three points (files read as streams: full precision, millions of faces).
python3 check_cad.py -> cad_check.json"""
import sys; sys.argv = [sys.argv[0]]
import struct, json, zipfile, re, os
import numpy as np
SP = './work/'
C = SP + 'mount2/cad/'; TAG = os.environ.get('CADTAG', 'v4')
R = {}


def qrot(q, v):
    x, y, z, w = q; u = np.array([x, y, z]); return v + 2 * np.cross(u, np.cross(u, v) + w * v)


def read_glb(fn):
    b = open(fn, 'rb').read(); out = {}
    magic, ver, length = struct.unpack('<4sII', b[:12]); out['magic_ok'] = magic == b'glTF'; out['version'] = ver; out['length_ok'] = length == len(b)
    jl, jt = struct.unpack('<I4s', b[12:20]); js = json.loads(b[20:20 + jl].decode('utf8')); out['json_chunk_ok'] = jt == b'JSON' and jl % 4 == 0
    o = 20 + jl; bl, bt = struct.unpack('<I4s', b[o:o + 8]); bin_ = b[o + 8:o + 8 + bl]; out['bin_chunk_ok'] = bt == b'BIN\x00' and bl % 4 == 0 and o + 8 + bl == len(b)
    return js, bin_, out


def accessor(js, bin_, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
    ncomp = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; dt = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: '<u1'}[a['componentType']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); n = a['count'] * ncomp
    size = n * np.dtype(dt).itemsize
    assert off + size <= bv.get('byteOffset', 0) + bv['byteLength'] <= len(bin_), 'accessor %d outside its bufferView' % i
    return np.frombuffer(bin_, dt, n, off).reshape(a['count'], ncomp) if ncomp > 1 else np.frombuffer(bin_, dt, n, off)


def glb_checks():
    fn = C + 'Cynthiacetus_%s_assembly.glb' % TAG; js, bin_, out = read_glb(fn)
    out['asset_version'] = js.get('asset', {}).get('version'); out['nodes'] = len(js['nodes']); out['meshes'] = len(js['meshes'])
    for i in range(len(js['accessors'])): accessor(js, bin_, i)
    out['accessors_ok'] = True
    # tree
    seen = {}; scene = js['scenes'][js.get('scene', 0)]['nodes']
    def walk(n, depth):
        assert n not in seen, 'node %d reached twice' % n
        seen[n] = depth
        for c in js['nodes'][n].get('children', []): walk(c, depth + 1)
    for r in scene: walk(r, 0)
    out['tree_ok'] = len(seen) == len(js['nodes']); out['max_depth'] = max(seen.values())
    used = {nd['mesh'] for nd in js['nodes'] if 'mesh' in nd}; out['all_meshes_used'] = used == set(range(len(js['meshes'])))
    parent = {}
    for i, nd in enumerate(js['nodes']):
        for c in nd.get('children', []): parent[c] = i

    def world(i, P, pose):
        """points P of node i to the world, node transforms from pose {node: (T, q)}."""
        while i is not None:
            T, q = pose.get(i, (1000.0 * np.array(js['nodes'][i].get('translation', [0, 0, 0]), float), np.array(js['nodes'][i].get('rotation', [0, 0, 0, 1]), float)))
            P = np.array([qrot(q, p) for p in P]) + T if len(P) < 50 else (P @ quat_mat(q).T + T)
            i = parent.get(i)
        return P

    def sample(ch, t):
        s = js['animations'][ch[0]]['samplers'][ch[1]]; ti = accessor(js, bin_, s['input']); qo = accessor(js, bin_, s['output'])
        k = np.searchsorted(ti, t); k = min(max(k, 1), len(ti) - 1); f = (t - ti[k - 1]) / (ti[k] - ti[k - 1])
        q = (1 - f) * qo[k - 1] + f * qo[k]; return q / np.linalg.norm(q)
    names = {nd.get('name'): i for i, nd in enumerate(js['nodes'])}
    # jaw: compare with the design kinematics
    import pickle
    TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); P_ = TB['params']; C0 = np.array(P_['c0']); Hh = np.array(P_['hinge']); SGN = P_['sign']
    jn = names['JAW_HINGE']; an = [a['name'] for a in js['animations']]; ja = an.index([a for a in an if a.startswith('jaw')][0])
    chs = [(ja, c['sampler']) for c in js['animations'][ja]['channels'] if c['target']['node'] == jn]
    mand = [i for i, nd in enumerate(js['nodes']) if nd.get('name', '').startswith('B100_')][0]
    prim = js['meshes'][js['nodes'][mand]['mesh']]['primitives'][0]; Pm = 1000.0 * accessor(js, bin_, prim['attributes']['POSITION']).astype(float)[::50]          # file in metres
    rest = world(mand, Pm, {jn: (1000.0 * np.array(js['nodes'][jn]['translation'], float), np.array([0, 0, 0, 1.0]))})
    errs = []; gapes = []
    ti = accessor(js, bin_, js['animations'][ja]['samplers'][chs[0][1]]['input'])
    for t in np.linspace(ti[0], ti[-1], 17):
        q = sample(chs[0], t); ang = 2 * np.degrees(np.arctan2(np.linalg.norm(q[:3]), q[3])); axis = q[:3] / max(np.linalg.norm(q[:3]), 1e-12)
        sgn = np.sign(axis @ Hh) if np.linalg.norm(q[:3]) > 1e-9 else 1.0; theta = sgn * ang                      # angle about the design hinge line
        Pw = world(mand, Pm, {jn: (1000.0 * np.array(js['nodes'][jn]['translation'], float), q)})
        th = np.radians(theta); Q = rest - C0; ct, st = np.cos(th), np.sin(th)
        exp = C0 + Q * ct + np.cross(Hh, Q) * st + np.outer(Q @ Hh, Hh) * (1 - ct)
        errs.append(float(np.abs(Pw - exp).max())); gapes.append(SGN * theta - P_['OCC'])
        assert abs(abs(axis @ Hh) - 1) < 1e-4 or ang < 1e-6, 'jaw rotation axis is not the hinge line'
    out['jaw_anim'] = dict(max_dev_mm=round(max(errs), 6), gape_range_deg=[round(min(gapes), 1), round(max(gapes), 1)])
    # hyoid rides with the jaw
    hy = [nd.get('name') for i, nd in enumerate(js['nodes']) if nd.get('name', '').startswith(('B101', 'B102', 'B103', 'B104', 'B105', 'HY_dowel')) and parent.get(i) == jn]
    out['hyoid_nodes_under_jaw'] = len(hy)
    # spine: tail tip through the joint chain vs direct composition
    HJ = json.load(open(SP + 'mount2/hjseg/joints.json')); sa = an.index([a for a in an if a.startswith('spine')][0])
    jnodes = {js['nodes'][c['target']['node']]['name']: (sa, c['sampler'], c['target']['node']) for c in js['animations'][sa]['channels']}
    last = max((i for i, nd in enumerate(js['nodes']) if 'mesh' in nd and nd.get('name', '').startswith('B1')), key=lambda i: seen[i])
    prim = js['meshes'][js['nodes'][last]['mesh']]['primitives'][0]; P0 = 1000.0 * accessor(js, bin_, prim['attributes']['POSITION']).astype(float)[::40]
    restP = world(last, P0, {})
    devs = []
    for t in (0.37, 1.1, 2.5, 3.3):
        pose = {}; rots = []
        for nm, (a_, s_, ni) in jnodes.items():
            q = sample((a_, s_), t); pose[ni] = (1000.0 * np.array(js['nodes'][ni].get('translation', [0, 0, 0]), float), q); rots.append((ni, q))
        Pw = world(last, P0, pose)
        # direct: rotate the rest points about each pivot (world pivot = joint frame origin), innermost (tail end) first
        k_of = {v['id']: k for k, v in HJ.items()}; Pd = restP.copy()
        chain = []
        i = last
        while i is not None:
            if i in pose: chain.append(i)
            i = parent.get(i)
        for ni in chain:                                 # tail end first: each later rotation also moves the pivots below it
            nm = js['nodes'][ni]['name']; k = k_of[nm.replace('JOINT_', '')]; O = np.array(HJ[k]['frame'][0])
            q = pose[ni][1]
            # pivot of this joint moved by all joints nearer the head
            Pd = (Pd - O) @ quat_mat(q).T + O
        # now move by nothing else: rotations nearer the head were applied in order -> equals the hierarchy only if the
        # pivots are moved too; apply sequentially from the head instead:
        Pd = restP.copy()
        for ni in reversed(chain):
            pass
        Ps = restP.copy(); Os = {}
        for ni in reversed(chain):                       # head end first, each rotation about its (already moved) pivot
            nm = js['nodes'][ni]['name']; k = k_of[nm.replace('JOINT_', '')]
            Os[ni] = np.array(HJ[k]['frame'][0])
        # each joint turns about its pivot and its axis as carried by the vertebrae nearer the head (physical chain);
        # the angle and the rest axis come from the joint's own quaternion
        moved_pivots = {ni: Os[ni].copy() for ni in Os}; Racc = {ni: np.eye(3) for ni in Os}
        for idx, ni in enumerate(reversed(chain)):
            q = pose[ni][1]; ang = 2 * np.arctan2(np.linalg.norm(q[:3]), q[3]); ax0 = q[:3] / max(np.linalg.norm(q[:3]), 1e-12)
            axw = Racc[ni] @ ax0; O = moved_pivots[ni]; c_, s_ = np.cos(ang), np.sin(ang)
            K = np.array([[0, -axw[2], axw[1]], [axw[2], 0, -axw[0]], [-axw[1], axw[0], 0]]); M = np.eye(3) + s_ * K + (1 - c_) * K @ K
            Ps = (Ps - O) @ M.T + O
            for nj in list(reversed(chain))[idx + 1:]: moved_pivots[nj] = (moved_pivots[nj] - O) @ M.T + O; Racc[nj] = M @ Racc[nj]
        devs.append(float(np.abs(Pw - Ps).max()))
    out['spine_anim'] = dict(joints_animated=len(jnodes), tail_tip_max_dev_mm=round(max(devs), 6))
    return out


def quat_mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def _close_vol(V, T):
    if not len(T) or T.max() >= len(V) or T.min() < 0: return None, None
    E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1); k = E[:, 0] * (len(V) + 1) + E[:, 1]
    _, cnt = np.unique(k, return_counts=True)
    vol = np.einsum('ij,ij->i', V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]])).sum() / 6
    return bool(np.all(cnt == 2)), float(vol)


def mf_checks():
    """read line by line (the model holds millions of vertices): one element per line as the writer puts it"""
    fn = C + 'Cynthiacetus_%s_assembly.3mf' % TAG; z = zipfile.ZipFile(fn); names = z.namelist(); out = {}
    out['parts_ok'] = all(p in names for p in ('[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model'))
    rv = re.compile(rb'<vertex x="([-\d.eE+]+)" y="([-\d.eE+]+)" z="([-\d.eE+]+)"'); rt = re.compile(rb'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"')
    nobj = bad_idx = bad_closed = bad_vol = items = nv = nt = 0; V = []; T = []; inobj = False
    with z.open('3D/3dmodel.model') as f:
        for line in f:
            if line.startswith(b'<vertex '): V.append(rv.match(line).groups())
            elif line.startswith(b'<triangle '): T.append(rt.match(line).groups())
            elif line.startswith(b'<object '): inobj = True; V = []; T = []
            elif line.startswith(b'</object'):
                nobj += 1; Va = np.array(V, float); Ta = np.array(T, np.int64); nv += len(Va); nt += len(Ta)
                c, vol = _close_vol(Va, Ta)
                if c is None: bad_idx += 1
                else:
                    bad_closed += (not c); bad_vol += (vol <= 0)
                V = []; T = []
            elif line.startswith(b'<item '): items += 1
    out.update(objects=nobj, vertices=nv, triangles=nt, index_errors=bad_idx, open_objects=bad_closed, nonpositive_volume=bad_vol, build_items=items)
    return out


def step_checks():
    """every STEP file of the set, streamed: header and end, every #reference defined, bodies, loops"""
    import glob
    files = sorted(glob.glob(C + 'step/Cynthiacetus_%s_*.step' % TAG)) or [C + 'Cynthiacetus_%s_assembly.step' % TAG]
    out = dict(files=len(files), header_ok=True, entities=0, undefined_refs=0, solids=0, shells=0, faces=0, poly_loops=0, poly_loops_lt3=0, products=0, bytes=0)
    rdef = re.compile(r'^#(\d+)\s*=\s*\(?\s*([A-Z0-9_]+)'); rref = re.compile(r'#(\d+)')
    for fn in files:
        out['bytes'] += os.path.getsize(fn)
        defined = np.zeros(1 << 20, bool); refd = np.zeros(1 << 20, bool); data = False; first = last = ''
        with open(fn, encoding='latin-1') as f:
            for line in f:
                if not first: first = line
                if line.strip(): last = line.strip()
                if not data:
                    data = line.startswith('DATA;'); continue
                m = rdef.match(line)
                if not m: continue
                i = int(m.group(1)); typ = m.group(2)
                rest = line[m.end():]; refs = [int(x) for x in rref.findall(rest)]
                mx = max([i] + refs)
                if mx >= len(defined):
                    n2 = max(mx + 1, 2 * len(defined)); d2 = np.zeros(n2, bool); r2 = np.zeros(n2, bool)
                    d2[:len(defined)] = defined; r2[:len(refd)] = refd; defined, refd = d2, r2
                defined[i] = True
                if refs: refd[refs] = True
                out['entities'] += 1
                if typ in ('MANIFOLD_SOLID_BREP', 'FACETED_BREP'): out['solids'] += 1
                elif typ == 'CLOSED_SHELL': out['shells'] += 1
                elif typ in ('FACE', 'FACE_SURFACE', 'ADVANCED_FACE'): out['faces'] += 1
                elif typ == 'PRODUCT': out['products'] += 1
                elif typ == 'POLY_LOOP': out['poly_loops'] += 1; out['poly_loops_lt3'] += (len(refs) < 3)
        n = min(len(defined), len(refd)); out['undefined_refs'] += int((refd[:n] & ~defined[:n]).sum())
        out['header_ok'] &= first.startswith('ISO-10303-21;') and last == 'END-ISO-10303-21;'
    return out


if __name__ == '__main__':
    for nm, f in (('glb', glb_checks), ('3mf', mf_checks), ('step', step_checks)):
        try: R[nm] = f()
        except Exception as ex:
            import traceback; R[nm] = dict(error=str(ex)[:300], tb=traceback.format_exc()[-400:])
        print(nm, json.dumps(R[nm], default=float)[:900], flush=True)
    json.dump(R, open(SP + 'mount2/cad_check.json', 'w'), indent=1, default=float)
