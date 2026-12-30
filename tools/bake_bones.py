# Female bone schematic (hand, foot and body). Executed inside bake_figure.py's namespace.

BONE_C = A([.93, .895, .80]); CART_C = A([.66, .80, .86]); NAIL_C = A([.93, .66, .63])

def top4(W):
    idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    wb = np.round(w * 255).astype(np.int32); wb[:, 0] += 255 - wb.sum(1)
    if idx.shape[1] < 4:
        pad = 4 - idx.shape[1]; idx = np.pad(idx, ((0, 0), (0, pad))); wb = np.pad(wb, ((0, 0), (0, pad)))
    return idx.astype(np.uint8), np.clip(wb, 0, 255).astype(np.uint8)

HJ = [[A(p) for p in c] for c in J['hand']['joints']]
HR = J['hand']['r']

def seg_param(P, chain):
    """closest point on a polyline: (distance, arc length)"""
    best = np.full(len(P), 1e9); arc = np.zeros(len(P)); acc = 0
    for a, b in zip(chain[:-1], chain[1:]):
        a, b = A(a), A(b); ab = b - a; L = np.linalg.norm(ab)
        t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(P - a - t[:, None] * ab, axis=1)
        sel = d < best; best[sel] = d[sel]; arc[sel] = acc + t[sel] * L; acc += L
    return best, arc

def vnormals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], fn)
    return norm(N)

def spline(pts, rad, sub=6):
    P = A(pts); R = A(rad)
    if R.ndim == 1: R = R[:, None]
    k = len(P); out = []; rr = []
    for i in range(k - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, k - 1)]
        for j in range(sub):
            t = j / sub
            out.append(.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
            rr.append(R[i] * (1 - t) + R[i + 1] * t)
    out.append(P[-1]); rr.append(R[-1])
    return A(out), A(rr)

def tube(pts, rad, seg=9, sub=6, ref=None):
    P, R = spline(pts, rad, sub)
    T = norm(np.gradient(P, axis=0))
    u = A(ref) if ref is not None else (A([0, 0, 1]) if abs(T[0][2]) < .9 else A([1, 0, 0]))
    U = []
    for t in T:
        u = norm(u - t * (u @ t)); U.append(u)
    U = A(U); Vv = np.cross(T, U)
    P = np.concatenate([[P[0] - T[0] * R[0].min() * .7], [P[0] - T[0] * R[0].min() * .35], P, [P[-1] + T[-1] * R[-1].min() * .35], [P[-1] + T[-1] * R[-1].min() * .7]])
    R = np.concatenate([[R[0] * .35], [R[0] * .8], R, [R[-1] * .8], [R[-1] * .35]])
    U = np.concatenate([U[:1], U[:1], U, U[-1:], U[-1:]]); Vv = np.concatenate([Vv[:1], Vv[:1], Vv, Vv[-1:], Vv[-1:]])
    a = np.arange(seg) / seg * 2 * np.pi
    ru = R[:, 0]; rv = R[:, -1]
    V = P[:, None, :] + U[:, None, :] * (np.cos(a)[None, :] * ru[:, None])[..., None] + Vv[:, None, :] * (np.sin(a)[None, :] * rv[:, None])[..., None]
    m = len(P); V = V.reshape(-1, 3); F = []
    for i in range(m - 1):
        for j in range(seg):
            x, y = i * seg + j, i * seg + (j + 1) % seg
            F += [[x, y, x + seg], [y, y + seg, x + seg]]
    c0, c1 = len(V), len(V) + 1
    V = np.concatenate([V, [P[0] - T[0] * R[0].min() * .2], [P[-1] + T[-1] * R[-1].min() * .2]])
    for j in range(seg):
        F += [[c0, (j + 1) % seg, j], [c1, (m - 1) * seg + j, (m - 1) * seg + (j + 1) % seg]]
    return V, np.array(F, dtype=np.int64)

def ball(c, r, R=None, lat=8, lon=12):
    V = []
    for i in range(lat + 1):
        th = i / lat * np.pi
        for j in range(lon):
            ph = j / lon * 2 * np.pi
            V.append([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)])
    V = A(V) * A(r)
    if R is not None: V = V @ A(R).T
    V = V + A(c); F = []
    for i in range(lat):
        for j in range(lon):
            a, b = i * lon + j, i * lon + (j + 1) % lon
            F += [[a, b, a + lon], [b, b + lon, a + lon]]
    return V, np.array(F, dtype=np.int64)

def plate(fn, nu, nv, th, flip=False):
    G = A([[fn(i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)])
    du = np.gradient(G, axis=0); dv = np.gradient(G, axis=1)
    Nn = norm(np.cross(du, dv))
    if flip: Nn = -Nn
    top = (G + Nn * th / 2).reshape(-1, 3); bot = (G - Nn * th / 2).reshape(-1, 3)
    V = np.concatenate([top, bot]); m = len(top); F = []
    w = nv + 1
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = i * w + j, i * w + j + 1, (i + 1) * w + j, (i + 1) * w + j + 1
            F += [[a, c, b], [b, c, d], [m + a, m + b, m + c], [m + b, m + d, m + c]]
    ring = [j for j in range(w)] + [i * w + nv for i in range(1, nu + 1)] + [nu * w + j for j in range(nv - 1, -1, -1)] + [i * w for i in range(nu - 1, 0, -1)]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]
        F += [[a, b, m + a], [b, m + b, m + a]]
    return V, np.array(F, dtype=np.int64)

class Parts:
    def __init__(self, nb): self.V = []; self.F = []; self.N = []; self.C = []; self.W = []; self.n = 0; self.nb = nb
    def add(self, VF, weight, color=BONE_C):
        V, F = VF
        F = F.copy()
        vol = np.sum(np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])))
        if vol < 0: F = F[:, [0, 2, 1]]
        W = np.zeros((len(V), self.nb))
        if callable(weight): W = weight(V)
        else: W[:, weight] = 1
        self.V.append(V); self.F.append(F + self.n); self.N.append(vnormals(V, F)); self.C.append(np.tile(color, (len(V), 1))); self.W.append(W); self.n += len(V)
    def done(self):
        V = np.concatenate(self.V); F = np.concatenate(self.F); N = np.concatenate(self.N); C = np.concatenate(self.C)
        bi, bw = top4(np.concatenate(self.W))
        return V, F, N, C, bi, bw

# ------------------------------------------------------------------ hand & foot bones
def build_hand_bones():
    P = Parts(20)
    for f in range(5):
        c = HJ[f]
        for s in range(len(c) - 1):
            a, b = c[s], c[s + 1]; d = norm(b - a); L = np.linalg.norm(b - a)
            last = s == len(c) - 2
            r = .0046 if s == 0 else (.0040 if not last else .0032)
            pts = [a + d * .0016, a + d * L * .18, a + d * L * .5, a + d * L * .82, b - d * (.0016 if not last else .002)]
            rad = [r, r * .62, r * .52, r * .62, r * (.92 if not last else .55)]
            bone = (17 + s) if f == 4 else (1 + f * 4 + s)
            P.add(tube(pts, rad, seg=8, sub=3), bone)
    for c, r in (((.014, 0, .016), .0062), ((.002, 0, .017), .0066), ((-.011, 0, .016), .0062), ((.016, -.001, .004), .0066),
                 ((.003, .001, .006), .0064), ((-.010, 0, .005), .0062), ((-.018, -.004, .010), .0045), ((.018, -.004, .019), .0056)):
        P.add(ball(c, [r, r * .85, r], lat=6, lon=10), 0)
    return P.done()

TOES = [(.0225, .0128, .0118, .178), (.0050, .0094, .0086, .180), (-.0090, .0088, .0080, .173), (-.0225, .0084, .0077, .165), (-.0355, .0080, .0074, .154)]

def build_foot_bones():
    P = Parts(2)
    P.add(tube([[0, -.050, -.052], [0, -.042, -.030], [-.002, -.036, .000], [-.006, -.038, .016]], [.0135, .0165, .0110, .0095], seg=10), 0)  # heel bone
    P.add(ball([0, -.014, .000], [.0155, .012, .020]), 0)                                                                                    # talus
    for c, r in (((.010, -.028, .030), .0095), ((-.014, -.040, .032), .0095), ((.014, -.036, .050), .0080), ((.001, -.035, .051), .0075), ((-.011, -.040, .050), .0075)):
        P.add(ball(c, [r, r * .8, r], lat=6, lon=10), 0)
    for i, (x, r0, r1, tip) in enumerate(TOES):
        base = [x * .62, -.038 - i * .0045, .056 - i * .002]; head = [x * .97, -.0715 + r0 + .001, .124 - i * .0045]
        mid = [(base[0] + head[0]) / 2, (base[1] + head[1]) / 2 + .006, (base[2] + head[2]) / 2]
        rr = .0062 if i == 0 else .0042
        P.add(tube([base, mid, head], [rr * 1.15, rr * .7, rr * 1.1], seg=8, sub=4), 0)
        a = A(head) + A([0, 0, .006]); b = A([x * 1.04, -.0720 + r1, tip - r1 * .8]); m = (a + b) / 2
        r = .0048 if i == 0 else .0031
        P.add(tube([a, a + (m - a) * .55, m, m + (b - m) * .5, b], [r, r * .7, r, r * .65, r * .7], seg=7, sub=2), 1)
    return P.done()

# ------------------------------------------------------------------ skeleton (female proportions: wide flared pelvis, tapered ribcage)
def torso_w(V):
    return chain_weights(V[:, 1], [(.93, B['pelvis']), (1.035, B['s0']), (1.135, B['s1']), (1.24, B['s2']), (1.35, B['s3']), (1.455, B['neck']), (1.525, B['head'])])

def rigid_at(y):
    def f(V):
        w = torso_w(np.tile([0, y, 0], (1, 1)).astype(float))
        return np.tile(w, (len(V), 1))
    return f

def spine_z(y):
    return np.interp(y, [.99, 1.05, 1.12, 1.19, 1.26, 1.32, 1.375, 1.41, 1.47, 1.53], [-.058, -.040, -.047, -.064, -.071, -.067, -.054, -.040, -.030, -.026])

def build_skeleton():
    P = Parts(len(BONES))
    # ---- spine: 5 lumbar, 12 thoracic, 7 cervical
    levels = [(1.006 + i * .0270, .0185 - i * .0006, .0185, 'L') for i in range(5)] + \
             [(1.140 + i * .0214, .0150 - i * .00035, .0140, 'T') for i in range(12)] + \
             [(1.398 + i * .0175, .0112 - i * .0002, .0110, 'C') for i in range(7)]
    for y, r, h, kind in levels:
        z = float(spine_z(y)); w = rigid_at(y)
        P.add(tube([[0, y - h * .36, z + .004], [0, y + h * .36, z + .004]], [r, r], seg=12, sub=2), w)
        drop = .016 if kind == 'T' else .006
        P.add(tube([[0, y, z - r * .5], [0, y - drop * .5, z - r - .006], [0, y - drop, z - r - (.014 if kind != 'C' else .009)]], [.0050, .0038, .0034], seg=7, sub=3), w)
        for s in (-1, 1):
            out = .030 if kind == 'L' else (.022 if kind == 'T' else .018)
            P.add(tube([[s * r * .6, y, z - .006], [s * out, y, z - .014]], [.0040, .0032], seg=6, sub=2), w)
    # ---- ribs
    W_ = [.050, .072, .089, .100, .107, .111, .113, .112, .108, .101, .090, .072]
    front = [(.016, 1.342, .030), (.015, 1.320, .040), (.014, 1.297, .048), (.014, 1.275, .052), (.015, 1.253, .054), (.015, 1.233, .054), (.016, 1.216, .052),
             (.033, 1.199, .050), (.055, 1.180, .045), (.075, 1.166, .034), (.086, 1.146, -.014), (.066, 1.136, -.050)]
    for i in range(12):
        yv = 1.378 - i * .0208; zv = float(spine_z(yv)); W = W_[i]; fx, fy, fz = front[i]
        for s in (-1, 1):
            if i < 10:
                zf = np.interp(fy, [1.17, 1.22, 1.30, 1.345], [.040, .056, .052, .032])
                side_y = yv + (fy - yv) * .52
                pts = [[s * .016, yv, zv - .004], [s * W * .48, yv - .004, zv - .026], [s * W * .86, yv + (fy - yv) * .22, zv - .010],
                       [s * W, side_y, -.012], [s * W * .84, yv + (fy - yv) * .80, zf - .026]]
                end = [s * max(fx, W * .48), fy + (.004 if i < 7 else 0), min(zf - .004, fz)]
                pts.append(end)
                P.add(tube(pts, [.0046] * len(pts), seg=7, sub=4), torso_w)
                if i < 7: P.add(tube([end, [s * fx, fy, fz]], [.0042, .0040], seg=7, sub=3), torso_w, CART_C)
            else:
                pts = [[s * .016, yv, zv - .004], [s * W * .55, yv - .008, zv - .020], [s * W * .92, yv - .016, zv + .012], [s * fx, fy, fz]]
                P.add(tube(pts, [.0042, .0042, .0038, .0026], seg=7, sub=4), torso_w)
    for s in (-1, 1):   # costal arch
        P.add(tube([[s * .010, 1.214, .056], [s * .033, 1.199, .050], [s * .055, 1.180, .045], [s * .075, 1.166, .034]], [.0042, .0040, .0036, .0030], seg=7), torso_w, CART_C)
    P.add(tube([[0, 1.352, .026], [0, 1.322, .040], [0, 1.262, .055], [0, 1.214, .057]], [[.017, .0055], [.011, .0050], [.0105, .0048], [.0065, .0040]], seg=12, ref=[1, 0, 0]), torso_w)
    P.add(tube([[0, 1.214, .057], [0, 1.192, .055]], [.0048, .0022], seg=8), torso_w, CART_C)

    for side, s in (('R', -1), ('L', 1)):
        sh, el, wr, d1, d2, u1, u2 = arm_frame(side)
        clav = B['clav' + side]
        def cw(V, s=s, clav=clav):
            W = np.zeros((len(V), len(BONES))); t = smooth(.02, .06, V[:, 0] * s)
            W[:, clav] = t; W[:, B['s3']] = 1 - t
            return W
        P.add(tube([[s * .020, 1.347, .030], [s * .062, 1.359, .038], [s * .115, 1.378, .006], [s * .158, 1.392, -.022]], [.0088, .0062, .0060, .0078], seg=9), cw)
        # ---- shoulder blade
        sup, inf, gl = A([s * .052, 1.362, -.082]), A([s * .078, 1.242, -.094]), A([s * .140, 1.350, -.046])
        def sc(u, v, sup=sup, inf=inf, gl=gl, s=s):
            a = sup * (1 - u) + inf * u; b = a * (1 - v) + gl * v
            return b + A([0, 0, -.010 * np.sin(np.pi * v) * np.sin(np.pi * (.15 + .7 * u))])
        P.add(plate(sc, 10, 8, .0042), clav)
        for a, b in ((sup, inf), (inf, gl), (sup, gl)):
            P.add(tube([a, (a + b) / 2 + A([0, 0, -.001]), b], [.0046, .0040, .0050], seg=7), clav)
        P.add(tube([[s * .058, 1.330, -.096], [s * .105, 1.352, -.090], [s * .150, 1.382, -.062], [s * .166, 1.395, -.028]], [.0044, .0058, .0075, .0090], seg=8), clav)
        P.add(ball(gl, [.010, .016, .012]), clav)
        # ---- humerus
        ax = lambda t, o=(0, 0, 0): sh + d1 * t + A(o)
        P.add(ball(sh + A([-s * .006, .002, 0]), [.0205, .0205, .0205]), B['ua' + side])
        P.add(tube([ax(.004, (s * .006, 0, 0)), ax(.035), ax(.10), ax(.18), ax(.245), ax(.272)], [.0170, .0118, .0094, .0092, .0112, .0125], seg=10), B['ua' + side])
        out = norm(A([s, 0, 0]) - d1 * (d1[0] * s))
        P.add(tube([el - d1 * .012 - out * .024, el - d1 * .006 + out * .022], [.0095, .0100], seg=9), B['ua' + side])
        # ---- ulna (medial, hinge) and radius (lateral, turns with the hand)
        o2 = norm(A([s, 0, 0]) - d2 * (d2[0] * s))
        e = lambda t, lat, fr=0: el + d2 * t + o2 * lat + u2 * fr
        P.add(tube([e(-.010, -.008, -.012), e(.012, -.011, -.004), e(.07, -.012), e(.16, -.012), e(.230, -.0125), e(.243, -.0135)],
                   [.0100, .0096, .0064, .0050, .0046, .0064], seg=9), B['fa' + side])
        def rw(V, el=el, d2=d2, side=side):
            t = (V - el) @ d2; k = smooth(.035, .225, t)
            W = np.zeros((len(V), len(BONES))); W[:, B['fa' + side]] = 1 - k; W[:, B['tw' + side]] = k
            return W
        P.add(tube([e(.012, .009), e(.045, .0115), e(.11, .0150), e(.18, .0145), e(.228, .0115), e(.244, .0095)],
                   [.0076, .0058, .0054, .0062, .0096, .0112], seg=9, sub=5), rw)
        # ---- pelvis
        def ilium(u, v, s=s):
            crest, _ = spline([[s * .112, .978, .044], [s * .130, 1.004, .014], [s * .124, 1.014, -.026], [s * .090, 1.012, -.056], [s * .046, .984, -.070]], [1] * 5, 20)
            base, _ = spline([[s * .086, .933, .030], [s * .092, .944, .004], [s * .086, .946, -.022], [s * .066, .940, -.046], [s * .038, .946, -.064]], [1] * 5, 20)
            i = int(round(u * (len(crest) - 1)))
            p = base[i] * (1 - v) + crest[i] * v
            return p + A([-s * .014 * np.sin(np.pi * v) * np.sin(np.pi * u), 0, 0])
        P.add(plate(ilium, 16, 7, .0055), B['pelvis'])
        P.add(tube([[s * .112, .978, .046], [s * .131, 1.004, .014], [s * .125, 1.015, -.026], [s * .090, 1.013, -.058], [s * .044, .985, -.071]], [.0075, .0062, .0062, .0062, .0070], seg=9), B['pelvis'])
        P.add(tube([[s * .112, .978, .044], [s * .096, .945, .036], [s * .090, .926, .026]], [.0072, .0058, .0075], seg=8), B['pelvis'])
        hip = A(J[side]['hip'])
        outh = norm(A([s, -.45, .12])); a1 = norm(np.cross(outh, [0, 0, 1])); a2 = np.cross(outh, a1)
        ring = [hip + outh * .004 + (a1 * np.cos(t) + a2 * np.sin(t)) * .0255 for t in np.linspace(0, 2 * np.pi, 13)]
        P.add(tube(ring, [.0072] * len(ring), seg=8, sub=3), B['pelvis'])
        P.add(tube([[s * .074, .920, .022], [s * .050, .895, .044], [s * .022, .882, .053], [s * .004, .880, .054]], [.0085, .0064, .0062, .0075], seg=9), B['pelvis'])
        P.add(tube([[s * .076, .896, -.012], [s * .064, .860, -.030], [s * .050, .838, -.028], [s * .036, .842, .000], [s * .020, .858, .032], [s * .005, .872, .052]],
                   [.0095, .0095, .0105, .0062, .0056, .0068], seg=9), B['pelvis'])
        P.add(tube([[s * .066, .930, -.040], [s * .046, .962, -.064]], [.0100, .0110], seg=8), B['pelvis'])
        # ---- femur, kneecap, tibia, fibula
        hp, kn, an, e1, e2, f1, f2, o1, o2l = leg_frame(side)
        th, sn = B['th' + side], B['sn' + side]
        P.add(ball(hp, [.0215, .0215, .0215]), th)
        troch = hp + A([s * .040, -.028, -.008])
        P.add(tube([hp, hp + A([s * .022, -.016, -.006]), troch], [.0125, .0120, .0150], seg=10), th)
        P.add(ball(troch + A([s * .002, .006, -.002]), [.0135, .017, .0135]), th)
        fx = lambda t, o=0, fr=0: hp + e1 * t + o1 * o + f1 * fr
        P.add(tube([troch + A([0, -.004, 0]), fx(.085, .026, .002), fx(.17, .010, .006), fx(.27, .002, .005), fx(.36, 0, .001), fx(.405, 0)],
                   [.0145, .0126, .0122, .0124, .0165, .0235], seg=11), th)
        for q in (-1, 1): P.add(ball(kn + A([q * .0165, .012, -.002]), [.0175, .0180, .0220]), th)
        P.add(ball(kn + f1 * .033 + A([0, .006, 0]), [.0165, .0195, .0085]), B['knee' + side])
        P.add(tube([kn + A([-.026, -.012, -.002]), kn + A([.026, -.012, -.002])], [.0090, .0090], seg=10), sn)
        tx = lambda t, o=0, fr=0: kn + e2 * t + o2l * o + f2 * fr
        P.add(tube([tx(.012), tx(.045, -.002, .004), tx(.11, -.004, .010), tx(.24, -.004, .006), tx(.355, -.003, .001), tx(.398, -.002)],
                   [.0245, .0165, .0122, .0100, .0120, .0165], seg=11), sn)
        P.add(tube([tx(.030, .026, -.010), tx(.09, .030, -.010), tx(.22, .026, -.008), tx(.35, .022, -.006), tx(.425, .023, -.008)],
                   [.0085, .0050, .0048, .0052, .0085], seg=8), sn)
        P.add(ball(an + A([-s * .019, -.002, 0]), [.0085, .0125, .0105]), sn)
    # sacrum and tailbone
    def sac(u, v):
        w = .043 * (1 - u * .80)
        return A([(v - .5) * 2 * w, .992 - u * .078, -.062 - .016 * np.sin(np.pi * u * .9) - .004 * (1 - abs(v - .5) * 2) + .006 * abs(v - .5)])
    P.add(plate(sac, 8, 8, .0095), B['pelvis'])
    P.add(tube([[0, .916, -.078], [0, .898, -.072], [0, .887, -.060]], [.0065, .0045, .0026], seg=8), B['pelvis'])
    # ---- skull and jaw
    def skull(Q_):
        d = ellipsoid(Q_, [0, 1.640, -.016], [.0615, .0690, .0770])
        d = smin(d, ellipsoid(Q_, [0, 1.606, .026], [.0470, .0360, .0440]), .022)
        d = smin(d, ellipsoid(Q_, [0, 1.578, .048], [.0270, .0200, .0240]), .012)
        for s in (-1, 1):
            d = smin(d, cone(Q_, [s * .044, 1.601, .040], [s * .050, 1.603, -.004], .0050, .0050), .008)
            d = -smin(-d, ellipsoid(Q_, [s * .0245, 1.6165, .074], [.0150, .0130, .0280]), .004)
        d = -smin(-d, ellipsoid(Q_, [0, 1.593, .078], [.0075, .0120, .0240]), .003)
        return d
    V, F, N = mesh(skull, [-.075, 1.545, -.105], [.075, 1.720, .085], .0038, smooth_iter=2)
    P.add((V, F), B['head'])
    for s in (-1, 1):
        P.add(tube([[s * .046, 1.601, -.004], [s * .045, 1.578, .004], [s * .040, 1.556, .016], [s * .026, 1.548, .044], [0, 1.545, .060]], [.0060, .0062, .0076, .0070, .0078], seg=9), B['head'])
    P.add(tube([[-.021, 1.5645, .052], [0, 1.564, .065], [.021, 1.5645, .052]], [.0040, .0040, .0040], seg=8), B['head'], A([.97, .96, .92]))
    return P.done()
