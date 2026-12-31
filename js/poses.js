// Pose data (numeric). Right-lead authoring; left variants are mirrored automatically.
// Conventions: Y up, mat along Z, figure faces +Z when standing, figure's RIGHT = -X.
// Euler: Ry(yaw)Rx(pitch)Rz(roll). pitch>0 = torso tips forward (flexion). Spine angles: pitch(+flex/-ext), roll(+ right), yaw(+ left).
import { V, Q, D2R } from './math.js';
import { solve, fitPelvis, mirrorPose, clone, DIM, ARM, LEG } from './skeleton.js';
import { SHAPES } from './hand.js';

export const MUSCLE_IDS = ['gmax', 'gmed', 'quad', 'ham', 'add', 'calf', 'tib', 'foot', 'erec', 'mult', 'obl', 'serr', 'lat', 'trap', 'pec', 'delt', 'tri', 'bic', 'fore', 'cuff', 'rect', 'tva', 'pelv', 'diaph'];
export const UNPAIRED = ['rect', 'tva', 'pelv', 'diaph'];

const eu = (yaw, pitch, roll) => Q.eul(yaw, pitch, roll);
const comp = (...ops) => { let q = [0, 0, 0, 1]; for (const [a, d] of ops) q = Q.mul(q, Q.axis(a === 'x' ? [1, 0, 0] : a === 'y' ? [0, 1, 0] : [0, 0, 1], d * D2R)); return q; };
export const SP = (o = {}) => {
  const { lum = 0, thor = 0, neck = 0, head = 0, lr = 0, tr = 0, nr = 0, hr = 0, ly = 0, ty = 0, ny = 0, hy = 0 } = o;
  return [lum / 2, lr / 2, ly / 2, lum / 2, lr / 2, ly / 2, thor / 2, tr / 2, ty / 2, thor / 2, tr / 2, ty / 2, neck, nr, ny, head, hr, hy];
};
const GIRDLE = [.010, .014];   // collar blades: broad and lifted
const hand = (k, o) => ({ g: 1, p: [0, 0, 0], o: [0, 0, 0], dir: [0, -1, 0], cf: 0, ext: .996, pole: [k === 'R' ? -.6 : .6, 0, -.8], palm: [0, 0, 1], wr: 0, sh: (o && o.g === 0 ? SHAPES.seed : SHAPES.dome).slice(), lift: 0, dev: 0, ...o });
// free arm described by upper-arm and forearm directions for the RIGHT side as [outward, up, forward] in the ribcage frame
const arm = (ua, fa, o = {}) => {
  const u = V.norm([-ua[0], ua[1], ua[2]]), f = V.norm([-fa[0], fa[1], fa[2]]), w = V.madd(V.scale(u, DIM.ua), f, DIM.fa), d = V.norm(w);
  let pole = V.sub(u, V.scale(d, V.dot(u, d))); pole = V.len(pole) < .02 ? [0, -.3, -1] : V.norm(pole);
  const palm = o.palm || [0, 0, 1];
  if (o.sh && o.sh[9] > 0 && !(o.wr <= -15)) o = { ...o, wr: 10 };     // seed hand: wrist long, slightly extended
  return { g: 0, cf: 1, dir: d, ext: Math.min(.996, V.len(w) / ARM), pole, wr: 0, ...o, palm: [-palm[0], palm[1], palm[2]] };
};
const soft = () => SHAPES.soft.slice(), rest = () => SHAPES.rest.slice(), globe = () => SHAPES.globe.slice();
const foot = (k, o) => ({ g: 1, p: [0, 0, 0], o: [0, 0, 0], dir: [0, -1, 0], cf: 0, ext: .9, pole: [k === 'R' ? -.2 : .2, 0, 1], pf: 0, te: 0, lift: 0, ...o });
const HERO = { lum: -14, thor: -8, neck: -6, head: -6 };
const mir = (v) => [-v[0], v[1], v[2]];

// leg that rests on the floor on its side or top: ankle and knee given as world positions
const legAt = (pel, q, side, ankle, knee, o = {}) => {
  const hip = V.add(pel, Q.rot(q, [side === 'R' ? -DIM.hipHalf : DIM.hipHalf, 0, 0])), d = V.sub(ankle, hip);
  return { g: 0, cf: 0, p: [ankle[0], 0, ankle[2]], dir: V.norm(d), ext: Math.min(.996, V.len(d) / LEG), pole: V.norm(V.sub(knee, hip)), ...o };
};
const PIGEON = { pel: [0, .16, 0], q: eu(0, 62, 0) };
const TWIST = { pel: [0, .17, 0], q: comp(['x', 9], ['z', -78], ['y', 180], ['x', -90]) };   // the outer tip lays the chest on the mat
// point a free hand at a spot that depends on the solved body (a forearm, a knee, the back of the head);
// `short` stops the wrist before the spot so the fingers, not the wrist, land on it
function reach(P, k, target, o = {}, short = 0) {
  const sh = solve(P).H[k].sh, full = V.sub(target, sh), d = V.norm(full);
  Object.assign(P.H[k], { g: 0, cf: 0, dir: d, ext: Math.min(.996, (V.len(full) - short) / ARM), wr: 0, ...o });
}
// turn a free hand so the back of the hand faces `back` and the fingers point along `tip` (tip ⟂ back)
function aimFingers(P, k, back, tip) {
  const S = solve(P), f = V.norm(V.sub(S.H[k].wrist, S.H[k].elbow)), yf = V.dot(back, f);
  const yd0 = V.norm(V.sub(back, V.scale(f, yf))), n = Math.sqrt(Math.max(0, 1 - yf * yf)), fd = V.sub(V.scale(f, n), V.scale(yd0, yf));
  const x = V.cross(fd, tip);
  Object.assign(P.H[k], { wr: -Math.asin(yf) * 180 / Math.PI, dev: Math.atan2(V.dot(x, back), V.dot(fd, tip)) * 180 / Math.PI });
}
const flat = () => [0, -3, -6, -6, .55, 24, -12, -6, 0, 0];
const STAND = { pel: [0, .855, -.05], q: eu(0, 16, 0) };
const standSP = () => SP({ lum: -15, thor: -9, neck: 2, head: 6 });
const standFoot = () => ({ p: [-.11, 0, .01], o: [-4, 0, 0], pole: [-.12, 0, 1] });
const kneelFoot = () => ({ p: [-.10, 0, -.40], o: [0, 80, 0], pole: [-.05, -.3, 1] });
const seed = () => SHAPES.seed.slice();
const both = (ua, fa, o) => arm(ua, fa, { sh: seed(), ...o });
const inRoom = (ua, fa, o) => ({ ...both(ua, fa, o), cf: 0 });
const ecstasyArm = () => arm([.02, .70, .71], [-.20, .02, -.98], { palm: [-1, 0, 0], wr: -28, sh: seed() });
const SUPINE = { pel: [0, .11, 0], q: eu(180, -90, 0) };
const supineSP = () => SP({ lum: -6, thor: 2, neck: 2 });
const supineFoot = () => ({ p: [.13, 0, -.48], o: [180, 0, 0], pole: [0, 1, 0] });   // lying yawed 180°, the right side is +X
const PANTHER = { pel: [0, .12, -.24], q: eu(0, 84, 0) };
const PRAYER = { pel: [0, .245, -.24], q: eu(0, 4, 0) };
const TWISTSIT = { pel: [.08, .12, -.24], q: comp(['y', -45], ['x', 40]) };
const LEGUP = { pel: [.045, .815, -.07], q: eu(0, 14, 0) };
// RAW poses: only the RIGHT-lead (or symmetric) version is authored.
const RAW = {
  seedKata: {
    sym: true, pel: [0, .52, -.15], q: eu(0, 92, 0), sp: SP({ ...HERO, neck: -8 }),
    RH: { p: [-.16, 0, .33], pole: [-.7, 0, -.5] },
    RF: { p: [-.10, 0, -.60], o: [0, 80, 0], pole: [-.15, -.3, 1] },
  },
  crouchingCat: {
    sym: true, pel: [0, .74, -.30], q: eu(0, 120, 0), sp: SP(HERO),
    RH: { p: [-.17, 0, .42], pole: [-.6, .2, -.7] },
    RF: { p: [-.12, 0, -.47], o: [0, 50, 0], pole: [-.25, .1, 1] },
  },
  catWave: {
    sym: true, pel: [0, .56, -.14], q: eu(0, 98, 0), sp: SP({ ...HERO, lum: -16 }),
    RH: { p: [-.16, 0, .40], pole: [-.7, 0, -.5] },
    RF: { p: [-.12, 0, -.47], o: [0, 50, 0], pole: [-.25, .1, 1] },
  },
  wristPrep: {
    sym: true, pel: [0, .50, 0], q: eu(0, 0, 0), sp: SP({ lum: -14, thor: -8, neck: -4, head: -4 }),
    RH: arm([.10, -.90, .42], [-.02, .10, 1], { palm: [0, -1, 0], sh: soft() }),
    RF: { p: [-.10, 0, -.40], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  levelOne: {
    sym: true, pel: [0, .50, 0], q: eu(0, 0, 0), sp: SP({ lum: -14, thor: -10, neck: -6, head: -6 }),
    RH: arm([.06, .03, 1], [.06, .03, 1], { palm: [-1, 0, 0], sh: SHAPES.seed.slice() }),
    RF: { p: [-.10, 0, -.40], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  // forearm work on all fours (from the reference photos): thumbs up, little-finger side of the seed hand on the mat
  sphinxArms: {   // elbows and forearms down, elbows a little ahead of the shoulders
    sym: true, pel: [0, .481, -.10], q: eu(0, 130.6, 0), sp: SP({ lum: -18, thor: -10, neck: -16, head: -10 }),
    RH: { p: [-.188, 0, .659], o: [0, .5, 90], pole: [0, -.961, .276], sh: SHAPES.fist.slice() },
    RF: { p: [-.10, 0, -.50], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  icePicks: {     // fists dig in, elbows hover a few cm above the mat
    sym: true, pel: [0, .481, -.10], q: eu(0, 127.2, 0), sp: SP({ lum: -22, thor: -10, neck: -20, head: -12 }),
    RH: { p: [-.188, 0, .702], o: [0, 11.2, 90], pole: [0, -.921, .391], sh: SHAPES.fist.slice() },
    RF: { p: [-.10, 0, -.50], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  serviceArms: {
    sym: true, pel: [0, .50, 0], q: eu(0, 0, 0), sp: SP({ lum: -14, thor: -8, neck: -4, head: -4 }),
    RH: arm([.20, -.80, .57], [.04, .55, .83], { palm: [0, 1, 0], wr: 8, sh: rest() }),
    RF: { p: [-.10, 0, -.40], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  ecstasyArms: {
    sym: true, pel: [0, .50, 0], q: eu(0, 0, 0), sp: SP({ lum: -14, thor: -12, neck: -6, head: -8 }), wing: [.012, .022],
    RH: arm([.02, .70, .71], [-.20, .02, -.98], { palm: [-1, 0, 0], wr: -28, sh: SHAPES.seed.slice() }),
    RF: { p: [-.10, 0, -.40], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  globeHands: {
    sym: true, pel: [0, .50, 0], q: eu(0, 0, 0), sp: SP({ lum: -14, thor: -10, neck: -4, head: -4 }),
    RH: arm([.55, -.22, .75], [-.85, .02, .75], { palm: [0, -.5, -.87], sh: globe() }),
    RF: { p: [-.10, 0, -.40], o: [0, 80, 0], pole: [-.05, -.3, 1] },
  },
  springStep: {
    pel: [-.02, .40, -.06], q: eu(0, 78, 0), sp: SP({ ...HERO, neck: -8 }),
    RH: { p: [-.17, 0, .34], pole: [-.7, 0, -.5] },
    LH: { p: [.17, 0, .34], pole: [.7, 0, -.5] },
    RF: { p: [-.34, 0, .30], o: [-18, 0, 0], pole: [-.6, .2, .8] },
    LF: { p: [.10, 0, -.62], o: [0, 62, 0], pole: [0, -.3, 1] },
  },
  lowBowLunge: {
    pel: [0, .50, -.05], q: eu(0, 22, 0), sp: SP({ lum: -16, thor: -8, neck: -2, head: -2 }),
    RH: { g: 0, dir: [-.12, .15, .98], ext: .72, pole: [-.1, -1, -.1], palm: [0, 1, 0], wr: 6 },
    LH: { g: 0, dir: [.12, .15, .98], ext: .72, pole: [.1, -1, -.1], palm: [0, 1, 0], wr: 6 },
    RF: { p: [-.12, 0, .42], pole: [-.2, 0, 1] },
    LF: { p: [.10, 0, -.52], o: [0, 64, 0], pole: [.1, -.3, 1] },
  },
  twistedCatLunge: {
    pel: [-.041, .503, -.073], q: eu(0, 80, 0), sp: SP({ lum: -12, thor: -8, neck: -4, head: -4, ly: -14, ty: -46, ny: -10 }),
    RH: { g: 0, dir: [-.15, 1, .06], ext: .996, pole: [-.3, 0, -1], palm: [0, 0, 1], wr: 0 },
    LH: { p: [.042, 0, .398], pole: [.7, 0, -.5] },
    RF: { p: [-.40, 0, .32], o: [-15, 0, 0], pole: [-.6, .2, .8] },
    LF: { p: [.12, 0, -.60], o: [0, 62, 0], pole: [.1, -.3, 1] },
  },
  risingBow: {
    pel: [0, .62, -.02], q: eu(0, 8, 0), sp: SP({ lum: -16, thor: -10, neck: -4, head: -6 }),
    RH: { g: 0, dir: [-.25, .75, .6], ext: .996, pole: [-.3, 0, -1], palm: [1, 0, 0], wr: 0 },
    LH: { g: 0, dir: [.25, .75, .6], ext: .996, pole: [.3, 0, -1], palm: [-1, 0, 0], wr: 0 },
    RF: { p: [-.12, 0, .46], pole: [-.15, 0, 1] },
    LF: { p: [.10, 0, -.50], o: [0, 70, 0], pole: [.1, -.2, 1] },
  },
  wideStance: {
    pel: [0, .58, 0], q: eu(0, 0, 0), sp: SP({ lum: -14, thor: -8, neck: 0, head: 0 }),
    RH: arm([.80, .02, .60], [-.15, .97, .19]),
    LH: mirrorHand(arm([.80, .02, .60], [-.15, .97, .19])),
    RF: { p: [-.14, 0, .55], pole: [-.1, 0, 1] },
    LF: { p: [.20, 0, -.55], o: [45, 0, 0], pole: [.6, 0, .8] },
  },
  sideBow: {
    pel: [0, .58, 0], q: eu(0, 0, 0), sp: SP({ lum: -8, thor: -4, neck: 0, head: 0, lr: 14, tr: 16 }),
    RH: arm([.24, -.90, .36], [-.02, -.88, .47], { palm: [-1, 0, 0], sh: rest() }),
    LH: { g: 0, dir: [-.45, .85, .05], ext: .996, pole: [.3, 0, -1], palm: [-1, 0, 0], wr: 0 },
    RF: { p: [-.14, 0, .55], pole: [-.1, 0, 1] },
    LF: { p: [.20, 0, -.55], o: [45, 0, 0], pole: [.6, 0, .8] },
  },
  infinityBalance: {
    pel: [-.043, .848, .134], q: eu(0, 126, 0), sp: SP({ lum: -12, thor: -6, neck: -8, head: -8, ly: 8, ty: 36, ny: 10 }),
    RH: { p: [-.191, 0, .546], pole: [-.7, 0, -.5] },
    LH: { g: 0, dir: [.2, 1, 0], ext: .996, pole: [.3, 0, -1], palm: [0, 0, 1], wr: 0 },
    RF: { p: [-.10, 0, .08], pole: [-.15, 0, 1] },
    LF: { g: 0, dir: [.12, .05, -.99], ext: .82, pole: [0, -1, -.2], pf: 35 },
  },
  hopWide: {
    sym: true, pel: [0, .62, -.22], q: eu(0, 118, 0), sp: SP(HERO),
    RH: { p: [-.17, 0, .40], pole: [-.6, .2, -.7] },
    RF: { p: [-.34, 0, -.40], o: [-20, 50, 0], pole: [-1, 0, .4] },
  },
  hopNarrow: {
    sym: true, pel: [0, .78, -.30], q: eu(0, 120, 0), sp: SP(HERO),
    RH: { p: [-.17, 0, .40], pole: [-.6, .2, -.7] },
    RF: { p: [-.07, 0, -.50], o: [0, 50, 0], pole: [.2, 0, 1] },
  },
  sidePlankBow: {
    pel: [0, .534, -.218], q: comp(['y', -90], ['z', -52]), sp: SP({ lum: -4, thor: -2, lr: -12, tr: -14 }),
    LH: { p: [.033, 0, .24], o: [-90, 0, 0], pole: [0, 0, -1] },
    RH: { g: 0, dir: [-.12, .85, .5], ext: .996, pole: [0, 0, -1], palm: [-1, 0, 0], wr: 0 },
    LF: { p: [0, 0, -.881], o: [-90, 0, -90], pole: [-1, 0, 0] },
    RF: { p: [-.12, 0, -.70], o: [-90, 0, 0], pole: [-1, 0, 0] },
  },
  blueMoonPrep: {
    sym: true, pel: [0, .98, .25], q: eu(0, 170, 0), sp: SP({ lum: -12, thor: -6, neck: -6, head: -6 }),
    RH: { p: [-.17, 0, .45], pole: [-.6, .2, -.7] },
    RF: { p: [-.12, 0, .16], o: [0, 75, 0], pole: [-.1, 0, 1] },
  },
  humbleCat: {   // knees on the mat, hips up and back, chest sinking between long arms
    noFit: true, sym: true, pel: [0, .45, -.20], q: eu(0, 133, 0), sp: SP({ lum: -14, thor: -8, neck: -10, head: -8 }),
    RH: { p: [-.19, 0, .69], pole: [-.4, 1, 0] },
    RF: { p: [-.15, 0, -.51], o: [0, 80, 0], pole: [-.36, -.93, .2] },
  },
  gluteBridge: {
    sym: true, pel: [0, .33, 0], q: comp(['y', 180], ['x', -124]), sp: SP({ lum: -8, thor: 6, neck: 10, head: 0 }),
    RH: { p: [.28, 0, -.146], o: [180, 0, 0], pole: [.5, .2, 0], sh: soft() },
    RF: { p: [.10, 0, -.52], o: [180, 0, 0], pole: [0, 1, .3] },
  },
  twistRest: {   // knees stacked and resting on the mat to one side, both shoulders down
    noFit: true, wing: [0, 0], pel: TWIST.pel, q: TWIST.q, sp: SP({ lum: -2, ly: 39, ty: 39 }),
    RH: { g: 0, cf: 1, dir: [-1, -.05, -.07], ext: .99, pole: [0, 0, -1], palm: [0, 1, 0], wr: 0, sh: rest() },
    LH: { g: 0, cf: 1, dir: [1, -.05, -.07], ext: .99, pole: [0, 0, -1], palm: [0, 1, 0], wr: 0, sh: rest() },
    RF: legAt(TWIST.pel, TWIST.q, 'R', [.43, .05, -.31], [.445, .055, .09], { pf: 35, o: [180, 0, 0] }),
    LF: legAt(TWIST.pel, TWIST.q, 'L', [.40, .14, -.30], [.405, .15, .10], { pf: 35, o: [180, 0, 0] }),
  },
  savasana: {
    wing: [0, 0], sym: true, pel: [0, .10, 0], q: eu(180, -90, 0), sp: SP({ lum: -4, thor: 2 }),
    RH: { p: [.266, 0, -.072], o: [180, 0, 180], pole: [.5, .2, 0], sh: rest() },
    RF: { p: [.13, 0, -.78], o: [180, -62, 0], pole: [0, 1, 0] },
  },

  // ========== NEW ADVANCED POWER FLOW POSES ==========
  // Bowspring Warrior 1 (right lead)
  // Bowspring Warrior 1 (right lead): long arms overhead, back leg strong
  warrior1: {
    pel: [-.02, .56, -.05], q: eu(0, 8, 0), sp: SP({ lum: -16, thor: -10, neck: -2, head: 2 }),
    RH: arm([.14, .90, .42], [.06, .93, .36], { palm: [-1, 0, 0], sh: SHAPES.seed.slice() }),
    LH: arm([-.14, .90, .42], [-.06, .93, .36], { palm: [1, 0, 0], sh: SHAPES.seed.slice() }),
    RF: { p: [-.13, 0, .44], o: [-6, 0, 0], pole: [-.2, .1, 1] },
    LF: { p: [.13, 0, -.76], o: [10, 45, 0], pole: [.1, -.15, 1] },
  },
  // Bowspring Warrior 2 (right lead)
  // Bowspring Warrior 2 (right lead): chest to the side, arms on the horizon, gaze over the front hand
  warrior2: {
    pel: [0, .52, -.02], q: eu(90, 0, 0), sp: SP({ lum: -12, thor: -8, neck: -2, head: 0, ny: -44, hy: -36 }),
    RH: arm([1, .04, .10], [1, .04, .10], { palm: [0, -1, 0], sh: SHAPES.seed.slice() }),
    LH: arm([-1, .04, .10], [-1, .04, .10], { palm: [0, -1, 0], sh: SHAPES.seed.slice() }),
    RF: { p: [0, 0, .53], o: [0, 0, 0], pole: [.1, .2, 1] },
    LF: { p: [0, 0, -.815], o: [68, 0, 0], pole: [.6, .2, -.2] },
  },
  // Bowspring Warrior 3 (right lead – balancing)
  // Bowspring Warrior 3 (right lead, balancing): one long line from fingertips to the back heel
  warrior3: {
    pel: [-.03, .89, .02], q: eu(0, 100, 0), sp: SP({ lum: -14, thor: -8, neck: -8, head: -6 }),
    RH: arm([.13, .98, .12], [.07, .99, .10], { palm: [-1, 0, 0], sh: SHAPES.seed.slice() }),
    LH: arm([-.13, .98, .12], [-.07, .99, .10], { palm: [1, 0, 0], sh: SHAPES.seed.slice() }),
    RF: { p: [-.08, 0, .06], pole: [-.1, 0, 1] },
    LF: { g: 0, dir: [.03, .02, -1], ext: .985, pole: [0, -1, -.1], pf: 20 },
  },
  // Bowspring Pigeon (right lead)
  pigeon: {   // front shin lies on the mat, back leg long with the top of the foot down, fingertips beside the hips
    noFit: true, pel: PIGEON.pel, q: PIGEON.q, sp: SP({ lum: -16, thor: -10, neck: -4, head: -4 }),
    RH: { p: [-.21, 0, .49], pole: [-.4, 0, -1] },
    LH: { p: [.21, 0, .49], pole: [.4, 0, -1] },
    RF: legAt(PIGEON.pel, PIGEON.q, 'R', [.07, .055, .15], [-.274, .055, .373], { pf: 50, o: [90, 0, 0] }),
    LF: legAt(PIGEON.pel, PIGEON.q, 'L', [.09, .05, -.827], [.09, -.2, -.40], { pf: 82, o: [180, 0, 0], fn: [0, -1, 0] }),
  },
  // Enhanced Seed Hands standing for fascia power
  seedPower: {   // standing, arms forward, palms facing each other
    sym: true, ...STAND, sp: standSP(), RH: inRoom([.10, .03, 1], [.07, .06, 1], { palm: [-1, 0, 0] }), RF: standFoot(),
  },
  // Deep fascia spiral lunge
  // Deep fascia spiral lunge: twist toward the front leg, one arm up and back, the other forward
  spiralLunge: {
    pel: [-.05, .48, -.06], q: eu(0, 14, 0), sp: SP({ lum: -14, thor: -10, neck: -4, head: -4, ly: -18, ty: -36, ny: -8 }),
    RH: arm([.45, .88, -.12], [.40, .91, -.10], { palm: [-1, 0, 0], sh: SHAPES.seed.slice() }),
    LH: arm([-.10, -.22, .97], [-.04, -.10, .99], { palm: [1, 0, 0], sh: SHAPES.seed.slice() }),
    RF: { p: [-.16, 0, .45], o: [-10, 0, 0], pole: [-.25, .1, 1] },
    LF: { p: [.12, 0, -.76], o: [0, 58, 0], pole: [.1, -.25, 1] },
  },

  // ========== standing shoulder basics (wings) ==========
  earthArms: {   // arms long beside and slightly ahead of the thighs, turned in so the palms face back
    sym: true, ...STAND, sp: standSP(), RH: inRoom([.32, -.89, .33], [.32, -.89, .33], { palm: [0, 0, -1] }), RF: standFoot(),
  },
  horizonArms: {
    sym: true, ...STAND, sp: standSP(), RH: inRoom([.06, .03, 1], [.06, .03, 1], { palm: [0, -1, 0] }), RF: standFoot(),
  },
  seaweedSway: {   // arms stay where they are in space while the ribs slide under them (animated in app.js)
    sym: true, ...STAND, sp: standSP(), RH: inRoom([.10, .03, 1], [.10, .03, 1], { palm: [0, -1, 0] }), RF: standFoot(),
  },
  crissCross: {   // forearms cross near the wrists, right over left
    ...STAND, sp: standSP(),
    RH: inRoom([-.40, -.10, .91], [-.40, -.10, .91], { palm: [0, -1, 0] }),
    LH: mirrorHand(inRoom([-.40, -.24, .885], [-.40, -.24, .885], { palm: [0, -1, 0] })),
    RF: standFoot(),
  },
  openArms: {
    sym: true, ...STAND, sp: standSP(), RH: inRoom([1, .02, .05], [1, .02, .05], { palm: [0, 1, 0] }), RF: standFoot(),
  },
  vVector: {   // forward, up and apart
    sym: true, ...STAND, sp: standSP(), RH: inRoom([.66, .27, .70], [.66, .27, .70], { palm: [0, -1, 0] }), RF: standFoot(),
  },
  // ========== shoulders on the mat ==========
  wishbone: {   // lunge on the back knee; the front-side hand crosses over to hold the other forearm
    noFit: true, pel: [0, .455, -.22], q: eu(0, 93, 0), sp: SP({ lum: -12, thor: -8, neck: -6, head: -4, lr: -2, tr: -8, nr: -4, hr: -4 }),
    RF: { p: [-.27, 0, .14], o: [-10, 0, 0], pole: [-.3, .35, 1] },
    LF: { p: [.12, 0, -.62], o: [0, 75, 0], pole: [0, -.9, .35] },
    LH: { p: [.13, 0, .37], o: [8, 0, 0], pole: [.6, .2, -.6] },
    after: (P) => {
      const S = solve(P), t = V.lerp(S.H.L.wrist, S.H.L.elbow, .30);
      reach(P, 'R', V.add(t, [-.035, .03, 0]), { pole: [-1, .55, -.2], palm: [.8, -.6, 0], sh: globe() }, .06);
    },
  },
  seatedTwist: {   // both knees to one side, sitting on the outer hip, straight arms
    noFit: true, pel: TWISTSIT.pel, q: TWISTSIT.q, sp: SP({ lum: -10, thor: -8, neck: -6, head: -4, ly: 16, ty: 30, ny: 10, lr: -6, tr: -8 }),
    RF: legAt(TWISTSIT.pel, TWISTSIT.q, 'R', [-.19, .065, -.50], [-.34, .055, -.06], { pf: 45 }),
    LF: legAt(TWISTSIT.pel, TWISTSIT.q, 'L', [-.15, .05, -.44], [-.26, .055, .00], { pf: 45 }),
    RH: { p: [0, 0, 0], pole: [-.7, 0, -.6] }, LH: { p: [0, 0, 0], pole: [.7, 0, -.6] },
    after: (P) => { const S = solve(P); for (const [k, sg] of [['R', -1], ['L', 1]]) P.H[k].p = [S.H[k].sh[0] + sg * .03, 0, S.H[k].sh[2] + .10]; },
  },
  headrestArm: {   // half forward bend: one hand above the knee, the other behind the head
    noFit: true, pel: [0, .80, -.16], q: eu(0, 46, 0), sp: SP({ lum: -16, thor: -12, neck: -14, head: -10 }),
    RF: { p: [-.13, 0, .03], o: [-6, 0, 0], pole: [-.15, 0, 1] }, LF: { p: [.13, 0, .03], o: [6, 0, 0], pole: [.15, 0, 1] },
    after: (P) => {
      let S = solve(P);
      reach(P, 'L', V.add(V.lerp(S.F.L.knee, S.F.L.hip, .14), [.01, .035, .045]), { pole: [.8, 0, -.6], palm: [0, -.4, -1], sh: globe() }, .05);
      S = solve(P);
      reach(P, 'R', V.add(S.head, Q.rot(S.sq[5], [-.075, .015, -.095])), { pole: [-1, .1, .45], palm: Q.rot(S.sq[5], [.3, 0, 1]), sh: soft() }, .02);
    },
  },
  // ========== one-leg balances ==========
  openLeg: {   // knee lifted and opened to the side, shin crossing toward the midline, hand holding it
    noFit: true, pel: LEGUP.pel, q: LEGUP.q, sp: standSP(),
    LF: { p: [.05, 0, .02], pole: [.08, 0, 1] },
    RF: legAt(LEGUP.pel, LEGUP.q, 'R', [-.47, .62, .10], [-.25, .92, .29], { pf: 12, te: 28, fn: [-1, .15, .45] }),   // ankle wider than the knee, foot turned out (taco)
    LH: mirrorHand(both([.85, .02, .50], [.80, .28, .52], { palm: [0, -1, 0] })),
    after: (P) => {   // hand takes the outside of the shin just below the knee, fingers wrapping round it, drawing the leg outward
      const F = solve(P).F.R, ax = V.norm(V.sub(F.ankle, F.knee));
      const out = V.norm(V.sub([-1, 0, 0], V.scale(ax, -ax[0]))), tip = V.norm([.25, -.65, .72]);
      const at = V.add(V.lerp(F.knee, F.ankle, .2), V.sub(V.scale(out, .055), V.scale(tip, .045)));
      reach(P, 'R', at, { pole: [-1, .1, -.3], palm: V.scale(out, -1), sh: globe() });
      aimFingers(P, 'R', out, tip);
    },
  },
  sunWave: sunKey(0, -.03, {}, [.25, .95, .1], [.05, 1, .05], [1, 0, 0], [0, 1, 0]),
  sunW1: sunKey(55, -.09, {}, [1, .1, 0], [1, .2, .05], [-1, 0, 0], [0, 1, 0]),
  sunW2: sunKey(105, -.15, { lum: 2, thor: 14, neck: 6, head: 8 }, [.85, .35, .4], [.8, .4, .45], [-1, 0, 0], [0, 1, 0]),
  sunW3: sunKey(105, -.15, { lum: 2, thor: 14, neck: 6, head: 8 }, [.3, .3, .9], [-.3, .3, .9], null, null, .27),
  sunW4: sunKey(55, -.09, {}, [.3, -.8, .4], [-.6, .3, .7], null, null, .18),
  sunW5: sunKey(0, -.03, {}, [.3, -.9, .2], [-.6, .4, .7], null, null, .16),
  sunW6: sunKey(-4, -.02, { lum: -15, thor: -20, neck: -4, head: -10 }, [.95, -.25, -.2], [1, -.25, -.05], [0, 0, -1], [0, -1, 0]),
  infinityLeg: {   // thigh forward at hip height, shin hanging, pointed foot beside the standing knee
    noFit: true, pel: LEGUP.pel, q: LEGUP.q, sp: standSP(),
    LF: { p: [.055, 0, .01], pole: [.08, 0, 1] },
    RF: legAt(LEGUP.pel, LEGUP.q, 'R', [.06, .54, .25], [-.02, .84, .36], { pf: 65, fn: [0, 0, 1] }),   // knee straight ahead, sole on the front of the standing knee
    RH: both([.10, .22, .97], [.02, 1, .05], { palm: [0, 0, -1] }),   // chin-up bar arms, seed hands
    LH: mirrorHand(both([.10, .22, .97], [.02, 1, .05], { palm: [0, 0, -1] })),
  },
  // ========== standing finale ==========
  crescent: {   // side bend with ecstasy arm on top, lower hand on the leg
    noFit: true, pel: [.07, .82, -.07], q: eu(0, 16, 0), sp: SP({ lum: -14, thor: -8, neck: 2, head: 6, lr: 14, tr: 18, nr: 4, ty: 14 }),
    RF: { p: [-.13, 0, .02], o: [-6, 0, 0], pole: [-.15, 0, 1] }, LF: { p: [.15, 0, .02], o: [6, 0, 0], pole: [.15, 0, 1] },
    LH: mirrorHand(ecstasyArm()),
    after: (P) => {
      const S = solve(P);
      reach(P, 'R', V.add(V.lerp(S.F.R.knee, S.F.R.hip, .10), [-.05, .02, .04]), { pole: [-1, 0, -.5], palm: [1, 0, -.3], sh: globe() }, .05);
    },
  },
  backBend: {
    sym: true, pel: [0, .815, .0], q: eu(0, 6, 0), sp: SP({ lum: -18, thor: -20, neck: -4, head: -6 }),
    RH: inRoom([1, .14, .12], [1, .14, .12], { palm: [0, 1, 0] }), RF: standFoot(),
  },
  // ========== prone and supine shoulder work ==========
  pantherPrep: {   // on the belly, hands wide, elbows up, chest lifted, legs bent to a square
    noFit: true, sym: true, pel: PANTHER.pel, q: PANTHER.q, sp: SP({ lum: -16, thor: -22, neck: -16, head: -12 }),
    RH: { p: [-.37, 0, .34], o: [-10, 0, 0], pole: [-.9, 1, -.35] },
    RF: legAt(PANTHER.pel, PANTHER.q, 'R', [-.11, .46, -.69], [-.11, .055, -.66], { pf: 5 }),
  },
  supineReach: {
    wing: [0, 0], ...SUPINE, sp: supineSP(),
    RH: both([.03, .03, 1], [.03, .03, 1], { palm: [-1, 0, 0] }),
    LH: mirrorHand(arm([.34, -.93, -.05], [.34, -.93, -.05], { palm: [0, 0, 1], sh: rest() })),
    RF: supineFoot(),
  },
  chinUpBar: {
    wing: [0, 0], sym: true, ...SUPINE, sp: supineSP(), RH: both([.12, .03, 1], [.04, 1, .03], { palm: [0, 0, -1] }), RF: supineFoot(),
  },
  supineCactus: {
    wing: [0, 0], sym: true, ...SUPINE, sp: supineSP(), RH: both([1, .02, -.05], [.02, 1, -.02], { palm: [0, 0, 1] }), RF: supineFoot(),
  },
  superhero: {
    wing: [0, 0], sym: true, ...SUPINE, sp: supineSP(), RH: both([.27, .96, -.02], [.27, .96, -.02], { palm: [0, 0, 1] }), RF: supineFoot(),
  },
  prayer: {   // sitting on the heels, palms together before the heart, fingers pointing up
    noFit: true, pel: PRAYER.pel, q: PRAYER.q, sp: SP({ lum: -12, thor: -10, neck: 4, head: 8 }),
    RF: legAt(PRAYER.pel, PRAYER.q, 'R', [-.09, .095, -.26], [-.11, .055, .16], { pf: 60, fn: [0, -1, 0] }),
    LF: legAt(PRAYER.pel, PRAYER.q, 'L', [.09, .095, -.26], [.11, .055, .16], { pf: 60, fn: [0, -1, 0] }),
    after: (P) => {
      const c = solve(P).sj[3];
      for (const [k, sg] of [['R', -1], ['L', 1]]) {
        reach(P, k, V.add(c, [sg * .019, -.02, .17]), { pole: [sg, -.75, -.05], palm: [-sg, 0, 0], sh: flat() });
        aimFingers(P, k, [sg, 0, 0], [0, .985, .17]);
      }
    },
  },
};

function mirrorHand(h) { const mx = (v) => [-v[0], v[1], v[2]]; return { ...h, dir: mx(h.dir), pole: mx(h.pole), palm: mx(h.palm) }; }

export function bakeRaw(name, raw, opts = {}) {
  const P = {
    pel: raw.pel.slice(), pq: raw.q.slice(), sp: raw.sp.slice(), wing: raw.wing || GIRDLE.slice(),
    H: { R: hand('R', raw.RH || {}), L: hand('L', raw.LH || mirrorOf(hand('L', {}), hand('R', raw.RH || {}), 'H')) },
    F: { R: foot('R', raw.RF || {}), L: foot('L', raw.LF || {}) },
    mus: {}, band: [0, 0, 0, 0],
  };
  if (raw.sym) {  // derive the opposite limb by mirroring the right
    const M = mirrorPose({ ...P, mus: {} });
    if (!raw.LH) P.H.L = M.H.L; if (!raw.LF) P.F.L = M.F.L;
  } else {
    if (!raw.LH) P.H.L = mirrorPose({ ...P, mus: {} }).H.L;
    if (!raw.LF) P.F.L = mirrorPose({ ...P, mus: {} }).F.L;
  }
  for (const id of MUSCLE_IDS) P.mus[id] = [.1, .1];
  return P;
}
function mirrorOf(a) { return a; }

export function buildAll() {
  const out = {};
  for (const [name, raw] of Object.entries(RAW)) {
    const P = bakeRaw(name, raw);
    P.name = name;
    if (!raw.noFit) fitPelvis(P);
    if (raw.after) raw.after(P);   // hands that hold something are aimed once the body is in place
    out[name + '@R'] = P;
    out[name + '@L'] = raw.sym ? P : mirrorPose(P);
  }
  return out;
}
export { RAW };

// ---- Sunrise Wave: 15 s looping flow (fold on the exhale, rise in namaste, open the chest) ----
function sunKey(th, z, sp, ua, fa, back, tip, d) {
  const c = Math.cos(th * D2R), n = Math.sin(th * D2R);
  const w = (v, s) => [s * v[0], v[1] * c - v[2] * n, v[1] * n + v[2] * c];
  return {
    noFit: true, sym: true, wing: [0, 0], pel: [0, .815 - Math.max(0, th) * .0003, z], q: eu(0, th, 0), sp: Object.keys(sp).length ? SP(sp) : standSP(),
    RF: { p: [-.07, 0, .01], pole: [-.08, 0, 1] }, RH: both(ua, fa, { palm: back ? back.map((x) => -x) : [-1, 0, 0] }),
    after: (P) => {
      const chest = solve(P).sj[3];
      for (const [k, s] of [['R', -1], ['L', 1]]) {
        if (d) { reach(P, k, [s * .02, chest[1] - n * d, chest[2] + c * d], { pole: [s, -.5, -.2], palm: [-s, 0, 0], sh: seed() }); aimFingers(P, k, [s, 0, 0], w([0, 1, 0], s)); }
        else aimFingers(P, k, w(back, s), w(tip, s));
      }
    },
  };
}
const SUN_T = [0, 2, 4, 5.2, 7.2, 9.2, 11.2, 13.2, 15], SUN_N = ['sunWave', 'sunW1', 'sunW2', 'sunW3', 'sunW4', 'sunW5', 'sunW6', 'sunW6', 'sunWave'];
let sunKF;
function spline(a, b, c, d, u, k0, k1) {   // cubic Hermite (Catmull-Rom tangents) over every number in a pose
  if (typeof b === 'number') { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * (c - a) * k0 + (3 * u2 - 2 * u3) * c + (u3 - u2) * (d - b) * k1; }
  if (Array.isArray(b)) return b.map((v, i) => spline(a[i], v, c[i], d[i], u, k0, k1));
  if (b && typeof b === 'object') return Object.fromEntries(Object.keys(b).map((k) => [k, spline(a[k], b[k], c[k], d[k], u, k0, k1)]));
  return u < .5 ? b : c;
}
export function sunriseMove(P, t, fx) {
  if (!sunKF) { const A = buildAll(); sunKF = SUN_N.map((x) => A[x + '@R']); }
  const x = t % 15, i = SUN_T.findIndex((v, j) => x >= v && x < SUN_T[j + 1]), T = SUN_T, len = T[i + 1] - T[i];
  const prev = i ? i - 1 : 7, next = i < 7 ? i + 2 : 1, k0 = len / (T[i + 1] - (i ? T[i - 1] : T[7] - 15)), k1 = len / ((i < 7 ? T[i + 2] : T[1] + 15) - T[i]);
  for (const key of ['pel', 'pq', 'sp', 'wing', 'H', 'F']) P[key] = spline(sunKF[prev][key], sunKF[i][key], sunKF[i + 1][key], sunKF[next][key], (x - T[i]) / len, k0, k1);
  const m = Math.hypot(...P.pq); P.pq = P.pq.map((v) => v / m);
  const sm = (v) => v * v * (3 - 2 * v);
  Object.assign(fx, x < 5.2 ? { ph: 'out', b: 1 - sm(x / 5.2), left: 5.2 - x } : x < 13.2 ? { ph: 'in', b: sm((x - 5.2) / 8), left: 13.2 - x } : { ph: 'hold', b: 1, left: 15 - x });
}
