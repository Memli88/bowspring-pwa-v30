#!/usr/bin/env python3
"""Builds the figure (athletic adult woman, MakeHuman CC0 base mesh) on the app's skeleton and writes
assets/figure.bin, assets/skin.jpg, assets/eye.png, assets/hair.png and assets/scalp.jpg.

  node tools/export-rig.mjs > tools/bind.json
  python3 tools/bake_figure.py          (needs numpy, scipy, Pillow, scikit-image)

Bind pose: Y up, +Z front, figure's right side = -X, arms 55 degrees from the body."""
import json, struct, os, gzip
import numpy as np
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes

HERE = os.path.dirname(os.path.abspath(__file__))
J = json.load(open(os.path.join(HERE, 'bind.json')))
BONES = ['pelvis', 's0', 's1', 's2', 's3', 'neck', 'head', 'clavR', 'clavL', 'uaR', 'faR', 'twR', 'uaL', 'faL', 'twL',
         'thR', 'snR', 'ftR', 'thL', 'snL', 'ftL', 'handR', 'handL', 'hipR', 'hipL', 'kneeR', 'kneeL', 'elbR', 'elbL', 'shoR', 'shoL']
B = {n: i for i, n in enumerate(BONES)}
MUSCLES = ['gmax', 'gmed', 'quad', 'ham', 'add', 'calf', 'tib', 'foot', 'erec', 'mult', 'obl', 'serr', 'lat', 'trap', 'pec',
           'delt', 'tri', 'bic', 'fore', 'cuff', 'rect', 'tva', 'pelv', 'diaph']
A = lambda v: np.array(v, dtype=np.float64)
norm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


# ------------------------------------------------------------------ distance fields (for the skull of the bone schematic)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

def ellipsoid(P, c, r, R=None):
    q = P - A(c)
    if R is not None: q = q @ R
    r = A(r)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / (k1 + 1e-12)

def cone(P, a, b, ra, rb):
    a, b = A(a), A(b); ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)

# ------------------------------------------------------------------ meshing helpers
def mesh(fn, lo, hi, h, smooth_iter=6):
    axes = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    G = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    vol = np.concatenate([fn(G[i:i + 24]) for i in range(0, len(G), 24)], 0).astype(np.float32)
    V, F, _, _ = marching_cubes(vol, 0.0, spacing=(h, h, h))
    V = V + A(lo); F = F.astype(np.int64)
    # merge near-identical vertices left by marching cubes
    key = np.round(V / (h * .30)).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    V = V[first]; F = inv.reshape(-1)[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    adj = adjacency(len(V), F)
    for _ in range(smooth_iter):                 # Taubin smoothing: removes voxel terraces without shrinking
        V = V + .50 * (adj @ V - V); V = V - .53 * (adj @ V - V)
    e = h * .5
    N = norm(np.stack([fn(V + A(o) * e) - fn(V - A(o) * e) for o in ([1, 0, 0], [0, 1, 0], [0, 0, 1])], -1))
    fnrm = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if np.mean(np.sum(fnrm * N[F[:, 0]], 1) > 0) < .5: F = F[:, [0, 2, 1]]
    return V, F, N

# ------------------------------------------------------------------ skeleton frames
def arm_frame(side):
    sh, el, wr = A(J[side]['sh']), A(J[side]['elbow']), A(J[side]['wrist'])
    d1, d2 = norm(el - sh), norm(wr - el); front = A([0, 0, 1])
    u1 = norm(front - d1 * (front @ d1)); u2 = norm(front - d2 * (front @ d2))
    return sh, el, wr, d1, d2, u1, u2

def leg_frame(side):
    hp, kn, an = A(J[side]['hip']), A(J[side]['knee']), A(J[side]['ankle'])
    d1, d2 = norm(kn - hp), norm(an - kn); front = A([0, 0, 1])
    f1 = norm(front - d1 * (front @ d1)); f2 = norm(front - d2 * (front @ d2))
    out = A([-1 if side == 'R' else 1, 0, 0])
    o1 = norm(out - d1 * (out @ d1) - f1 * (out @ f1)); o2 = norm(out - d2 * (out @ d2) - f2 * (out @ f2))
    return hp, kn, an, d1, d2, f1, f2, o1, o2

def adjacency(n, F):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    M = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr(); M.data[:] = 1
    deg = np.asarray(M.sum(1)).ravel(); M.data /= np.repeat(deg, np.diff(M.indptr))
    return M

def chain_weights(s, table):
    """piecewise-linear blend along a bone chain. table: [(position, bone index), ...]"""
    W = np.zeros((len(s), len(BONES)))
    pos = A([p for p, _ in table])
    for i, (p, b) in enumerate(table):
        e = np.zeros(len(table)); e[i] = 1
        W[:, b] += np.interp(s, pos, e)
    return W

# ------------------------------------------------------------------ muscle map
def muscle_map(V, N, label):
    n = len(V); x, y, z = V[:, 0], V[:, 1], V[:, 2]; ax = np.abs(x)
    W = np.zeros((n, 48)); FIB = np.zeros((n, 48))
    torsoM = (label <= 1)
    front = smooth(-.05, .45, N[:, 2]); back = smooth(-.05, .45, -N[:, 2])

    def blob(cx, cy, rx, ry, angle=0.0):
        c, s = np.cos(angle), np.sin(angle)
        u = (ax - cx) * c + (y - cy) * s; v = -(ax - cx) * s + (y - cy) * c
        return 1 - smooth(.72, 1.12, np.sqrt((u / rx) ** 2 + (v / ry) ** 2))

    def put(name, w, fib, mask=None):
        m = MUSCLES.index(name)
        for side, sm in ((0, x <= 0), (1, x > 0)):
            ww = w * sm * (torsoM if mask is None else mask)
            sel = ww > W[:, m + 24 * side]
            W[sel, m + 24 * side] = ww[sel]; FIB[sel, m + 24 * side] = fib[sel]

    anyT = torsoM | (label == 2) | (label == 3)          # hips: torso and top of the thighs
    put('gmax', blob(.075, .882, .082, .088, -.5) * back, (ax * .55 + y * .83), anyT)
    put('gmed', blob(.135, .955, .048, .052) * np.maximum(back, smooth(.3, .8, np.abs(N[:, 0]))), (ax * .9 - y * .4), anyT)
    put('erec', blob(.032, 1.165, .030, .215) * back, ax)
    put('mult', blob(.010, 1.035, .013, .090) * back, ax + y * .35)
    put('lat', blob(.092, 1.170, .052, .130, -.45) * np.maximum(back, smooth(.4, .8, np.abs(N[:, 0])) * (z < -.01)), np.arctan2(y - 1.33, ax - .17) * .12)
    tw = (1 - smooth(.80, 1.08, ax / (.026 + .125 * np.clip(1 - np.abs(y - 1.375) / np.where(y > 1.375, .11, .165), 0, 1)))) * smooth(1.215, 1.235, y)
    put('trap', tw * smooth(-.25, .25, -N[:, 2]), np.arctan2(y - 1.37, .17 - ax) * .14)
    put('cuff', blob(.112, 1.298, .040, .042, .3) * back, np.arctan2(y - 1.34, .17 - ax) * .1)
    put('pec', blob(.078, 1.322, .072, .038, .25) * front, np.arctan2(y - 1.33, .175 - ax) * .14)
    put('serr', blob(.122, 1.205, .030, .065, -.5) * smooth(-.25, .2, N[:, 2]) * smooth(.3, .7, np.abs(N[:, 0])), y * 2.2 - ax)
    put('obl', blob(.104, 1.085, .040, .085, -.25) * smooth(-.35, .1, N[:, 2]), ax * .75 + y * .66)
    # rectus abdominis with tendinous intersections
    rect = (1 - smooth(.80, 1.10, np.abs(ax - .030) / .022)) * smooth(.940, .965, y) * (1 - smooth(1.160, 1.182, y))
    for yy in (1.000, 1.055, 1.108): rect *= smooth(.0025, .0085, np.abs(y - yy))
    put('rect', rect * front, ax)
    put('tva', blob(.078, 1.008, .050, .032) * front, y)
    put('pelv', blob(.0, .835, .050, .040) * smooth(-.6, .1, N[:, 2]) * (z > -.03), y)
    put('diaph', (1 - smooth(.8, 1.1, np.abs(y - (1.178 - 1.2 * ax * ax)) / .011)) * (ax < .10) * front, ax)

    for li, side, si in ((2, 'R', 0), (3, 'L', 1)):
        hp, kn, an, d1, d2, f1, f2, o1, o2 = leg_frame(side)
        for name, frame, t0, t1, th0, half, r, lm in (
                ('quad', 1, .045, .405, 18, 62, .060, None), ('ham', 1, .085, .390, 180, 55, .060, None),
                ('add', 1, .030, .300, -92, 38, .065, None), ('calf', 2, .035, .235, 180, 68, .045, None),
                ('calf', 2, .210, .385, 180, 22, .030, None), ('tib', 2, .045, .310, 38, 32, .040, None)):
            a, d, f, o = (hp, d1, f1, o1) if frame == 1 else (kn, d2, f2, o2)
            q = V - a; t = q @ d; th = np.degrees(np.arctan2(q @ o, q @ f))
            da = np.abs((th - th0 + 180) % 360 - 180)
            w = smooth(t0 - .012, t0 + .030, t) * (1 - smooth(t1 - .035, t1 + .010, t)) * (1 - smooth(half * .72, half * 1.08, da))
            if name == 'quad':                      # separate the quadriceps heads
                w *= 1 - .75 * (1 - smooth(2, 9, np.abs(th - 14 - 40 * (t - .2)))) * smooth(.12, .2, t)
            if name in ('ham', 'calf') and half > 30: w *= 1 - .7 * (1 - smooth(3, 10, da))
            m = MUSCLES.index(name)
            ww = w * (label == li)
            sel = ww > W[:, m + 24 * si]; W[sel, m + 24 * si] = ww[sel]; FIB[sel, m + 24 * si] = np.radians(th)[sel] * r

    for li, side, si in ((4, 'R', 0), (5, 'L', 1)):
        sh, el, wr, d1, d2, u1, u2 = arm_frame(side)
        outv = A([-1 if side == 'R' else 1, 0, 0])
        for name, frame, t0, t1, th0, half, r in (
                ('delt', 1, -.030, .115, 0, 400, .040), ('bic', 1, .095, .255, 0, 70, .034), ('tri', 1, .075, .265, 180, 95, .036),
                ('fore', 2, .010, .185, 0, 400, .028)):
            a, d, u = (sh, d1, u1) if frame == 1 else (el, d2, u2)
            o = norm(outv - d * (outv @ d) - u * (outv @ u))
            q = V - a; t = q @ d; th = np.degrees(np.arctan2(q @ o, q @ u))
            da = np.abs((th - th0 + 180) % 360 - 180)
            w = smooth(t0 - .012, t0 + .022, t) * (1 - smooth(t1 - .040, t1 + .008, t)) * (1 - smooth(half * .72, half * 1.08, da))
            if name == 'delt': w = (1 - smooth(.080, .118, t + .022 * np.cos(np.radians(th - 90)) * -1)) * smooth(-.062, -.030, t)
            if name == 'fore': w *= 1 - .7 * (1 - smooth(4, 14, np.abs((th - 90) % 180 - 90)))
            lm = (label == li) | ((label == 0) & (name == 'delt') & (np.linalg.norm(V - sh, axis=1) < .085))
            m = MUSCLES.index(name); ww = w * lm
            sel = ww > W[:, m + 24 * si]; W[sel, m + 24 * si] = ww[sel]; FIB[sel, m + 24 * si] = np.radians(th)[sel] * r

    order = np.argsort(-W, 1)[:, :2]; w2 = np.take_along_axis(W, order, 1); f2 = np.take_along_axis(FIB, order, 1)
    mus = np.stack([order[:, 0], np.round(w2[:, 0] * 255), order[:, 1], np.round(w2[:, 1] * 255)], 1).astype(np.uint8)
    return mus, f2[:, 0]

# ------------------------------------------------------------------ clothing & colour
SKIN = A([.86, .645, .535])

def clothing(V, N, label):
    x, y, z = V[:, 0], V[:, 1], V[:, 2]; ax = np.abs(x)
    n = len(V); cloth = np.full(n, -.05); ctype = np.zeros(n)
    low = (label == 0) | (label == 2) | (label == 3)
    waist = 1.028 + .016 * smooth(-.02, -.09, z) - .010 * smooth(.03, .07, z)
    legs = np.minimum(waist - y, y - .165)
    cloth = np.where(low, legs, cloth)
    top_front = 1.312 + 5.0 * np.minimum(ax, .075) ** 2
    top = np.where(z > -.025, top_front, 1.318 + 3.0 * np.minimum(ax, .075) ** 2)
    band = np.minimum(np.minimum(y - 1.168, top - y), .150 - .50 * np.maximum(y - 1.235, 0) - ax)      # armhole
    strap = np.minimum(np.minimum(.0125 - np.abs(ax - (.078 + .10 * np.clip(1.40 - y, 0, .1))), y - 1.29), 1.47 - y)
    bra = np.maximum(band, strap)
    up = (label == 0) | (label == 1) | (label == 4) | (label == 5)
    use = up & (bra > cloth) & (y > 1.10) & (ax < .16)
    cloth = np.where(use, bra, cloth); ctype = np.where(use, 1.0, ctype)
    trim = np.where(ctype == 0, y - (waist - .032), .018 - (y - 1.168))       # waistband / underband
    trim = np.where((ctype == 1) & (y > 1.26), -.05, trim)
    return np.clip(cloth, -.05, .05), ctype, np.clip(trim, -.05, .05)


exec(open(os.path.join(HERE, 'bake_bones.py'), encoding='utf-8').read())
exec(open(os.path.join(HERE, 'mh_figure.py'), encoding='utf-8').read())

if __name__ == '__main__':
    main()
