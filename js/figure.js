// The figure: one continuous skinned female body with textures, eyes, lashes and hair (built offline,
// see tools/bake_figure.py), the muscle map painted on the skin, a female bone schematic, bandha overlays and floor.
import { V, Q, M, D2R, clamp } from './math.js';
import { torus, disc, roundedSlab, loft, SpriteBatch, NB } from './gl.js';
import { BONES, B, bind, frames, boneDQ, skin } from './rig.js';
import { pose as handPose, SHAPES } from './hand.js';
import { variant, normals } from './palm3d.js';
import { Face } from './face.js';

export const MUSCLES = ['gmax', 'gmed', 'quad', 'ham', 'add', 'calf', 'tib', 'foot', 'erec', 'mult', 'obl', 'serr', 'lat', 'trap', 'pec',
  'delt', 'tri', 'bic', 'fore', 'cuff', 'rect', 'tva', 'pelv', 'diaph'];
export const actColor = (a) => {
  a = clamp(a, 0, 1);
  const k = [[0, [.50, .20, .22]], [.45, [.90, .17, .15]], [.75, [1, .50, .07]], [1, [1, .90, .30]]];
  const i = Math.max(1, k.findIndex((x) => x[0] >= a)), [p, c0] = k[i - 1], [q, c1] = k[i], t = (a - p) / (q - p);
  return c0.map((v, j) => v + (c1[j] - v) * t);
};
export const BAND_COL = { mula: [.35, 1, .55], udd: [.2, .95, 1], jal: [.55, .45, 1], maha: [.95, .9, 1] };

// ---------------------------------------------------------------- model file
const TYPES = { i2: Int16Array, i1: Int8Array, u1: Uint8Array, u2: Uint16Array };
function parseModel(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const base = 4 + n, out = { meta: head.meta };
  for (const name in head) {
    if (name === 'meta') continue;
    out[name] = {}; for (const key in head[name]) { const [off, count, dt] = head[name][key]; out[name][key] = new TYPES[dt](buf, base + off, count); }
  }
  return out;
}
const scaled = (a, k) => { const r = new Float32Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a[i] * k; return r; };
// bone schematic and hand / foot regions, in the form skin() and the close-up expect
const meshOf = (g) => ({ pos: scaled(g.pos, 1e-4), nor: scaled(g.nor, 1 / 127), col: scaled(g.col, 1 / 255), idx: g.idx, bi: g.bi, bw: g.bw, map: g.map });
const mirrorGeo = (g) => {
  const flip = (a) => { const r = a.slice(); for (let i = 0; i < r.length; i += 3) r[i] = -r[i]; return r; };
  const idx = g.idx.slice(); for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return { ...g, pos: flip(g.pos), nor: flip(g.nor), idx };
};
// interleaved packing: vec4 per vertex from up to four sources
function pack4(n, fill) { const r = new Float32Array(n * 4); for (let i = 0; i < n; i++) fill(r, i * 4, i); return r; }
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];

// rigid transforms {q, t} -> dual quaternions
export function toDQ(list, out = new Float32Array(list.length * 8)) {
  list.forEach(({ q: r, t }, i) => {
    const o = i * 8;
    out.set([r[0], r[1], r[2], r[3],
      .5 * (t[0] * r[3] + t[1] * r[2] - t[2] * r[1]), .5 * (-t[0] * r[2] + t[1] * r[3] + t[2] * r[0]),
      .5 * (t[0] * r[1] - t[1] * r[0] + t[2] * r[3]), -.5 * (t[0] * r[0] + t[1] * r[1] + t[2] * r[2])], o);
  });
  return out;
}
export const toeDQ = (te) => {
  const h = [0, -.060, .135], q = Q.axis([1, 0, 0], -te * D2R), r = Q.rot(q, h);
  return toDQ([{ q: [0, 0, 0, 1], t: [0, 0, 0] }, { q, t: V.sub(h, r) }]);
};

// Neutral chest: the source sculpt is shaped as if held up by a bra. Ease it back and slightly down,
// with the same smooth field for body and garments, so every outfit shows one relaxed shape.
let tips = null;
function neutralChest(pos, nor, n) {
  const g = (x, y, z) => { let w = 0; for (const s of [-1, 1]) w = Math.max(w, Math.exp(-(((x - s * .084) / .065) ** 2) - (((y - 1.27) / .065) ** 2))); return w * clamp((z - .03) / .07, 0, 1); };
  const dz = -.034, dy = -.012, e = .004;
  if (!tips) tips = [-1, 1].map((sg) => { let t = [0, 0, -9]; for (let i = 0; i < n * 3; i += 3) if (pos[i] * sg > .035 && pos[i] * sg < .15 && pos[i + 1] > 1.17 && pos[i + 1] < 1.36 && pos[i + 2] > t[2]) t = [pos[i], pos[i + 1], pos[i + 2]]; return t; });
  for (let i = 0; i < n; i++) {   // first round off the tips (found on the body, reused for garments)
    const k = i * 3; for (const t of tips) { const r = Math.hypot(pos[k] - t[0], pos[k + 1] - t[1], pos[k + 2] - t[2]); if (r < .03) pos[k + 2] -= .006 * (1 - (r / .03) ** 2) ** 2; }
  }
  for (let i = 0; i < n; i++) {
    const k = i * 3, x = pos[k], y = pos[k + 1], z = pos[k + 2], w = g(x, y, z);
    if (w < .002) continue;
    const d = [(g(x + e, y, z) - w) / e, (g(x, y + e, z) - w) / e, (g(x, y, z + e) - w) / e];
    const s = dy * nor[k + 1] + dz * nor[k + 2], v = [0, 1, 2].map((j) => nor[k + j] - d[j] * s), l = Math.hypot(...v) || 1;
    nor.set(v.map((c) => c / l), k);
    pos[k + 1] = y + dy * w; pos[k + 2] = z + dz * w;
  }
}

export class Figure {
  constructor(R) {
    this.R = R;
    this.mat4 = () => ({ model: M.ident(), nm: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) });
    const mi = (mesh, o) => ({ mesh, ...this.mat4(), ...o });
    this._mi = mi;
    this.mDome = R.mesh(domeGeo()); this.mThin = R.mesh(torus(1, .035, 56, 8));
    this.rings = { mula: mi(this.mThin, { unlit: true, additive: true }), jal: mi(this.mThin, { unlit: true, additive: true }) };
    this.domes = [0, 1].map(() => mi(this.mDome, { unlit: true, vcol: true }));
    this.mat = mi(R.mesh(roundedSlab(.61, 1.86, .012, .05)), { color: [.085, .095, .115], spec: .16, shin: 14, wrap: .2, layer: 'ground' });
    this.matEdge = mi(R.mesh(roundedSlab(.635, 1.885, .008, .055)), { color: [.36, .27, .17], wrap: .2, layer: 'ground' });
    const gd = disc(2.6, 64, 0); for (let i = 0; i < gd.col.length; i += 3) { const c = i === 0 ? 1 : 0; gd.col[i] = gd.col[i + 1] = gd.col[i + 2] = c; }
    this.glow = mi(R.mesh(gd), { unlit: true, vcol: true, color: [.07, .11, .15], layer: 'ground', zwrite: false });
    this.mDisc = R.mesh(disc(1, 24, 0));
    this.blobs = Array.from({ length: 24 }, () => mi(this.mDisc, { unlit: true, color: [0, 0, 0], alpha: .12, layer: 'ground', zwrite: false }));
    this.bolster = mi(R.mesh(loft([-.5, -.46, -.3, 0, .3, .46, .5].map((y, i) => ({ y: y * .5, rx: [.02, .06, .085, .09, .085, .06, .02][i], rz: [.02, .06, .085, .09, .085, .06, .02][i], c: [.5, .35, .3] })), 20)), { color: [.62, .42, .34], wrap: .4, spec: .05 });
    this.sprites = new SpriteBatch(460);
    this.musU = new Float32Array(48 * 4);
    this.parts = null;
    const url = (f) => new URL('../assets/' + f, import.meta.url).href;
    const model = fetch(url('figure.bin')).then((r) => { if (!r.ok) throw new Error('figure.bin ' + r.status); return r.arrayBuffer(); });
    const tex = Promise.all(['skin.jpg', 'eye.jpg', 'hair.png', 'scalp.png', 'lash.png', 'normal.jpg'].map((f) => R.texture(url(f))));
    this.ready = Promise.all([model, tex]).then(([b, [skin, eye, hair, scalp, lash, normal]]) => this._build(parseModel(b), { skin, eye, hair, scalp, lash, normal }));
  }
  _build(G, T) {
    this.G = G;
    const R = this.R, one3 = () => ({ ...this.mat4(), center: [0, .8, 0] });
    // ---- the skinned body and the eyes
    const skinned = (g, extra) => {
      const n = g.pos.length / 3, isEye = !g.bi;
      const arrays = {
        pos: scaled(g.pos, 1e-4),
        nor: pack4(n, (r, o, i) => { r[o] = g.nor[i * 3] / 127; r[o + 1] = g.nor[i * 3 + 1] / 127; r[o + 2] = g.nor[i * 3 + 2] / 127; r[o + 3] = isEye ? 0 : g.aux[i * 4 + 1] / 255; }),
        col: new Float32Array(n * 4),
        uv: pack4(n, (r, o, i) => { r[o] = g.uv[i * 2] / 65535; r[o + 1] = g.uv[i * 2 + 1] / 65535; r[o + 2] = g.aux[i * 4] / 255; r[o + 3] = g.aux[i * 4 + 2] / 255; }),
        mus: pack4(n, (r, o) => { if (!isEye) { r[o] = g.mus[o]; r[o + 1] = g.mus[o + 1] / 255; r[o + 2] = g.mus[o + 2]; r[o + 3] = g.mus[o + 3] / 255; } }),
        ext: pack4(n, (r, o) => { if (isEye) { r[o + 1] = -.05; r[o + 3] = -.05; } else { r[o] = g.ext[o] * 1e-3; r[o + 1] = g.ext[o + 1] * 1e-4; r[o + 2] = g.ext[o + 2] * 1e-3; r[o + 3] = g.ext[o + 3] * 1e-4; } }),
        bi: pack4(n, (r, o) => { if (isEye) r[o] = B.head; else for (let j = 0; j < 4; j++) r[o + j] = g.bi[o + j]; }),
        bw: pack4(n, (r, o) => { if (isEye) r[o] = 1; else for (let j = 0; j < 4; j++) r[o + j] = g.bw[o + j] / 255; }),
      };
      if (!isEye) neutralChest(arrays.pos, arrays.nor, n);
      if (!isEye) for (let i = 0; i < n; i++) {
        const x = arrays.pos[i * 3], y = arrays.pos[i * 3 + 1], o = i * 4, bi = arrays.bi, bw = arrays.bw;
        const f = .85 * Math.exp(-((x / .05) ** 2)) * clamp((y - .73) / .08, 0, 1) * clamp((.96 - y) / .06, 0, 1);
        if (f < .01) continue;
        let p = -1, low = o, moved = 0;
        for (let j = o; j < o + 4; j++) { if (bi[j] === B.pelvis && bw[j] > 0) p = j; if (bw[j] < bw[low]) low = j; }
        if (p < 0) { p = low; moved = bw[p]; bi[p] = B.pelvis; bw[p] = 0; }
        for (let j = o; j < o + 4; j++) if ([B.thR, B.thL, B.hipR, B.hipL].includes(bi[j])) { moved += bw[j] * f; bw[j] *= 1 - f; }
        bw[p] += moved;
      }
      // ankle: spread the shin-to-foot hand-over along the leg, so a pointed foot curves instead of hooking at the heel
      if (!isEye) for (const k of ['R', 'L']) {
        const ft = B['ft' + k], sn = B['sn' + k], h = bind().F[ft].p, { pos, bi, bw } = arrays;
        for (let i = 0; i < n; i++) {
          const o = i * 4, y = pos[i * 3 + 1] - h[1], z = pos[i * 3 + 2] - h[2];
          if (Math.abs(pos[i * 3] - h[0]) > .08 || y > .09 || y < -.07) continue;
          let a = -1, c = -1; for (let j = o; j < o + 4; j++) if (bw[j] > 0) { if (bi[j] === ft) a = j; else if (bi[j] === sn) c = j; }
          const sum = (a < 0 ? 0 : bw[a]) + (c < 0 ? 0 : bw[c]); if (sum < .9) continue;
          if (a < 0 || c < 0) { let j = o; for (let m = o + 1; m < o + 4; m++) if (bw[m] < bw[j]) j = m; bi[j] = a < 0 ? ft : sn; bw[j] = 0; if (a < 0) a = j; else c = j; }
          const t = clamp((.07 - y) / .12, 0, 1), m = 1 - clamp((z - .01) / .06, 0, 1), w = bw[a] / sum + (t * t * (3 - 2 * t) - bw[a] / sum) * m;
          bw[a] = sum * w; bw[c] = sum * (1 - w);
        }
      }
      return { arrays, mesh: R.buffers(arrays, g.idx, ['pos', 'nor', 'col']), it: { ...one3(), fig: true, skinned: true, ...extra } };
    };
    const body = skinned(G.body, { shadow: true, mode: 0, tex: T.skin, texN: T.normal }); body.it.mesh = body.mesh;
    const eyes = skinned(G.eyes, { mode: 1, tex: T.eye }); eyes.it.mesh = eyes.mesh;
    // ---- hand and foot regions: reshaped for the taco / hero forms, and shown in the 3D close-up
    const limbs = {};
    for (const part of ['hand', 'foot']) for (const k of ['R', 'L']) {
      const g = meshOf(G[part + k]);
      limbs[part + k] = { g, part, k, nor0: normals(g.pos, g.idx), key: null };
    }
    G.hand = limbs.handR.g; G.foot = limbs.footR.g;
    // ---- hair, scalp and lashes (rigid with the head)
    const uv3 = (g) => { const n = g.uv.length / 2, r = new Float32Array(n * 3); for (let i = 0; i < n; i++) { r[i * 3] = g.uv[i * 2] / 65535; r[i * 3 + 1] = g.uv[i * 2 + 1] / 65535; } return r; };
    const hairMesh = (g, tan) => R.buffers({ pos: scaled(g.pos, 1e-4), nor: scaled(g.nor, 1 / 127), tan, uv: uv3(g) }, g.idx);
    const hair = (mesh, kind, tex, extra) => ({ mesh, hair: true, kind, tex, alpha: 1, ...this.mat4(), ...extra });
    const rigid = [
      hair(hairMesh(G.cap, scaled(G.cap.tan, 1 / 127)), 0, T.scalp, { shadow: true }),
      hair(hairMesh(G.cards, scaled(G.cards.tan, 1 / 127)), 0, T.hair, { shadow: true }),
      hair(hairMesh(G.lash, new Float32Array(G.lash.pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0))), 2, T.lash),
    ];
    const wears = [G.wear0].map((g) => { const w = skinned(g, { mode: 0, tex: T.skin, texN: T.normal }); w.it.mesh = w.mesh; return w; });
    this.wears = wears;
    let top = -9; for (let i = 1; i < G.cards.pos.length; i += 3) top = Math.max(top, G.cards.pos[i] * 1e-4); this.hairRoot = top - .06;
    const C = .035, grid = new Map(), bp = body.arrays.pos, key = (x, y, z) => x + ',' + y + ',' + z;
    for (let i = 0; i < bp.length; i += 3) { const k = key(Math.floor(bp[i] / C), Math.floor(bp[i + 1] / C), Math.floor(bp[i + 2] / C)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    for (const w of wears) {
      const p = w.arrays.pos, col = w.arrays.col;
      for (let i = 0; i < p.length / 3; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let d = C * C;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of grid.get(key(Math.floor(x / C) + a, Math.floor(y / C) + b, Math.floor(z / C) + c)) || []) d = Math.min(d, (bp[j] - x) ** 2 + (bp[j + 1] - y) ** 2 + (bp[j + 2] - z) ** 2);
        col[i * 4] = clamp((Math.sqrt(d) - .01) / .02, 0, 1);
      }
      R.refill(w.mesh, 'col', col);
    }
    this.face = new Face(); this.faceKey = '';
    const lashPos = scaled(G.lash.pos, 1e-4);
    this.lash = { mesh: rigid[2].mesh, open: lashPos, shut: scaled(G.lash.shut, 1e-4), out: lashPos.slice() };
    // ---- bone schematic
    const bonePart = (g) => ({ g, out: { pos: g.pos.slice(), nor: g.nor.slice() }, key: null, it: { mesh: R.mesh(g, true), ...this.mat4(), color: [1, 1, 1], vcol: true, spec: .22, shin: 30, wrap: .5, rim: .25, rimCol: [.7, .85, 1] } });
    const skel = meshOf(G.skel), handB = meshOf(G.handB), footB = meshOf(G.footB);
    this.parts = {
      body, eyes, limbs, rigid,
      skel: bonePart(skel), bhandR: bonePart(handB), bhandL: bonePart(mirrorGeo(handB)), bfootR: bonePart(footB), bfootL: bonePart(mirrorGeo(footB)),
    };
    const F0 = bind().F, hb = F0[B.head]; this.head0 = { p: hb.p, q: hb.q };
    this.dq = new Float32Array(NB * 8);
    R.dq = this.dq;
  }
  // hero / taco palm and sole: move the region's vertices in bind space, and paint muscles and tendons
  _form(l, w, amt) {
    const key = `${Math.round(w * 20)}|${amt}`;
    if (l.key === key) return false;
    l.key = key;
    if (!l.v) l.v = [true, false].map((hero) => { const g = variant(l.g, l.part, hero); return { ...g, n: normals(g.pos, g.idx) }; });
    const { g, v, nor0, part, k } = l, F0 = bind().F, q = F0[B[(part === 'hand' ? 'hand' : 'ft') + k]].q, mx = k === 'L' ? -1 : 1;
    const A = this.parts.body.arrays, base = this.base, hero = 1 - w, paint = w > .5 ? v[1] : v[0];
    const d = [0, 0, 0], dn = [0, 0, 0];
    for (let i = 0; i < g.map.length; i++) {
      const o = i * 3, t = g.map[i];
      // fade the change out toward the forearm / shin
      const z = g.pos[o + 2], y = g.pos[o + 1], f = amt * clamp(part === 'hand' ? (z + .008) / .024 : (.012 - y) / .03, 0, 1);
      for (let j = 0; j < 3; j++) {
        d[j] = (v[0].pos[o + j] * hero + v[1].pos[o + j] * w - g.pos[o + j]) * f;
        dn[j] = (v[0].n[o + j] * hero + v[1].n[o + j] * w - nor0[o + j]) * f;
      }
      d[0] *= mx; dn[0] *= mx;
      const wd = Q.rot(q, d), wn = Q.rot(q, dn);
      for (let j = 0; j < 3; j++) { A.pos[t * 3 + j] = base.pos[t * 3 + j] + wd[j]; A.nor[t * 4 + j] = base.nor[t * 4 + j] + wn[j]; }
    }
    return true;
  }
  // blink, smile and brows: move the face vertices (they come first in the body mesh) and the lashes
  _express(w) {
    const G = this.G, names = G.meta.morphs, key = names.map((n) => Math.round(w[n] * 40)).join() + Math.round((w.wink || 0) * 20);
    if (key === this.faceKey) return;
    this.faceKey = key;
    const A = this.parts.body.arrays, base = this.base, n = G.meta.nmorph;
    A.pos.set(base.pos.subarray(0, n * 3)); A.nor.set(base.nor.subarray(0, n * 4)); A.uv.set(base.uv.subarray(0, n * 4));
    for (const name of names) {
      const m = G['m_' + name], k = w[name];
      if (name === 'blink' && w.wink > k) for (let i = 0; i < m.i.length; i++) { const v = m.i[i]; if (base.pos[v * 3] < 0) for (let j = 0; j < 3; j++) A.pos[v * 3 + j] += m.p[i * 3 + j] * 1e-5 * (w.wink - k); }
      if (k < .001) continue;
      for (let i = 0; i < m.i.length; i++) {
        const v = m.i[i];
        for (let j = 0; j < 3; j++) { A.pos[v * 3 + j] += m.p[i * 3 + j] * 1e-5 * k; A.nor[v * 4 + j] += m.n[i * 3 + j] / 63 * k; }
        if (m.ao) A.uv[v * 4 + 2] += (m.ao[i] / 255 - base.uv[v * 4 + 2]) * k;
      }
    }
    const mesh = this.parts.body.mesh;
    this.R.refill(mesh, 'pos', A.pos.subarray(0, n * 3)); this.R.refill(mesh, 'nor', A.nor.subarray(0, n * 4)); this.R.refill(mesh, 'uv', A.uv.subarray(0, n * 4));
    const l = this.lash, c = w.blink;
    for (let i = 0; i < l.out.length; i++) l.out[i] = l.open[i] + (l.shut[i] - l.open[i]) * c;
    this.R.refill(l.mesh, 'pos', l.out);
  }
  // dual quaternions of every bone: the body bones of rig.js, then both hands' finger bones and the toes
  _pose(S, shapes, toes) {
    const dq = boneDQ(S, this.dqBody || (this.dqBody = new Float32Array(BONES.length * 8))), F = frames(S), F0 = bind().F, out = this.dq;
    out.set(dq);
    const extra = [];
    const compose = (bone, local, mirror) => {       // bone's bind placement, then `local` inside it, then the pose
      const now = F[B[bone]], was = F0[B[bone]], qi = conj(was.q);
      const mq = mirror ? [local.q[0], -local.q[1], -local.q[2], local.q[3]] : local.q, mt = mirror ? [-local.t[0], local.t[1], local.t[2]] : local.t;
      const q = Q.mul(now.q, Q.mul(mq, qi)), t = V.add(now.p, Q.rot(now.q, V.add(Q.rot(mq, Q.rot(qi, V.scale(was.p, -1))), mt)));
      extra.push({ q, t });
    };
    for (const k of ['R', 'L']) { const bones = handPose(shapes[k]); for (let i = 1; i < 20; i++) compose('hand' + k, bones[i], k === 'L'); }
    for (const k of ['R', 'L']) {
      const h = [0, -.060, .135], q = Q.axis([1, 0, 0], -toes[k] * D2R);
      compose('ft' + k, { q, t: V.sub(h, Q.rot(q, h)) }, false);
    }
    toDQ(extra, out.subarray(BONES.length * 8));
    return dq;
  }
  // skin a bone part in its own space when `key` (anything describing its shape) has changed
  _deform(p, key, dq, mirror) {
    if (p.key === key) return;
    p.key = key;
    const g = p.g;
    if (mirror) {          // left hand / foot: deform the right-side bind shape, then reflect
      const m = p.src || (p.src = mirrorGeo(g));
      skin(dq, m.pos, m.nor, g.bi, g.bw, p.out.pos, p.out.nor);
      for (let i = 0; i < p.out.pos.length; i += 3) { p.out.pos[i] = -p.out.pos[i]; p.out.nor[i] = -p.out.nor[i]; }
    } else skin(dq, g.pos, g.nor, g.bi, g.bw, p.out.pos, p.out.nor);
    this.R.update(p.it.mesh, p.out.pos, p.out.nor);
  }
  static place(it, pos, q, s) { M.fromQTS(q, pos, s, it.model); M.normalMat(q, s, it.nm); it.center = pos; }

  muscleUniforms(mus, t) {
    const u = this.musU, dd = this.dd;
    MUSCLES.forEach((id, m) => {
      const arr = mus[id], up = dd ? dd.w(id) : 0;
      for (let side = 0; side < 2; side++) {
        const a = arr ? arr[side] : .1, act = Math.min(1, a * (dd ? .7 : 1) + up * .55);
        const pulse = 1 + up * .25 + (act > .45 ? .12 * Math.sin(t * 3.2 + m) * (act - .4) : 0);
        const c = actColor(act), o = (side * 24 + m) * 4;
        u[o] = c[0] * pulse; u[o + 1] = c[1] * pulse; u[o + 2] = c[2] * pulse; u[o + 3] = act;
      }
    });
    return u;
  }

  // soft tissue: damped springs that follow the bones, a little sag with gravity, breath and arm contact
  _soft(S, t, breath) {
    const B0 = bind().S, dt = Math.min(.033, Math.max(0, t - (this.softT ?? t))); this.softT = t; this.dt = dt; this.sw ||= {};
    const R = [[S.sj[2], S.sq[2], B0.sj[2], [-.084, 1.265, .11], .009, 340, 14], [S.sj[2], S.sq[2], B0.sj[2], [.084, 1.265, .11], .009, 340, 14],
      [S.O, S.qp, B0.O, [-.085, .89, -.11], .016, 230, 10], [S.O, S.qp, B0.O, [.085, .89, -.11], .016, 230, 10], [S.sj[1], S.sq[1], B0.sj[1], [0, 1.055, .085], .010, 260, 12],
      ...['R', 'L'].map((k) => [S.F[k].hip, S.F[k].qTh, B0.F[k].hip, [k === 'R' ? -.095 : .095, .66, -.02], .009, 360, 15])];
    this.springs ||= []; const out = this.R.soft ||= { s: new Float32Array(21), cap: new Float32Array(48), fw: new Float32Array(3), air: new Float32Array(2), uKn: new Float32Array(6), uKp: new Float32Array(6), uKi: new Float32Array(6), ky: B0.F.R.knee[1] };
    ['R', 'L'].forEach((k, n) => {
      const f = S.F[k], u = V.norm(V.sub(f.hip, f.knee)), v = V.norm(V.sub(f.ankle, f.knee)), bend = clamp((V.dot(u, v) + .2) / .7, 0, 1);
      out.uKn.set(f.knee, n * 3); out.uKp.set(V.scale(V.norm(V.sub(u, v)), bend), n * 3); out.uKi.set(V.norm(V.add(u, v)), n * 3);
    });
    R.forEach(([j, q, j0, c, max, K, C], n) => {
      const a = V.add(j, Q.rot(q, V.sub(c, j0))); let s = this.springs[n];
      if (!s || V.len(V.sub(s.x, a)) > .15) s = this.springs[n] = { x: a.slice(), v: [0, 0, 0] };
      for (let k = 0; k < 2; k++) { const h = dt / 2; s.v = V.add(s.v, V.scale(V.sub(V.scale(V.sub(a, s.x), K), V.scale(s.v, C)), h)); s.x = V.add(s.x, V.scale(s.v, h)); }
      let o = V.add(V.sub(s.x, a), V.scale(V.sub([0, -1, 0], Q.rot(q, [0, -1, 0])), max * .55));
      const l = V.len(o); if (l > max) o = V.scale(o, max / l); out.s.set(o, n * 3);
    });
    let i = 0;
    for (const k of ['R', 'L']) { const h = S.H[k]; for (const [a, b, r] of [[h.elbow, h.wrist, .052], [h.sh, h.elbow, .048]]) { out.cap.set([...a, r, ...b, 0], i * 8); i++; } }
    for (const k of ['R', 'L']) { const l = S.F[k]; out.cap.set([...V.lerp(l.hip, l.knee, .3), .072, ...l.knee, 0], i * 8); i++; } // thighs press on the trunk
    out.fw.set(Q.rot(S.sq[2], [0, 0, 1]));
    const vac = (this.bandNow?.[1] || 0) > .5 ? 1 - breath : 0; this.vac = (this.vac || 0) + (vac - (this.vac || 0)) * Math.min(1, dt * 3);
    out.tie ||= new Float32Array(6); out.tie.set(this._swing('top', S.sj[2], S.sq[2], 75, 4, .028, .022), 0); out.tie.set(this._swing('low', S.O, S.qp, 60, 3.5, .032, .028), 3);
    out.air[0] = breath - .35; out.air[1] = 0;
    const ab = this.ab || [this.vac, 0, 0]; out.ab ||= new Float32Array(4); out.ab.set([ab[0], ab[1], ab[2], (this.br360 ?? breath) - .35]);
  }

  _swing(id, a, q, K, C, max, hang) {
    let s = this.sw[id]; if (!s || V.len(V.sub(s.x, a)) > .2) s = this.sw[id] = { x: a.slice(), v: [0, 0, 0] };
    for (let k = 0; k < 2; k++) { const h = this.dt / 2; s.v = V.add(s.v, V.scale(V.sub(V.scale(V.sub(a, s.x), K), V.scale(s.v, C)), h)); s.x = V.add(s.x, V.scale(s.v, h)); }
    let o = V.sub(s.x, a); const l = V.len(o); if (l > max) o = V.scale(o, max / l);
    return V.add(o, V.scale(V.sub([0, -1, 0], Q.rot(q, [0, -1, 0])), hang));
  }

  update(S, ctx) {
    const { layers, breath = 0, t = 0, mus, band, props = [] } = ctx;
    const items = [], sp = this.sprites; sp.clear();
    const place = Figure.place, ID = [0, 0, 0, 1], one = [1, 1, 1];
    const O = S.O, qp = S.qp, sq = S.sq, sj = S.sj, hc = S.head, hq = sq[5];
    const skinA = layers.skin ? layers.skinAlpha : 0, musOn = !!layers.muscle, showFig = skinA > .002 || musOn;
    // ---------------- figure ----------------
    const P = this.parts;
    if (P && (showFig || layers.bone)) {
      this.formW = (this.formW || 0) + ((ctx.form === 'taco' ? 1 : 0) - (this.formW || 0)) * .08;
      const shapes = {}, toes = {};
      for (const k of ['R', 'L']) {
        shapes[k] = S.H[k].shape || SHAPES.rest;
        toes[k] = Math.round(S.F[k].te - (S.contact['F' + k] ? 0 : 28 * this.formW));
      }
      const bodyDQ = this._pose(S, shapes, toes);
      let key = ''; for (let i = 0; i < bodyDQ.length; i += 1) key += (bodyDQ[i] * 700 | 0) + ',';
      if (showFig) {
        if (!this.base) this.base = { pos: P.body.arrays.pos.slice(), nor: P.body.arrays.nor.slice(), uv: P.body.arrays.uv.slice() };
        const fw = this.faceFixed || this.face.update(t, ctx.mood); this._express(fw);
        let changed = false;
        for (const name in P.limbs) { const l = P.limbs[name]; changed = this._form(l, this.formW, S.contact[(l.part === 'hand' ? 'H' : 'F') + l.k] ? .45 : 1) || changed; }   // a planted palm or sole bends less
        if (changed) for (const n of ['pos', 'nor', 'col']) this.R.refill(P.body.mesh, n, P.body.arrays[n]);
        this._soft(S, t, breath);
        const b = P.body.it; b.skin = skinA; b.musOn = musOn; b.breath = .0045 * breath; items.push(b);
        { const w = this.wears[this.outfit || 0].it; w.skin = skinA; w.musOn = musOn; w.breath = b.breath; items.push(w); }
        const e = P.eyes.it; e.skin = skinA; e.musOn = musOn; e.lid = fw.blink; e.wink = fw.wink || 0; items.push(e);
        // head-rigid parts
        const fh = frames(S)[B.head], q = Q.mul(fh.q, conj(this.head0.q)), tr = V.sub(fh.p, Q.rot(q, this.head0.p));
        const ha = skinA > .002 ? skinA : .96;
        P.rigid[1].sway = this._swing('hair', V.add(hc, Q.rot(hq, [0, -.05, -.02])), q, 85, 4.5, .038, .045); P.rigid[1].root = this.hairRoot;
        for (const it of P.rigid) { place(it, tr, q, one); it.alpha = ha; it.center = hc; items.push(it); }
      }
      if (layers.bone) {
        this._deform(P.skel, key, bodyDQ); items.push(P.skel.it);
        for (const k of ['R', 'L']) {
          const H = S.H[k], F = S.F[k], left = k === 'L';
          const hkey = shapes[k].map((v) => Math.round(v * 4)).join();
          const p = P['bhand' + k]; this._deform(p, hkey, toDQ(handPose(shapes[k])), left); place(p.it, H.wrist, H.qHand, one); items.push(p.it);
          const f = P['bfoot' + k]; this._deform(f, 't' + toes[k], toeDQ(toes[k]), left); place(f.it, F.ankle, F.qFoot, one); items.push(f.it);
        }
      }
    }
    // ---------------- props ----------------
    for (const p of props) { place(this.bolster, p.pos, Q.axis([0, 0, 1], Math.PI / 2), one); items.push(this.bolster); }
    // ---------------- bandha ----------------
    this.bandPos = null;
    if (layers.bandha && band) {
      const ma = band[3], [mu, ud, ja] = (this.bandNow || band).map((v) => (v > .5 ? v : 0)), pulse = .65 + .35 * Math.sin(t * 2.4);
      const cm = BAND_COL.mula, cu = BAND_COL.udd, cj = BAND_COL.jal;
      const mp = V.add(O, Q.rot(qp, [0, -.050, -.022]));
      const pu = V.add(sj[2], Q.rot(sq[2], [0, .01, .005])), pj = V.add(sj[4], Q.rot(sq[3], [0, .02, .048]));
      if (mu > 9) {
        const r = this.rings.mula; place(r, mp, qp, [.056, .056, .056 * (1 + .08 * mu)]);
        r.color = cm; r.alpha = clamp(.35 + .6 * mu * pulse, 0, 1); items.push(r);
        sp.add(mp, .14 * (1 + .25 * mu), [cm[0], cm[1], cm[2], .55 * mu * pulse], 0);
      }
      const stand = O[1] > .72, ex_ = 1 - clamp(breath / 1.5, 0, 1);   // standing: floor rises on exhale, sinks on inhale
      if (stand || mu > .02) {      // levator ani slung from pubis, side walls and coccyx to the perineal body; it lifts and narrows
        const sq_ = stand ? .08 + 1.17 * ex_ : mu * (.8 + .2 * Math.sin(t * 2.4)), at = (p) => V.add(O, Q.rot(qp, p));
        const lift = (stand ? .068 : .045) * sq_, mid = [0, -.085 + lift, -.005], big = stand ? 1.3 : 1;
        const fan = [[[.012, -.045, .062], [1, .35, .45]], [[.045, -.04, .045], [1, .55, .3]], [[.07, -.035, .005], [1, .75, .25]], [[.05, -.03, -.045], [.9, .9, .3]], [[.012, -.028, -.07], [.5, 1, .6]]];
        for (const [p, c] of fan) for (const sg of [-1, 1]) for (let i = 0; i < 8; i++) {
          const u = i / 8, a = [p[0] * sg * (1 - .28 * sq_), p[1], p[2] * (1 - .2 * sq_)];
          const q = V.lerp(a, mid, u); q[1] -= .016 * Math.sin(Math.PI * u) * (1 - .6 * sq_);
          sp.add(at([q[0] * 1.25, q[1], q[2] * 1.2]), (.0085 + .0035 * u * sq_) * big, [...c, .75], 2);
        }
        for (let i = 0; i < 5; i++) { const u = (t * .9 + i / 5) % 1; sp.add(at([0, -.11 + u * .13, -.005]), .02 * (1 - u * .5), [.4, 1, .65, .9 * sq_ * (1 - u)], 2); }
        sp.add(at(mid), (.018 + .008 * sq_) * big, [1, .9, .6, .7], 0);
      }
      if (ud > .02) sp.add(V.add(sj[2], Q.rot(sq[2], [0, .015, .012])), .16 * (1 + .2 * ud + .1 * breath), [cu[0], cu[1], cu[2], .45 * ud * pulse], 0);
      if (ja > .02) {
        const r = this.rings.jal; place(r, pj, sq[4], [.052, .052, .052]); r.color = cj; r.alpha = clamp(.3 + .6 * ja * pulse, 0, 1); items.push(r);
        sp.add(pj, .085 * (1 + .2 * ja), [cj[0], cj[1], cj[2], .5 * ja * pulse], 0);
      }
      if (ma > .02) {
        const path = [mp, V.add(sj[0], Q.rot(sq[0], [0, 0, -.012])), sj[1], sj[2], sj[3], sj[4], sj[5], V.add(hc, Q.rot(hq, [0, .10, 0]))];
        const N = 36;
        for (let i = 0; i < N; i++) {
          const u = (i / (N - 1)) * (path.length - 1), k = Math.min(path.length - 2, Math.floor(u)), f = u - k;
          const p = V.lerp(path[k], path[k + 1], f);
          const col = u < 2.5 ? V.lerp(cm, cu, u / 2.5) : u < 5 ? V.lerp(cu, cj, (u - 2.5) / 2.5) : V.lerp(cj, [.95, .9, 1], (u - 5) / 2.5);
          const wave = .5 + .5 * Math.sin(u * 2.2 - t * 4.5 - breath * 3);
          sp.add(p, .020 + .012 * wave, [col[0], col[1], col[2], ma * (.35 + .55 * wave)], 2);
        }
      }
      if (this.bandNow) {
        this.bandPos = [V.add(O, Q.rot(qp, [0, -.05, -.015])), pu, pj];
        const show = (n, i, pos, q, sc) => {
          const v = this.bandNow[i]; if (v <= .5) return; const d = this.domes[n];
          place(d, pos, q, sc); d.color = [cm, cu, cj][i]; d.emis = d.color.map((c) => c * (.45 + .25 * Math.sin(t * 4))); d.alpha = .25 + .4 * v; items.push(d);
        };
        if (0) show(0, 0, V.add(this.bandPos[0], Q.rot(qp, [0, .01, 0])), qp, [.070, -(.052 - .024 * this.bandNow[0]), .056]);
        show(1, 1, V.add(pu, Q.rot(sq[2], [0, -.02 + .035 * this.bandNow[1], 0])), sq[2], [.090, .03 + .05 * this.bandNow[1], .066]);
      }
    }
    // dig & drag markers, energy lines of the free arms
    if (this.dd) for (const k of ['R', 'L']) if (S.contact['F' + k]) {
      const dig = this.dd.dig > .02, w = dig ? this.dd.dig : this.dd.drag; if (w < .02) continue;
      for (let i = 0; i < 6; i++) { const u = (t * .9 + i / 6) % 1, z = dig ? .09 + u * .12 : .15 - u * .16, y = dig ? -.035 - u * .035 : -.06 + u * .05;
        sp.add(V.add(S.F[k].ankle, Q.rot(S.F[k].qFoot, [0, y, z])), .018 + .014 * w, dig ? [1, .72, .2, w * (1 - u * .5)] : [.25, .85, 1, w * (1 - u * .5)], 2); }
    }
    for (const k of ['R', 'L']) {
      if (this.dd && this.dd.drag > .02 && S.contact['F' + k]) { const path = [S.F[k].ankle, S.F[k].knee, O, sj[2]]; for (let i = 0; i < 9; i++) { const u = ((t * .8 + i / 9) % 1) * 3, n = Math.min(2, Math.floor(u)); sp.add(V.add(V.lerp(path[n], path[n + 1], u - n), [0, 0, -.06]), .028, [1, .55, .15, this.dd.drag * .8], 2); } }
      if (!S.contact['H' + k]) for (let i = 0; i < 5; i++) { const u = (t * .6 + i / 5) % 1, h = S.H[k], tip = V.add(h.wrist, Q.rot(h.qHand, [0, -.02, .14])); sp.add(u < .45 ? V.lerp(tip, h.wrist, u / .45) : V.lerp(h.wrist, h.elbow, (u - .45) / .55), .009, [.5, 1, .85, .75], 2); }
    }
    // ---------------- ground (top of the mat is exactly y = 0, where hands and feet stand) ----------------
    place(this.glow, [0, -.014, 0], ID, one); place(this.mat, [0, -.006, 0], ID, one); place(this.matEdge, [0, -.0048, 0], ID, one);
    if (!ctx.under) items.unshift(this.mat, this.matEdge);
    let bi = 0; const blob = (p, r) => { if (bi >= this.blobs.length) return; const it = this.blobs[bi++]; place(it, [p[0], .0008, p[2]], ID, [r, 1, r]); it.alpha = .15; items.splice(3, 0, it); };
    for (const k of ['R', 'L']) {
      if (S.contact['H' + k]) { const q = S.H[k].qHand; for (const z of [.02, .13]) blob(V.add(S.H[k].wrist, Q.rot(q, [0, 0, z])), .045); }
      if (S.contact['F' + k]) { const q = S.F[k].qFoot; for (const z of [-.04, .13]) blob(V.add(S.F[k].ankle, Q.rot(q, [0, 0, z])), .05); }
      if (S.F[k].knee[1] < .10) blob(S.F[k].knee, .07);
      if (S.H[k].elbow[1] < .08) blob(S.H[k].elbow, .05);
    }
    if (O[1] < .16) blob(O, .12); if (hc[1] < .16) blob(hc, .09);
    return { items, sprites: sp, mus: P && mus ? this.muscleUniforms(mus, t) : null };
  }
}

// ribbed dome used for the bandha "lifting" overlay
function domeGeo() {
  const rings = 12, seg = 36, pos = [], nor = [], col = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const u = i / rings, a = (j / seg) * Math.PI * 2, s = Math.cos(a * 12) > .6 || u > .93 ? 1.5 : .75;
    pos.push(u * Math.cos(a), 1 - u * u, u * Math.sin(a)); col.push(s, s, s);
    const n = V.norm([2 * u * Math.cos(a), 1, 2 * u * Math.sin(a)]); nor.push(...n);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), idx: new Uint16Array(idx) };
}
