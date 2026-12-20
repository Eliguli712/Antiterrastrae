"""Compact, full-precision mesh encoding for the viewer: positions as integers of 0.0001 mm, each stored as the
difference to the previous vertex, triangle indices likewise as differences; the whole file deflated (raw). The page
adds the differences back up, so the meshes arrive at 0.0001 mm, the precision of the print files, with no vertex
merged or dropped."""
import numpy as np, json, struct, zlib, base64

QUANT = 1e-4


def encode(entries):
    """entries: [(id, V, F, meta dict)] -> (header list, body bytes)"""
    body = bytearray(); hdr = []
    for eid, V, F, meta in entries:
        Q = np.round(np.asarray(V, float) / QUANT).astype(np.int64)
        assert np.abs(Q).max() < 2 ** 31 - 1, eid
        dq = np.diff(Q, axis=0, prepend=np.zeros((1, 3), np.int64)).astype('<i4')
        fi = np.asarray(F, np.int64).reshape(-1); di = np.diff(fi, prepend=0).astype('<i4')
        po = len(body); body += dq.tobytes(); io_ = len(body); body += di.tobytes()
        d = dict(id=eid, nv=int(len(V)), nt=int(len(F)), p=po, i=io_); d.update(meta or {}); hdr.append(d)
    return hdr, bytes(body)


def blob(magic, header, body):
    h = json.dumps(header, ensure_ascii=False, separators=(',', ':')).encode(); h += b' ' * ((-len(h)) % 4)
    return magic + struct.pack('<II', 2, len(h)) + h + body


def deflate_raw(b):
    c = zlib.compressobj(9, zlib.DEFLATED, -15); return c.compress(b) + c.flush()


def json_wrap(z, n):
    """deflated bytes as a small JSON document (for hosts that serve no raw binary)"""
    return json.dumps(dict(v=1, z='deflate-raw', n=n, b64=base64.b64encode(z).decode()))


def decode(buf):
    """inverse of blob(encode(...)) after inflating; for tests"""
    assert buf[:4] in (b'CYG2', b'CYN2'); hl = struct.unpack('<I', buf[8:12])[0]; h = json.loads(buf[12:12 + hl]); base = 12 + hl
    out = {}
    for e in (h['entries'] if 'entries' in h else h['parts']):
        dq = np.frombuffer(buf, '<i4', e['nv'] * 3, base + e['p']).reshape(-1, 3); V = np.cumsum(dq.astype(np.int64), 0) * QUANT
        di = np.frombuffer(buf, '<i4', e['nt'] * 3, base + e['i']); F = np.cumsum(di.astype(np.int64)).reshape(-1, 3)
        out[e['id']] = (V, F)
    return h, out
