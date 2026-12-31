// Morning Alchemist: three flows, 31 moves. Each move = a base pose + a motion run during the hold.
import { V, Q, clamp } from './math.js';
import { solve, fitPelvis, clone, DIM, ARM, LEG, SIDE } from './skeleton.js';
import { SP } from './poses.js';
import { SHAPES } from './hand.js';
import { tr, EN } from './lang.js';

const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, sin = Math.sin, TAU = Math.PI * 2;
const win = (u, a, b, f = 1) => sm((u - a) / f) * sm((b - u) / f);
// ---- pose parts. Figure faces +Z, its right is -X
const arm = (k, out, up, fwd, ext = .97, o = {}) => ({ g: 0, p: [0, 0, 0], o: [0, 0, 0], dir: V.norm([SIDE[k] * out, up, fwd]), cf: 1, ext, pole: [SIDE[k] * .5, -.3, -.8], palm: [-SIDE[k], 0, .2], wr: 0, dev: 0, sh: SHAPES.soft.slice(), lift: 0, ...o });
const onFloor = (k, x, z) => arm(k, .1, -1, 0, .996, { g: 1, cf: 0, p: [SIDE[k] * x, 0, z], sh: SHAPES.dome.slice(), pole: [SIDE[k] * .6, 0, -.8], palm: [0, 0, 1] });
const foot = (k, x = .11, z = 0, yaw = 5, heel = 0, pole = .12) => ({ g: 1, p: [SIDE[k] * x, 0, z], o: [SIDE[k] * yaw, heel, 0], dir: [0, -1, 0], cf: 0, ext: .9, pole: [SIDE[k] * pole, 0, 1], pf: 0, te: 0, lift: 0 });
const pair = (f) => ({ R: f('R'), L: f('L') });
function pose({ y = .86, x = 0, z = 0, pitch = 5, sp = {}, H, F, fit } = {}) {
  const P = { pel: [x, y, z], pq: Q.eul(0, pitch, 0), sp: SP(sp), H: pair(H || ((k) => arm(k, .16, -1, .04))), F: pair(F || ((k) => foot(k))), mus: {}, band: [0, 0, 0, 0] };
  if (fit) fitPelvis(P);
  return P;
}
// hand to a world point
function reach(P, k, t, o = {}) { const d = V.sub(t, solve(P).H[k].sh); Object.assign(P.H[k], { g: 0, cf: 0, dir: V.norm(d), ext: clamp(V.len(d) / ARM, .2, .996), ...o }); }
function ankleTo(P, k, t, pole) { const S = solve(P).F[k], d = V.sub(t, S.hip); Object.assign(P.F[k], { g: 0, cf: 0, dir: V.norm(d), ext: clamp(V.len(d) / LEG, .2, .99), pole: V.norm(pole) }); }
const body = (P, i, o) => { const S = solve(P); return V.add(S.sj[i], Q.rot(S.sq[Math.min(i, 5)], o)); };
const spine = (P, seg, pitch = 0, roll = 0, yaw = 0) => { P.sp[seg * 3] += pitch; P.sp[seg * 3 + 1] += roll; P.sp[seg * 3 + 2] += yaw; };
const all = (P, pitch, roll, yaw) => { for (let i = 0; i < 4; i++) spine(P, i, pitch / 4, roll / 4, yaw / 4); };
const tilt = (P, pitch, yaw = 0, roll = 0) => { P.pq = Q.mul(Q.eul(yaw, 0, 0), Q.mul(P.pq, Q.eul(0, pitch, roll))); };
const wave = (t, T) => sin(TAU * t / T);
// ---- bases
const stand = (o) => pose(o);
const hinge = () => pose({ y: .79, z: -.09, pitch: 32, sp: { thor: 14, neck: -18 }, F: (k) => foot(k, .2, 0, 14) });
const onHands = (P) => { for (const k of ['R', 'L']) reach(P, k, V.add(solve(P).F[k].knee, [SIDE[k] * .02, .12, .05]), { sh: SHAPES.dome.slice() }); return P; };
const heels = () => pose({ y: .215, z: -.24, pitch: 4, sp: { lum: -8, thor: -5 }, H: (k) => arm(k, .1, -.8, .55, .8), F: (k) => foot(k, .1, -.40, 0, 80, .05) });
const quad = (y, heel, z = -.40) => pose({ y, z: -.12, pitch: 90, sp: { neck: -8 }, H: (k) => onFloor(k, .17, .34), F: (k) => foot(k, .11, z, 0, heel, .05), fit: true });
const wide = (x, yaw, y, heel = 0) => pose({ y, pitch: 8, sp: { lum: -8 }, F: (k) => foot(k, x, 0, yaw, heel, yaw / 45), H: (k) => arm(k, .12, -.55, .75, .7) });
const heart = (P) => { for (const k of ['R', 'L']) { reach(P, k, body(P, 2, [SIDE[k] * .026, -.035, .19]), { pole: [SIDE[k], -.5, 0] }); point(P, k, [SIDE[k], 0, 0], [0, 1, 0]); } };
// palm together before the heart: back of the hand faces `back`, fingers point along `tip`
function point(P, k, back, tip) {
  const S = solve(P), f = V.norm(V.sub(S.H[k].wrist, S.H[k].elbow)), yf = V.dot(back, f), yd = V.norm(V.sub(back, V.scale(f, yf))), fd = V.sub(V.scale(f, Math.sqrt(Math.max(0, 1 - yf * yf))), V.scale(yd, yf)), x = V.cross(fd, tip);
  Object.assign(P.H[k], { wr: -Math.asin(yf) * 180 / Math.PI, dev: Math.atan2(V.dot(x, back), V.dot(fd, tip)) * 180 / Math.PI, sh: SHAPES.rest.slice() });
}

// key: [en, fa, cue fa, cue en, base, motion(P, t, fx, dur), muscles, {tr, br, hop, glute, fk}]
const M = {
  prep: ['Get ready', 'آماده‌باش', 'ایستادن خنثی؛ وزن کم‌کم به سمت حرکت بعد', 'Neutral rest, shifting toward the first move', () => stand(), (P, t) => { P.pel[0] += .025 * wave(t, 3); }, 'foot:.2'],
  fasciaTapping: ['Fascia Tapping', 'ضربه روی فاشیا', 'ضربه‌های سبک: بازوها، ران‌ها، سینه، بالای پشت؛ مچ رها', 'Light taps: arms, legs, chest, upper back; loose wrists', () => stand({ pitch: 6 }), (P, t) => {
    const zone = Math.floor(t / 4) % 4;
    ['R', 'L'].forEach((k, n) => {
      const o = k === 'R' ? 'L' : 'R', tap = .06 * Math.abs(sin(t * 7 + n * 1.57)), S = solve(P), run = .5 + .45 * wave(t + n, 2);
      const to = zone === 0 ? V.add(V.lerp(S.H[o].sh, S.H[o].wrist, run), [0, .02, .06 + tap]) : zone === 1 ? V.add(V.lerp(S.F[k].hip, S.F[k].knee, run), [0, 0, .12 + tap])
        : zone === 2 ? body(P, 3, [SIDE[k] * .06, 0, .17 + tap]) : body(P, 4, [-SIDE[k] * .14, .02 + tap, -.04]);
      reach(P, k, to);
    });
  }, 'delt:.3,fore:.3'],
  standingSpinalWave: ['Standing Spinal Wave', 'موج ایستادهٔ ستون فقرات', 'موج از لگن به کمر، پشت، گردن و سر؛ زانو نرم', 'Wave: pelvis, lumbar, thoracic, neck, head; soft knees', () => stand({ y: .83 }), (P, t) => {
    tilt(P, 13 * wave(t, 5)); for (let i = 0; i < 6; i++) spine(P, i, 12 * sin(TAU * t / 5 - (i + 1) * .85)); P.pel[2] += .04 * sin(TAU * t / 5 + .5);
  }, 'mult:.55,erec:.5,rect:.35', { fk: 'FK' }],
  segmentRollDown: ['Segment Roll Down', 'رول‌داون مهره‌به‌مهره', 'اول چانه؛ مهره‌به‌مهره پایین، سپس چیدن ستون از پایین', 'Chin first, roll down bone by bone, restack from the base', () => stand({ y: .83, H: (k) => arm(k, .12, -1, .02, .98, { cf: 0 }) }), (P, t) => {
    const u = t % 14, at = (d) => sm((u - d) / 2.6) * (1 - sm((u - 8 - (1.2 - d)) / 3.6));
    for (let i = 0; i < 6; i++) spine(P, i, [16, 18, 18, 16, 20, 14][i] * at((5 - i) * .6));
    const low = at(3.4); tilt(P, 62 * low); P.pel[2] -= .12 * low;
  }, 'ham:.55,erec:.4,mult:.4', { fk: 'FK' }],
  lymphaticHops: ['Lymphatic Hops', 'پرش ریز لنفاوی', 'پرش ۲ تا ۴ سانتی روی سینهٔ پا؛ همه‌چیز رها', '2–4 cm bounces on the balls of the feet', () => stand({ y: .83, F: (k) => foot(k, .11, 0, 5, 14) }), (P, t) => {
    const h = Math.abs(sin(t * 7)); P.pel[1] += .032 * h; for (const k of ['R', 'L']) { P.F[k].lift = .02 * h; P.H[k].dir = V.norm([SIDE[k] * (.18 + .05 * h), -1, .06]); }
  }, 'calf:.7,foot:.6'],
  twistingHops: ['Twisting Hops', 'پرش چرخشی', 'پرش ریز با چرخش ملایم لگن و دنده‌ها؛ فرود نرم', 'Small hops with gentle counter-rotation', () => stand({ y: .83, F: (k) => foot(k, .1, 0, 3, 14) }), (P, t) => {
    const h = Math.abs(sin(t * 7)), s = sin(t * 3.5); P.pel[1] += .032 * h; tilt(P, 0, 16 * s); all(P, 0, 0, -34 * s);
    for (const k of ['R', 'L']) { P.F[k].lift = .025 * h; P.F[k].o[0] += 16 * s; P.H[k].dir = V.norm([SIDE[k] * .6, -.7, SIDE[k] * .25 * s]); }
  }, 'obl:.65,calf:.6'],
  crossCrawlMarch: ['Cross Crawl March', 'مارش ضربدری', 'زانوی راست به آرنج چپ، سپس برعکس', 'Right knee to left elbow, then switch', () => stand(), (P, t) => {
    const s = wave(t, 2.2);
    for (const [k, o, v] of [['R', 'L', Math.max(0, s)], ['L', 'R', Math.max(0, -s)]]) {
      const a = sm(v); P.F[k].lift = .36 * a; P.F[k].p[2] += .1 * a; P.F[k].o[1] = 30 * a;
      P.H[o].dir = V.norm([SIDE[o] * mix(.2, -.25, a), mix(-1, -.45, a), mix(.1, .85, a)]); P.H[o].ext = mix(.97, .55, a);
      all(P, 16 * a, 0, SIDE[k] * 26 * a);
    }
  }, 'rect:.7,obl:.7,quad:.6'],
  deadArmsSwings: ['Dead Arms + Swings', 'دست‌های رها و تاب', 'اول تکان رها، بعد تاب کامل شانه؛ کتف آزاد', 'Shake loose, then full pendulum arcs', () => stand({ y: .83 }), (P, t, fx, dur) => {
    const big = sm((t - dur * .35) / 2);
    ['R', 'L'].forEach((k, n) => { const a = mix(.12 * sin(t * 11 + n), 1.1 - 1.9 * Math.cos(t * 2.3 + n * .25), big); Object.assign(P.H[k], { dir: V.norm([SIDE[k] * .22, -Math.cos(a), sin(a)]), pole: [SIDE[k], 0, -.5] }); P.pel[1] += .008 * sin(t * 4.6); });
  }, 'delt:.45,serr:.4'],
  golfSwing: ['Golf Swing', 'تاب گلف', 'زنجیرهٔ چرخش: مچ پا، لگن، ستون، شانه', 'Rotate ankles, hips, spine, shoulders; arms trail', () => stand({ y: .81, pitch: 22, F: (k) => foot(k, .2, 0, 12) }), (P, t) => {
    const s = wave(t, 3.6), lag = sin(TAU * t / 3.6 - .5); tilt(P, 0, 30 * s); all(P, 0, 0, 40 * s);
    for (const k of ['R', 'L']) { P.F[k].o[1] = 38 * sm(SIDE[k] * -s); reach(P, k, body(P, 2, [.42 * lag + SIDE[k] * .02, -.32 + .55 * lag * lag, .32])); }
  }, 'obl:.75,gmed:.55,lat:.5', { fk: 'FK' }],
  trunkTwist: ['Trunk Twist', 'چرخش تنه', 'چرخش چپ و راست؛ دست‌ها کمی دیرتر از جناغ', 'Yaw side to side; arms lag behind the sternum', () => stand({ y: .83, F: (k) => foot(k, .17) }), (P, t) => {
    const s = wave(t, 3); tilt(P, 0, 10 * s); all(P, 0, 0, 52 * s);
    for (const k of ['R', 'L']) { const l = sin(TAU * t / 3 - 1); P.H[k].dir = V.norm([SIDE[k] * (.3 + .55 * Math.abs(l)), -.75, -SIDE[k] * .55 * l]); }
  }, 'obl:.7,mult:.45', { fk: 'FK' }],
  fasciaFullTwist: ['Fascia Full Twist', 'پیچش کامل فاشیا', 'شانه و زانوی مخالف به هم؛ متناوب', 'Opposite shoulder and knee cross the midline', () => stand({ y: .83 }), (P, t) => {
    const s = wave(t, 4.5);
    for (const [k, v] of [['R', sm(s)], ['L', sm(-s)]]) {
      const o = k === 'R' ? 'L' : 'R'; P.F[k].lift = .3 * v; P.F[k].p[0] -= SIDE[k] * .14 * v; P.F[k].p[2] += .1 * v; all(P, 22 * v, 0, SIDE[k] * 55 * v);
      Object.assign(P.H[o], { dir: V.norm([SIDE[o] * mix(.2, -.6, v), mix(-1, -.35, v), mix(.1, .75, v)]) }); P.H[k].dir = V.norm([SIDE[k] * .5, -.6, -.55 * v]);
    }
  }, 'obl:.9,serr:.55,add:.5'],
  forwardFoldPulses: ['Forward Fold Pulses', 'خم به جلو با نبض', 'تاشدن از لگن، زانو نرم، نبض ۵ تا ۸ سانتی، گردن رها', 'Hip hinge, soft knees, small pulses, neck loose', () => stand({ y: .76, z: -.17, pitch: 98, sp: { lum: 12, thor: 18, neck: 14, head: 8 }, H: (k) => arm(k, .08, -1, 0, .93, { cf: 0 }), F: (k) => foot(k, .13) }), (P, t) => {
    const s = sin(t * 7); P.pel[1] += .032 * s; tilt(P, -4 * s);
  }, 'ham:.8,gmax:.4'],
  downDogWalk: ['Down Dog Walk', 'راه‌رفتن در سگ سر پایین', 'شکل V؛ پاشنه‌ها به نوبت به زمین؛ ستون بلند', 'Inverted V; pedal the heels; long spine', () => pose({ y: .76, z: -.1, pitch: 128, sp: { lum: -5, thor: -6, neck: -4 }, H: (k) => onFloor(k, .18, .52), F: (k) => foot(k, .11, -.52, 2, 8), fit: true }), (P, t) => {
    const s = wave(t, 2.6); for (const k of ['R', 'L']) P.F[k].o[1] = 4 + 46 * sm(.5 + SIDE[k] * s); P.pel[0] += .03 * s;
  }, 'ham:.7,calf:.75,delt:.6,serr:.6', { tr: 2, fk: 'IK' }],
  catCow: ['Cat–Cow', 'گربه–گاو', 'دم: قوس و نگاه بالا؛ بازدم: گرد و چانه داخل', 'Inhale extends, exhale rounds', () => quad(.50, 80), (P, t, fx) => {
    const k = fx.b * 2 - 1; spine(P, 0, -20 * k); spine(P, 1, -18 * k); spine(P, 2, -16 * k); spine(P, 3, -14 * k); spine(P, 4, -18 * k); spine(P, 5, -16 * k); tilt(P, 9 * k);
  }, 'mult:.6,rect:.5,serr:.5', { tr: 2, br: [4, 0, 4], fk: 'IK' }],
  butterflyStretch: ['Butterfly Stretch', 'کشش پروانه', 'کف پاها به هم؛ زانوها آرام پایین؛ لگن بلند', 'Soles together; knees settle; tall pelvis', () => pose({ y: .12, z: -.1, sp: { lum: -8, thor: -6 } }), (P, t) => {
    const d = .09 * sm(.5 - .5 * Math.cos(t * 1.1));
    for (const k of ['R', 'L']) { ankleTo(P, k, [SIDE[k] * .035, .075, .18], [SIDE[k], .12 - d, .25]); reach(P, k, [SIDE[k] * .05, .12, .2]); }
  }, 'add:.6,pelv:.3', { tr: 2.2 }],
  cossackSquat: ['Cossack Squat', 'اسکوات قزاقی', 'وزن روی یک زانو؛ پای دیگر صاف؛ سینه باز', 'Shift into one knee, other leg straight, chest proud', () => wide(.46, 20, .68), (P, t) => {
    const s = wave(t, 7), a = Math.abs(s); P.pel[0] += .27 * s; P.pel[1] -= .24 * a; tilt(P, 20 * a);
  }, 'gmax:.85,quad:.8,add:.7', { glute: 1, fk: 'IK' }],
  sideLungeReach: ['Side Lunge Reach', 'لانج پهلو با کشش', 'یک زانو خم؛ دست مخالفِ پای صاف از بالای سر', 'Bend one knee, arc an arm over the straight leg', () => wide(.42, 16, .72), (P, t) => {
    const s = wave(t, 10), a = sm(Math.abs(s) * 1.4), k = s > 0 ? 'L' : 'R';   // bent side
    P.pel[0] += SIDE[k] * .2 * a; P.pel[1] -= .08 * a; all(P, 0, -SIDE[k] * 30 * a, 0);
    Object.assign(P.H[k], { dir: V.norm([mix(SIDE[k] * .2, -SIDE[k] * .45, a), mix(-.6, 1, a), mix(.7, .05, a)]), ext: .97, pole: [SIDE[k], 0, -.4] });
  }, 'obl:.7,gmax:.7,quad:.65,add:.6', { glute: 1 }],
  balletSquat: ['Ballet Squat', 'پلیه باله', 'ران از لگن باز؛ پاشنه بالا؛ زانو روی پنجه', 'Plié, heels lifted, knees over toes', () => wide(.29, 48, .76, 30), (P, t) => {
    P.pel[1] -= .13 * sm(.5 - .5 * Math.cos(t * 1.6));
  }, 'gmax:.8,add:.7,calf:.75,quad:.7', { glute: 1, fk: 'IK' }],
  horseStance: ['Horse Stance', 'ایستادن اسب', 'پاها باز؛ لگن خنثی؛ باسن فعال؛ تنه عمود', 'Wide squat, neutral pelvis, active glutes', () => wide(.42, 36, .64), (P, t) => {
    P.pel[1] += .006 * sin(t * 1.4); heart(P);
  }, 'gmax:.85,gmed:.75,quad:.8,add:.6', { glute: 1, br: [4, 0, 4], fk: 'IK' }],
  chairPose: ['Chair Pose', 'صندلی', 'وزن روی پاشنه؛ دست‌ها کنار گوش', 'Sit back into the heels, arms by the ears', () => pose({ y: .63, z: -.2, pitch: 34, sp: { lum: -12, thor: -6, neck: -4 }, H: (k) => arm(k, .14, 1, .12), F: (k) => foot(k, .09) }), (P, t) => {
    P.pel[1] += .008 * sin(t * 5);
  }, 'quad:.9,gmax:.7,erec:.6,delt:.55', { fk: 'IK' }],
  jumpTwist: ['Jump Twist', 'پرش و چرخش', 'پرش جمع؛ چرخش لگن و زانو در هوا؛ فرود نرم', 'Compact jump with yaw in flight; soft landing', () => stand({ y: .82, H: (k) => arm(k, .25, -.5, .6, .7) }), (P, t) => {
    const T = 1.7, n = Math.floor(t / T), u = t / T - n, air = u > .35 && u < .75 ? sin(Math.PI * (u - .35) / .4) : 0, crouch = u < .35 ? sin(Math.PI * u / .35) : u > .75 ? sin(Math.PI * (u - .75) / .25) : 0;
    const yaw = 28 * (n % 2 ? -1 : 1) * Math.cos(Math.PI * sm((u - .35) / .4)) * -1, c = Math.cos(yaw * Math.PI / 180), s = sin(yaw * Math.PI / 180);
    P.pel[1] += .17 * air - .15 * crouch; tilt(P, 14 * crouch, yaw); all(P, 0, 0, -yaw * .6);
    for (const k of ['R', 'L']) { const f = P.F[k], [x, , z] = f.p; f.p = [x * c + z * s, 0, z * c - x * s]; f.o[0] += yaw; f.pole = [sin(f.o[0] * Math.PI / 180), 0, c]; f.lift = .16 * air; }
  }, 'calf:.85,quad:.8,obl:.6,gmax:.7'],
  beastCrawl: ['Beast Crawl', 'خزش جانور', 'زانو ۲ تا ۳ سانت بالا؛ دست و پای مخالف؛ پشت صاف', 'Knees hover; opposite hand and foot step', () => quad(.53, 68, -.44), (P, t) => {
    const s = wave(t, 2.2);
    for (const [h, f, v] of [['R', 'L', Math.max(0, s)], ['L', 'R', Math.max(0, -s)]]) { P.H[h].lift = .08 * v; P.H[h].p[2] += .11 * v; P.F[f].lift = .06 * v; P.F[f].p[2] += .11 * v; }
    P.pel[2] += .02 * wave(t, 1.1);
  }, 'rect:.8,tva:.85,serr:.75,quad:.7,gmed:.55', { tr: 2, glute: 1, fk: 'IK' }],
  apeToCrab: ['Ape → Crab', 'میمون به خرچنگ', 'اسکوات عمیق، سپس میز وارونه با بازکردن لگن؛ بازگشت کنترل‌شده', 'Deep squat to reverse tabletop and back', () => pose({ y: .36, z: -.14, pitch: 40, sp: { thor: 8, neck: -14 }, H: (k) => onFloor(k, .1, .3), F: (k) => foot(k, .24, .06, 28, 0, .8), fit: true }), (P, t) => {
    const w = sm((.5 - .5 * Math.cos(TAU * t / 9)) * 1.5 - .25), arc = sin(Math.PI * w);
    P.pel[1] += .06 * w; P.pel[2] = mix(P.pel[2], -.2, w); tilt(P, -122 * w); spine(P, 2, -12 * w); spine(P, 4, 14 * w);
    for (const k of ['R', 'L']) { const h = P.H[k]; h.p = [SIDE[k] * (.1 + .12 * w + .2 * arc), 0, mix(.3, -.66, w)]; h.lift = .2 * arc; h.o = [SIDE[k] * 150 * w, 0, 0]; h.pole = [SIDE[k] * .4, 0, mix(-1, -.6, w)]; }
  }, 'gmax:.85,ham:.7,quad:.7,tri:.6', { tr: 2, glute: 1 }],
  bodyWave: ['Body Wave', 'موج بدن', 'موج سینوسی با اسکوات؛ دست‌ها پایین‌رفتن جلو، برخاستن عقب', 'Squat wave; arms forward down, back on the rise', () => stand(), (P, t) => {
    const p = TAU * t / 3.6, d = .5 - .5 * Math.cos(p);
    P.pel[1] -= .22 * d; P.pel[2] -= .09 * d; tilt(P, 26 * d); for (let i = 0; i < 6; i++) spine(P, i, 9 * sin(p - i * .7));
    for (const k of ['R', 'L']) P.H[k].dir = V.norm([SIDE[k] * .2, -Math.cos(2.2 * d - .7), sin(2.2 * d - .7)]);
  }, 'quad:.7,gmax:.7,erec:.5,delt:.4', { fk: 'FK' }],
  diaphragmaticBreathing: ['Diaphragmatic Breathing', 'تنفس دیافراگمی ۳۶۰°', 'دم ۴، بازدم ۶؛ دنده و شکم در همهٔ جهات باز می‌شوند', 'In 4, out 6; ribs and belly widen all around', () => heels(), (P) => {
    for (const k of ['R', 'L']) reach(P, k, body(P, 1, [SIDE[k] * .07, .02, .16]));
  }, 'diaph:.9', { tr: 2.2, br: [4, 0, 6] }],
  vacuumHold: ['Vacuum Hold', 'وکیوم شکمی', 'معده خالی. بازدم کامل، دنده‌ها را باز کنید بدون دم؛ شکم به داخل و بالا. فشار نیاورید', 'Empty stomach. Exhale fully, widen ribs without inhaling, belly in and up', () => onHands(hinge()), (P, t, fx) => {
    const u = t % 15, v = win(u, 4, 12, 1.2);
    Object.assign(fx, { b: u < 4 ? .6 * (1 - sm(u / 4)) : u > 12 ? .6 * sm((u - 12) / 3) : 0, ph: u < 4 ? 'out' : u < 12 ? 'hold' : 'in', left: u < 4 ? 4 - u : u < 12 ? 12 - u : 15 - u, ab: [v, 0, 0], band: [v, v, v] });
    spine(P, 2, 6 * v);
  }, 'tva:.95,diaph:.6,pelv:.7'],
  nauliKriya: ['Nauli Kriya', 'ناولی کریا', 'فقط معده خالی؛ در بارداری، قاعدگی، فتق، جراحی شکم، فشار خون یا بیماری قلبی انجام ندهید', 'Empty stomach only. Not in pregnancy, period, hernia, abdominal surgery, high blood pressure or heart disease', () => onHands(hinge()), (P, t, fx) => {
    const u = t % 20, v = win(u, 3, 16.5, 1), n = win(u, 5.5, 16, 1);
    const off = .048 * (win(u, 8, 11.2) - win(u, 10.8, 14) + (u > 14 && u < 16 ? sin(TAU * (u - 14)) : 0));   // +x = her left (vama)
    Object.assign(fx, { b: u < 3 ? .6 * (1 - sm(u / 3)) : u > 16.5 ? .6 * sm((u - 16.5) / 3) : 0, ph: u < 3 ? 'out' : u < 16.5 ? 'hold' : 'in', left: u < 3 ? 3 - u : u < 16.5 ? 16.5 - u : 20 - u, ab: [v, n, off], band: [v, v, v],
      note: u < 3 ? tr('بازدم کامل', 'Exhale fully') : u < 5.5 ? tr('اودیانا', 'Uddiyana') : u < 8 ? tr('مادیاما (وسط)', 'Madhyama (centre)') : u < 11 ? tr('واما (چپ)', 'Vama (left)') : u < 14 ? tr('داکشینا (راست)', 'Dakshina (right)') : u < 16 ? tr('چرخاندن', 'Churning') : tr('رها و دم', 'Release, inhale') });
    P.pel[0] += off * .5; all(P, 0, off * 90, 0);
  }, 'tva:.45,rect:.6,diaph:.4'],
  breathOfFire: ['Breath of Fire', 'تنفس آتش', 'بازدم تند بینی ۳ تا ۴ بار در ثانیه؛ فک و شانه رها؛ با سرگیجه توقف', 'Rapid nasal pumps; relaxed jaw; stop if dizzy', () => heels(), (P, t, fx) => {
    const s = .5 + .5 * sin(TAU * 3.3 * t); Object.assign(fx, { b: .45, ab: [.55 * (1 - s), 0, 0], ph: s > .5 ? 'in' : 'out' });
  }, 'tva:.85,diaph:.8', { tr: 1 }],
  bowspringFlow: ['Bowspring Flow', 'فلوی بوسپرینگ', 'دم: دست‌ها به طرفین؛ بازدم: بالا و شیرجهٔ فنری', 'Inhale arms wide; exhale sweep up and fold', () => stand({ y: .81, F: (k) => foot(k, .22, 0, 14) }), (P, t, fx) => {
    const u = t % 10, side = sm(u / 3), up = sm((u - 4) / 1.6), fold = win(u, 5, 10, 2);
    tilt(P, 62 * fold); P.pel[2] -= .14 * fold; all(P, -16 * (1 - fold) - 4 * fold, 0, 0);
    for (const k of ['R', 'L']) Object.assign(P.H[k], { dir: V.norm([SIDE[k] * mix(mix(.2, 1, side), .2, up), mix(mix(-1, 0, side), 1, up), .2 * up]), pole: [SIDE[k] * .3, 0, -1] });
    if (u > 8.6) for (const k of ['R', 'L']) P.H[k].dir = V.norm(V.lerp(P.H[k].dir, [SIDE[k] * .2, -1, 0], sm((u - 8.6) / 1.4)));
  }, 'gmax:.6,erec:.65,delt:.6,serr:.5', { br: [4, 0, 6] }],
  bowspringReach: ['Bowspring Reach', 'کشش بوسپرینگ', 'دنبالچه عقب و بالا؛ دست‌ها بالا؛ دنده‌های جلو باز', 'Tailbone back and up, arms overhead, ribs open', () => pose({ y: .79, z: -.09, pitch: 24, sp: { lum: -26, thor: -20, neck: -4 }, H: (k) => arm(k, .3, 1, .2), F: (k) => foot(k, .27, 0, 16) }), (P, t, fx) => {
    spine(P, 2, -6 * fx.b); P.pel[1] += .012 * fx.b;
  }, 'erec:.8,mult:.7,gmax:.6,delt:.55', { br: [4, 2, 4] }],
  treePose: ['Tree Pose', 'درخت', 'کف پا روی ساق یا ران (نه زانو)؛ دست‌ها جلوی قلب؛ هر سمت نیمی از زمان', 'Foot to calf or thigh, never the knee; switch halfway', () => stand({ F: (k) => foot(k, .09) }), (P, t, fx, dur) => {
    const half = dur / 2, k = t < half ? 'R' : 'L', o = k === 'R' ? 'L' : 'R', u = t < half ? t : t - half, a = sm(u / 2) * sm((half - u) / 2);
    P.pel[0] += SIDE[o] * .075 * a; heart(P);
    if (a > .02) { const from = solve(P).F[k].ankle; ankleTo(P, k, V.lerp(from, [SIDE[o] * .035, .56, .02], a), [SIDE[k] * a, 0, 1 - .8 * a]); }
  }, 'gmed:.85,foot:.8,gmax:.6,add:.5', { glute: 1 }],
  shambhavi: ['Shambhavi + Mula Bandha', 'شامباوی و مولا باندا', 'نگاه نرم و ثابت؛ کف لگن آرام بالا؛ تنفس آهسته', 'Soft steady gaze, gentle pelvic floor lift, slow breath', () => heels(), (P, t, fx) => {
    const q = .6 + .4 * sm(.5 - .5 * Math.cos(t * 1.25)); Object.assign(fx, { band: [q, 0, .6], lid: .42 });
    for (const k of ['R', 'L']) reach(P, k, V.add(solve(P).F[k].knee, [-SIDE[k] * .02, .1, -.04]), { palm: [0, 1, 0] });
  }, 'pelv:1,tva:.4', { tr: 2.2, br: [5, 0, 7], glute: 1 }],
};

const F = 'fasciaTapping', W = 'standingSpinalWave', R = 'segmentRollDown', open = [[W, 30], [R, 30], [F, 30]];
const spiral = [['golfSwing', 30], ['trunkTwist', 30], ['fasciaFullTwist', 40], ['forwardFoldPulses', 25], ['downDogWalk', 25]];
const core = [['diaphragmaticBreathing', 20], ['vacuumHold', 30], ['nauliKriya', 60], ['breathOfFire', 40]];
const close = [['bowspringFlow', 40], ['bowspringReach', 20], ['treePose', 30], ['shambhavi', 30]];
const lymph = [['lymphaticHops', 30], ['twistingHops', 30], ['crossCrawlMarch', 30], ['deadArmsSwings', 30]];
const hips = (a, b) => [['cossackSquat', a], ['sideLungeReach', 30], ['balletSquat', 30], ['horseStance', b], ['chairPose', 20]];
const animal = (a, b, c) => [['beastCrawl', a], ['apeToCrab', b], ['bodyWave', c]];
const S = (fa, en, list) => [tr(fa, en), list];
export const FLOWS = {
  recovery: [tr('کیمیاگر صبح · ریکاوری', 'Morning Alchemist · Recovery'),
    S('فاشیا و سیستم عصبی', 'Fascia & Nervous System', [[F, 40], [W, 40], [R, 40]]), S('پمپ لنف ملایم', 'Gentle Lymph Pump', [['lymphaticHops', 30], ['deadArmsSwings', 30], ['crossCrawlMarch', 30]]),
    S('تحرک ملایم', 'Gentle Mobility', [['trunkTwist', 30], ['forwardFoldPulses', 30], ['downDogWalk', 30], ['catCow', 40]]), S('بازکردن ملایم لگن', 'Gentle Hip Opening', [['horseStance', 30], ['sideLungeReach', 30], ['butterflyStretch', 40]]),
    S('تنفس و مرکز', 'Calm Breath & Core', [['diaphragmaticBreathing', 40], ['vacuumHold', 30]]), S('پایان', 'Closing', [['bowspringReach', 30], ['treePose', 30], ['shambhavi', 40]])],
  energy: [tr('کیمیاگر صبح · انرژی', 'Morning Alchemist · Energy'), S('ریست عصبی', 'Nervous System Reset', open), S('پمپ لنف', 'Lymph Pump', lymph), S('تحرک مارپیچی', 'Spiral Mobility', spiral),
    S('بازکردن لگن', 'Hip Opening', hips(40, 30)), S('فلوی حیوانی', 'Animal Flow', animal(45, 45, 30)), S('تنفس و مرکز', 'Breath & Core', core), S('یکپارچه‌سازی', 'Integration', close)],
  power: [tr('کیمیاگر صبح · قدرت', 'Morning Alchemist · Power'), S('ریست عصبی', 'Nervous System Reset', open), S('لنف و پرش چرخشی', 'Lymph Pump + Jump Twist', [...lymph, ['jumpTwist', 30]]), S('تحرک مارپیچی', 'Spiral Mobility', spiral),
    S('لگن قدرتی', 'Power Hip Opening', hips(50, 50)), S('فلوی حیوانی (حجم بیشتر)', 'Animal Flow (more volume)', animal(70, 60, 50)), S('تنفس و مرکز', 'Breath & Core', core), S('یکپارچه‌سازی', 'Integration', close)],
};
export function build(key, SECTIONS, ALL) {
  const out = [], add = (id, dur, sec) => {
    const [en, fa, cfa, cen, base, move, mus, o = {}] = M[id], T = o.tr ?? .6;
    ALL['al_' + id + '@R'] ||= base();
    const ik = o.fk === 'FK' ? tr('FK: زنجیرهٔ آزاد', 'FK chain') : o.fk === 'IK' ? tr('IK: تکیه‌گاه ثابت روی تشک', 'IK: planted on the mat') : tr('حرکت آزاد', 'Free');
    out.push({ id: 'al_' + id, sec, c: { fa, en, tr: T, hold: dur - T, back: 'normal', breath: o.br, cues: [EN ? cen : cfa, ...(o.glute ? [tr('باسن فعال، بدون قوس اضافهٔ کمر', 'Glutes on, no lumbar over-arch')] : [])],
      hand: { R: ik, L: ik }, foot: { R: ik, L: ik }, band: [o.glute ? .6 : 0, 0, 0, 0], move, mus: Object.fromEntries(mus.split(',').map((x) => x.split(':')).map(([m, v]) => [m, +v])) } });
  };
  SECTIONS.al = tr('آمادگی', 'Prep'); add('prep', 5, 'al');
  FLOWS[key].slice(1).forEach(([name, list], n) => { SECTIONS['al' + n] = name; for (const [id, d] of list) add(id, d, 'al' + n); });
  return out;
}
// run the move on top of the (already settled) base pose
export function animate(d, P, t, fx, dur) {
  const Q_ = clone(P); d.c.move(Q_, t, fx, dur);
  const e = sm(t / .5) * sm((dur - t) / .5), left = dur - t;
  const out = e >= 1 ? Q_ : mixPose(P, Q_, e);
  if (left < 3 && left > 2.8) out.pel[1] -= .012 * sin(Math.PI * (3 - left) / .2);   // end-of-step cue
  return out;
}
const lerp = (a, b, t) => (typeof a === 'number' ? mix(a, b, t) : Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k], t)])) : a);
function mixPose(a, b, t) { const r = lerp(a, b, t); r.pq = Q.slerp(a.pq, b.pq, t); return r; }
