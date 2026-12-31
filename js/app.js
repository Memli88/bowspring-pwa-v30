import { V, Q, clamp } from './math.js';
import { Renderer } from './gl.js';
import { Figure, actColor } from './figure.js';
import { EYES_CLOSED } from './face.js';
import { buildAll, MUSCLE_IDS } from './poses.js';
import { solve, blend, boundsOf } from './skeleton.js';
import { SHAPES } from './hand.js';
import { POSES, SEQ, BACK, MUSCLE_FA, BAND_FA, SECTIONS, TERMS, DIGDRAG, SAFETY } from './content.js';
import { FLOWS, build, animate } from './alchemist.js';
import { closeupHTML, closeupClick } from './closeup.js';
import { closeItems } from './palm3d.js';
import { between, settle, calm } from './transition.js';
import { EN, LANG, tr, num, PCT, setLang } from './lang.js';

const $ = (s) => document.querySelector(s), fa = num;
// static text of index.html: the English version is kept next to each element in data-en / data-en-aria
if (EN) {
  document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; document.title = 'Bowspring Power Flow';
  document.querySelectorAll('[data-en]').forEach((e) => e.textContent = e.dataset.en);
  document.querySelectorAll('[data-en-aria]').forEach((e) => e.setAttribute('aria-label', e.dataset.enAria));
  $('#bPrev path').setAttribute('d', 'M15 5l-7 7 7 7'); $('#bNext path').setAttribute('d', 'M9 5l7 7-7 7');   // previous points left in a left-to-right layout
}
const sideWord = (side) => (side === 'R' ? tr('راست', 'right') : tr('چپ', 'left'));
const PHASE = { in: tr('دم', 'Inhale'), hold: tr('باندا', 'Bandha'), out: tr('بازدم', 'Exhale') };
const ease = (t) => t * t * (3 - 2 * t);
// ---------------- poses ----------------
const ALL = buildAll();
const swapLR = (o) => ({ R: o.L, L: o.R });
function stepData(i) {
  const st = SEQ[i], side = st.side || 'R', key = st.id + '@' + side, c = st.c || POSES[st.id], P = ALL[key];
  const mirrored = side === 'L';
  const mus = {}; for (const id of MUSCLE_IDS) { let v = c.mus[id]; if (v == null) v = .1; if (!Array.isArray(v)) v = [v, v]; mus[id] = mirrored ? [v[1], v[0]] : v; }
  const pose = { ...P, mus, band: c.band.slice() };
  const hand = mirrored ? swapLR(c.hand) : c.hand, foot = mirrored ? swapLR(c.foot) : c.foot;
  const props = st.id === 'savasana' ? [{ pos: [0, .075, -.42] }] : [];
  const cues = c.cues.map((x) => x.replace(/\{(R|L)\}/g, (_, k) => sideWord(mirrored ? (k === 'R' ? 'L' : 'R') : k)));
  return { st, side, c, pose, hand, foot, cues, props, key };
}
const STEPS = SEQ.map((_, i) => stepData(i));
for (const d of STEPS) d.pose = settle(d.pose);
const TRANS = 4;
const HOLD = STEPS.reduce((a, d) => a + d.c.hold, 0);
const K15 = (900 - TRANS * STEPS.length) / HOLD;   // compressed 15-minute option
let K = 1;   // default: every pose held for its full time
const trans = (i) => STEPS[i]?.c.tr ?? TRANS;
const stepDur = (i) => trans(i) + STEPS[i].c.hold * (STEPS[i].c.move ? 1 : K);
// ---------------- state ----------------
const S0 = { idx: 0, t: 0, playing: false, layers: { skin: true, muscle: true, bone: false, bandha: true, skinAlpha: 1 }, tab: 'limbs', sound: true, auto: true, sheetOpen: false };
const A = S0;
let renderer, fig;
try { renderer = new Renderer($('#gl')); fig = new Figure(renderer); } catch (e) { $('#noGL').hidden = false; throw e; }
fig.ready.catch(() => { const n = $('#noGL'); n.textContent = tr('مدل بدن بارگذاری نشد؛ یک بار با اینترنت دوباره باز کنید.', 'The body model did not load. Open the app once more while online.'); n.hidden = false; });
// ---------------- audio ----------------
let ac = null;
function chime(f = 528, len = 3, vol = .08) {
  if (!A.sound) return; try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const now = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now + .02); g.gain.exponentialRampToValueAtTime(.0001, now + len); g.connect(ac.destination);
    [[1, 1], [2.76, .35], [5.4, .12]].forEach(([m, a]) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const gg = ac.createGain(); gg.gain.value = a; o.connect(gg); gg.connect(g); o.start(now); o.stop(now + len); });
  } catch (e) { }
}
// ---------------- wake lock ----------------
let wl = null;
async function wake(on) { try { if (on && 'wakeLock' in navigator) wl = await navigator.wakeLock.request('screen'); else if (wl) { await wl.release(); wl = null; } } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && A.playing) wake(true); });
// ---------------- camera ----------------
const cam = { yaw: 38, pit: 14, dist: 3, target: [0, .5, 0], fov: .62, zoom: 1, tdist: 3, ttarget: [0, .5, 0] };
{
  const el = $('#gl'), ptr = new Map(); let last = 0;
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); });
  el.addEventListener('pointerup', (e) => { ptr.delete(e.pointerId); const n = performance.now(); if (n - last < 300) { cam.yaw = 38; cam.pit = 14; cam.zoom = 1; } last = n; });
  el.addEventListener('pointercancel', (e) => ptr.delete(e.pointerId));
  el.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId)) return; const p = ptr.get(e.pointerId);
    if (ptr.size === 1) { cam.yaw -= (e.clientX - p[0]) * .45; cam.pit = clamp(cam.pit + (e.clientY - p[1]) * .3, A.under ? -80 : -5, 80); }
    else if (ptr.size === 2) { const o = [...ptr.entries()].find(([id]) => id !== e.pointerId)[1]; const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); cam.zoom = clamp(cam.zoom * d0 / Math.max(d1, 1), .5, 1.8); }
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
  });
}
// ---------------- timeline ----------------
function currentPose(now) {
  const s = STEPS[A.idx], prev = A.idx > 0 ? STEPS[A.idx - 1] : s;
  if (A.t < trans(A.idx) && A.idx > 0 || (A.idx === 0 && A.t < 1.5)) { const via = s.st.via ? STEPS.find((d) => d.st.id === s.st.via).pose : null;   // change sides or legs through a safe in-between shape
    return A.idx === 0 ? s.pose : between(prev.pose, s.pose, clamp(A.t / trans(A.idx), 0, 1), prev.key + '>' + s.key, via); }
  return s.pose;
}
function breathAt(s, tt) {
  const [i, h, o] = s.c.breath || [4, 2, 4], cyc = i + h + o, u = tt % cyc;
  let b, ph, left;
  if (u < i) { b = ease(u / i); ph = 'in'; left = i - u; } else if (u < i + h) { b = 1; ph = h ? 'hold' : 'in'; left = i + h - u; } else { b = 1 - ease((u - i - h) / o); ph = 'out'; left = cyc - u; }
  return { b, ph, left, hold: u >= i && u < i + h, cyc, u };
}
let lastPhase = '', clock = 0;
function go(i, keep) { A.idx = clamp(i, 0, STEPS.length - 1); A.preview = !A.playing; A.t = 0; clock = 0; lastPhase = ''; ui(); if (!keep) chime(528 + (A.idx % 3) * 44, 3.5, .07); }
function setPlay(p) { A.playing = p; $('#icPlay').hidden = p; $('#icPause').hidden = !p; wake(p); if (p) chime(396, 4, .06); $('#isTxt').textContent = p ? tr('در حال اجرا', 'Playing') : tr('مکث', 'Paused'); }
// ---------------- UI ----------------
const arrow = (v) => (v > 0 ? '+' : '') + fa(Math.round(v));
function ankleTxt(a) { return Math.abs(a) < 7 ? tr('خنثی (۹۰°)', 'neutral (90°)') : a > 0 ? `${tr('پلانتارفلکشن', 'plantarflexion')} ${fa(Math.round(a))}°` : `${tr('دورسی‌فلکشن', 'dorsiflexion')} ${fa(Math.round(-a))}°`; }
function wristTxt(a) { return Math.abs(a) < 7 ? tr('خنثی', 'neutral') : a > 0 ? `${tr('اکستنشن', 'extension')} ${fa(Math.round(a))}°` : `${tr('فلکشن', 'flexion')} ${fa(Math.round(-a))}°`; }
let lastSolve = null;
function ui() {
  const d = STEPS[A.idx], c = d.c; $('#tFa').textContent = EN ? c.en.replace(/\s*\([^)]*\)/g, '') : c.fa.replace(/\s*\([^)]*\)/g, '') + (d.st.side ? (d.side === 'R' ? ' · سمت راست' : ' · سمت چپ') : '');
  { const t = $('#tFa'); t.style.fontSize = ''; for (let z = 16; z >= 12 && t.scrollWidth > t.clientWidth; z--) t.style.fontSize = z + 'px'; }   // long names shrink to fit
  $('#tEn').textContent = EN ? (d.st.side ? (d.side === 'R' ? 'Right side' : 'Left side') : '') : c.en;
  $('#stepNo').textContent = fa(A.idx + 1) + '/' + fa(STEPS.length); $('#secName').textContent = SECTIONS[d.st.sec];
  $('#dsum').textContent = '≈ ' + fa(Math.round(STEPS.reduce((a, _, i) => a + stepDur(i), 0) / 60)) + tr(' دقیقه', ' min');
  [...$('#dlist').children].forEach((li) => li.classList.toggle('cur', +li.dataset.i === A.idx));
  panel(true);
}
function panel(force) {
  const d = STEPS[A.idx], c = d.c, S = lastSolve; if (!S) return;
  const el = $('#panel'); let h = '';
  if (A.tab === 'limbs') {
    const L = [['H', 'R', tr('دست راست', 'Right hand'), d.hand.R], ['H', 'L', tr('دست چپ', 'Left hand'), d.hand.L], ['F', 'R', tr('پای راست', 'Right foot'), d.foot.R], ['F', 'L', tr('پای چپ', 'Left foot'), d.foot.L]];
    h = '<div class="grid">' + L.map(([g, k, nm, note]) => {
      const on = S.contact[g + k], ang = S.ang[g + k];
      const joint = g === 'H' ? `${tr('مچ دست', 'Wrist')}: <b>${wristTxt(ang.wrist)}</b>` : `${tr('مچ پا', 'Ankle')}: <b>${ankleTxt(ang.ankle)}</b>`;
      const bend = g === 'H' ? `${tr('آرنج', 'Elbow')}: <b>${fa(Math.round(ang.elbow))}°</b>` : `${tr('زانو', 'Knee')}: <b>${fa(Math.round(ang.knee))}°</b>`;
      return `<div class="card"><h4>${nm}<span class="tag ${on ? '' : 'air'}">${on ? tr('روی زمین', 'On floor') : tr('در هوا', 'In air')}</span></h4><div class="kv">${joint}</div><div class="kv">${bend}</div><div>${note}</div></div>`;
    }).join('') + '</div>';
  } else if (A.tab === 'back') {
    const b = BACK[c.back];
    const bn = (x) => (EN ? x.en : x.fa);
    h = `<div class="card"><h4><span><span class="bk">${bn(b)}</span><span class="kv">${tr(b.en + ' Back', 'Back shape')}</span></h4><div>${b.d}</div></div><div class="grid" style="margin-top:8px"><div class="card"><div class="kv">${tr('قوس کمر (+ = آنتاک)', 'Lumbar curve (+ = untucked)')}: <b>${arrow(S.ang.lumbarExt)}°</b></div><div class="kv">${tr('قوس سینه‌ای', 'Thoracic curve')}: <b>${arrow(S.ang.thoracicExt)}°</b></div></div><div class="card"><div class="kv">${tr('خم جانبی', 'Side bend')}: <b>${arrow(S.ang.sideBend)}°</b></div><div class="kv">${tr('پیچش ستون', 'Spinal twist')}: <b>${arrow(S.ang.twist)}°</b></div></div></div>
    <div class="card" style="margin-top:8px"><b>${tr('راهنمای انواع کمر', 'Back shapes')}</b><br>${Object.values(BACK).map((x) => `<span class="bk">${bn(x)}</span>${x.d}`).join('<br>')}</div>`;
  } else if (A.tab === 'mus') {
    const m = d.pose.mus, rows = MUSCLE_IDS.map((id) => [id, Math.max(m[id][0], m[id][1]), m[id]]).sort((a, b) => b[1] - a[1]).slice(0, 9);
    h = '<div class="card">' + rows.map(([id, v, rl]) => `<div class="mrow"><span>${MUSCLE_FA[id]}</span><span class="kv">${rl[0] === rl[1] ? fa(Math.round(v * 100)) + PCT : tr('ر ', 'R ') + fa(Math.round(rl[0] * 100)) + tr(' · چ ', ' · L ') + fa(Math.round(rl[1] * 100)) + PCT}</span></div><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div>`).join('') + '</div>' +
      `<div class="card" style="margin-top:8px"><b>${tr('باندا‌ها', 'Bandhas')}</b>` + d.pose.band.map((v, i) => `<div class="mrow"><span>${BAND_FA[i]}</span><span class="kv">${fa(Math.round(v * 100))}${PCT}</span></div><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div>`).join('') + '</div>';
  } else if (A.tab === 'palm') h = closeupHTML();
  else h = (['R', 'L'].some((k) => S.contact['H' + k]) && !['gluteBridge', 'savasana', 'twistRest', 'supineReach', 'chinUpBar', 'supineCactus', 'superhero', 'prayer'].includes(d.st.id) ? `<div class="card safety">${SAFETY}</div>` : '') + '<div class="card"><ul class="cues">' + (DIGDRAG.includes(d.st.id) ? [...d.cues, tr('دیگ–درگ: پنجه را پایین و جلو فشار دهید و هم‌زمان، بدون سُر خوردن، به عقب بکشید.', 'Dig-Drag: press the forefoot down and forward while pulling back, without sliding.')] : d.cues).map((x) => `<li>${x}</li>`).join('') + `</ul><div class="kv" style="margin-top:6px">${tr('ریتم تنفس', 'Breath rhythm (in - hold - out)')}: <b>${(c.breath || [4, 2, 4]).map(fa).join(' - ')}</b></div></div><div class="card" style="margin-top:8px"><b>${tr('اصطلاحات', 'Glossary')}</b>${TERMS.map(([n, t]) => `<p><b>${n}:</b> ${t}</p>`).join('')}</div>`;
  if (force || el.dataset.k !== A.tab + A.idx) { el.innerHTML = h; el.dataset.k = A.tab + A.idx; } else el.innerHTML = h;
}
const hud = document.createElement('div'); hud.id = 'hud'; document.body.appendChild(hud);
const tags = [[tr('مولا', 'Mula'), '#59ff8c'], [tr('اودیانا', 'Uddiyana'), '#33f2ff'], [tr('گلوی باز', 'Open throat'), '#a894ff']].map(([n, c]) => { const e = document.createElement('div'); e.className = 'btag'; e.textContent = n; e.style.color = c; e.hidden = true; document.body.appendChild(e); return e; });
const lab = document.createElement('div'); lab.id = 'clab'; lab.hidden = true; lab.innerHTML = `<span>${tr('تاکو', 'Taco')}</span><span>${tr('هیرو', 'Hero')}</span>`; document.body.appendChild(lab);
// drawer
$('#dset').insertAdjacentHTML('beforeend', `<label>${tr('مدت', 'Length')} <select id="optLen"><option value="full">${tr('کامل (حدود', 'Full (about')} ${fa(Math.round((HOLD + TRANS * STEPS.length) / 60))} ${tr('دقیقه', 'min')})</option><option value="15">${tr('فشرده (۱۵ دقیقه)', 'Short (15 min)')}</option></select></label>`);
const BASE = [...SEQ];
for (const [k, f] of Object.entries(FLOWS)) $('#optLen').add(new Option(f[0], k));
$('#optLen').onchange = (e) => { const v = e.target.value; setPlay(false); SEQ.splice(0, SEQ.length, ...(FLOWS[v] ? [BASE[0], ...build(v, SECTIONS, ALL)] : BASE)); const next = SEQ.map((_, i) => stepData(i)); for (const d of next) d.pose = settle(d.pose); STEPS.splice(0, STEPS.length, ...next); K = v === '15' ? K15 : 1; go(0, true); };
{
  const ol = $('#dlist'); let sec = '';
  STEPS.forEach((d, i) => {
    if (d.st.sec !== sec) { sec = d.st.sec; ol.insertAdjacentHTML('beforeend', `<li class="sec">${SECTIONS[sec]}</li>`); }
    ol.insertAdjacentHTML('beforeend', `<li data-i="${i}"><span class="n">${fa(i + 1)}</span><span>${EN ? d.c.en : d.c.fa}${d.st.side ? ` (${sideWord(d.side)})` : ''}</span><span class="s">${d.c.move ? Math.floor(STEPS.slice(0, i).reduce((a, _, j) => a + stepDur(j), 0) / 60) + ':' + String(Math.floor(STEPS.slice(0, i).reduce((a, _, j) => a + stepDur(j), 0) % 60)).padStart(2, '0') + ' · ' : ''}${fa(Math.round(stepDur(i)))}${tr('ث', 's')}</span></li>`);
  });
  ol.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) { $('#drawer').hidden = true; go(+li.dataset.i); } });
  $('#btnMenu').onclick = () => { $('#drawer').hidden = false; ol.querySelector('.cur')?.scrollIntoView({ block: 'center' }); };
  $('#dClose').onclick = () => $('#drawer').hidden = true;
  $('#optSound').onchange = (e) => A.sound = e.target.checked; $('#optAuto').onchange = (e) => A.auto = e.target.checked;
}
let warned = false;
function wristNote() {
  if (warned) return; warned = true;
  try { if (localStorage.getItem('wristNote')) return; localStorage.setItem('wristNote', '1'); } catch (e) { }
  const t = document.createElement('div'); t.id = 'toast';
  t.textContent = tr('پیش از تکیه روی دست‌ها مچ‌ها را گرم کنید. درد یا بی‌حسی یعنی توقف.', 'Warm up your wrists before putting weight on your hands. Pain or numbness means stop.');
  document.body.appendChild(t); t.onclick = () => t.remove(); setTimeout(() => t.remove(), 9000);
}
$('#bPlay').onclick = () => { if (!A.playing) wristNote(); setPlay(!A.playing); }; $('#bNext').onclick = () => go(A.idx + 1); $('#bPrev').onclick = () => go(A.idx - 1);
$('#grab').onclick = () => { A.sheetOpen = !A.sheetOpen; $('#sheet').classList.toggle('collapsed', !A.sheetOpen); };
$('#panel').onclick = (e) => { if (A.tab === 'palm' && closeupClick(e)) { const y = $('#panel').scrollTop; panel(true); $('#panel').scrollTop = y; } };
$('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; A.tab = b.dataset.t; [...$('#tabs').children].forEach((x) => x.classList.toggle('on', x === b)); panel(true); };
$('#layers').onclick = (e) => {
  const b = e.target.closest('.chip'); if (!b || !b.dataset.l) return; const l = b.dataset.l; A.layers[l] = !A.layers[l]; b.classList.toggle('on', A.layers[l]);
  if (l === 'bone') {          // see-through skin while the skeleton is shown, previous opacity afterwards
    const sl = $('#skinA');
    if (A.layers.bone && A.layers.skinAlpha > .5) { A.prevAlpha = A.layers.skinAlpha; A.layers.skinAlpha = .38; sl.value = 38; }
    else if (!A.layers.bone && A.prevAlpha) { A.layers.skinAlpha = A.prevAlpha; sl.value = Math.round(A.prevAlpha * 100); A.prevAlpha = 0; }
  }
};
{ // outfit (sport set, silver bikini, burgundy set) and backdrop (dark or grey), remembered on this device
  const get = (k) => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  fig.outfit = get('outfit') % 4; renderer.gray = get('backdrop') === 1; $('#backdrop').classList.toggle('on', renderer.gray);
  $('#outfit').addEventListener('click', () => { fig.outfit = (fig.outfit + 1) % 4; set('outfit', fig.outfit); });
  $('#backdrop').addEventListener('click', () => { renderer.gray = !renderer.gray; $('#backdrop').classList.toggle('on', renderer.gray); set('backdrop', renderer.gray ? 1 : 0); });
}
$('#skinA').oninput = (e) => A.layers.skinAlpha = e.target.value / 100;
// dynamic icon
function makeIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 180; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 180, 180); g.addColorStop(0, '#12202a'); g.addColorStop(1, '#0a0d14'); x.fillStyle = g; x.fillRect(0, 0, 180, 180);
  const h = new Date().getHours(), hue = 160 + (h / 24) * 60; x.strokeStyle = `hsl(${hue},80%,62%)`; x.lineWidth = 9; x.lineCap = 'round'; x.shadowColor = x.strokeStyle; x.shadowBlur = 14;
  x.beginPath(); x.moveTo(36, 138); x.bezierCurveTo(60, 40, 120, 40, 144, 138); x.stroke();
  x.lineWidth = 5; x.beginPath(); x.moveTo(36, 138); x.lineTo(144, 138); x.stroke(); x.beginPath(); x.arc(90, 70, 9, 0, 7); x.fillStyle = x.strokeStyle; x.fill();
  $('#touchIcon').href = c.toDataURL('image/png');
}
try { makeIcon(); } catch (e) { }
// ---------------- loop ----------------
let prevT = performance.now(), fpsAcc = 0;
function frame(now) {
  const dt = Math.min(.05, (now - prevT) / 1000); prevT = now; fpsAcc += dt;
  if (!A.playing && A.preview && A.t < trans(A.idx)) A.t = Math.min(trans(A.idx), A.t + dt);   // browsing while paused still moves into the chosen pose
  if (A.playing) {
    A.t += dt; clock += dt;
    if (A.t >= stepDur(A.idx)) { if (A.idx < STEPS.length - 1 && A.auto) go(A.idx + 1); else if (A.idx >= STEPS.length - 1) { setPlay(false); $('#isTxt').textContent = tr('پایان', 'Done'); } else A.t = stepDur(A.idx) - .01; }
  }
  const d = STEPS[A.idx], P = { ...currentPose(now) }; const hop = d.c.bounce ?? (d.st.id.startsWith('hop') ? .022 : 0); if (hop && A.playing && A.t > trans(A.idx)) P.pel = [P.pel[0], P.pel[1] + hop * Math.abs(Math.sin(A.t * 7.5)), P.pel[2]]; let S = calm(solve(P), A.idx, A.t / trans(A.idx)); lastSolve = S;
  if (d.st.id === 'wristPrep') {   // slow wrist circles with a soft curl and release of the fingers
    const tt = now / 1000, amp = clamp(A.t - trans(A.idx) + 1, 0, 1), dirn = Math.floor(tt / 9) % 2 ? -1 : 1, k = .5 - .5 * Math.cos(tt * 1.3);
    const move = (h, sg) => ({ ...h, wr: h.wr + 38 * amp * Math.sin(tt * 1.7), dev: 18 * amp * sg * dirn * Math.cos(tt * 1.7), sh: h.sh.map((v, i) => v + (SHAPES.seed[i] - v) * k * amp) });
    P.H = { R: move(P.H.R, 1), L: move(P.H.L, -1) }; S = solve(P); lastSolve = S;
  }
  if (d.st.id === 'seaweedSway') {   // ribs slide side to side under arms that stay where they are
    const w = Math.sin(now / 1000 * 1.25) * clamp(A.t - trans(A.idx) + 1, 0, 1) * clamp(stepDur(A.idx) - A.t, 0, 1), sp = P.sp.slice();
    for (const i of [1, 4]) sp[i] += w * 7;
    for (const i of [7, 10]) sp[i] -= w * 8;
    P.sp = sp; P.pel = [P.pel[0] + w * .032, P.pel[1], P.pel[2]]; S = solve(P); lastSolve = S;
  }
  let br = breathAt(d, A.playing ? Math.max(0, A.t - trans(A.idx)) : now / 1000);
  const fx = { b: br.b, ph: br.ph, left: br.left };
  if (d.c.move && A.t >= trans(A.idx)) {
    const Pm = animate(d, P, A.playing ? A.t - trans(A.idx) : now / 1000 % d.c.hold, fx, d.c.hold); Object.assign(P, Pm); S = solve(P); lastSolve = S;
    br = { ...br, b: fx.b, ph: fx.ph, left: fx.left, hold: fx.ph === 'hold' };
  }
  // mus/band interpolate through P already (blend handles mus + band); during hold use step data
  const mus = P.mus, band = P.band.slice();
  const cyc = (now / 1000) % 4, env = (x) => x > 0 && x < 1.7 ? Math.sin(Math.PI * x / 1.7) : 0;
  const CH = { foot: 0, calf: 1, tib: 1, ham: 2, gmax: 3, gmed: 3, erector: 4, es: 4 };
  fig.dd = DIGDRAG.includes(d.st.id) ? { dig: env(cyc), drag: env(cyc - 2), w(id) { const i = CH[id]; return i === undefined ? 0 : i < 2 ? env(cyc - (1 - i) * .15) : env(cyc - 2 - (i - 2) * .16); } } : null;
  fig.focus = A.focus;
  if (fig.dd) { const f = Q.rot(P.pq, [0, 0, 1]), z = fig.dd.dig - fig.dd.drag; P.pel = [P.pel[0] + f[0] * z * .022, P.pel[1] - z * .016, P.pel[2] + f[2] * z * .022, ...P.pel.slice(3)]; S = solve(P); lastSolve = S; }
  const ex = br.ph === 'out', str = (i) => .55 + .45 * Math.min(1, band[i]);
  fig.bandNow = [(ex || br.hold ? 1 : .4) * str(0), (ex ? 1 : .12) * str(1), (br.hold && !ex ? 1 : .12) * str(2)];
  if (fx.band) fig.bandNow = fx.band;
  fig.ab = fx.ab || null; fig.br360 = fx.ab ? fx.b * .4 : br.b; fig.lid = fx.lid || 0;
  if (Math.floor(now / 200) !== frame.h) { frame.h = Math.floor(now / 200);
    const top = MUSCLE_IDS.map((id) => { let v = Math.max(...mus[id]); if (fig.dd) v = Math.min(1, v * .7 + .55 * fig.dd.w(id)); return [id, v]; }).sort((a, b) => b[1] - a[1]).slice(0, 4);
    hud.innerHTML = (fx.note ? `<b>● ${fx.note}</b>` : '') + (d.c.back === 'taco' ? `<b>● ${tr('دست تاکو فعال', 'Taco hand active')}</b>` : '') + (fig.dd ? `<b>${cyc < 2 ? tr('دیگ: پنجه پایین و جلو', 'Dig: forefoot down and forward') : tr('درگ: کشش به عقب و بالا', 'Drag: pull back and up')}</b>` : '') + top.map(([id, v]) => `<div>${MUSCLE_FA[id]} ${fa(Math.round(v * 100))}${PCT}<i style="width:${v * 90}px;background:rgb(${actColor(v).map((x) => Math.round(x * 255))})"></i></div>`).join('') + tr(['گلوی باز', 'اودیانا (دنده‌ها بالا)', 'مولا (کف لگن)'], ['Open throat', 'Uddiyana (ribs up)', 'Mula (pelvic floor)']).map((n, i) => `<div style="opacity:${fig.bandNow[2 - i] > .5 ? 1 : .35}">${fig.bandNow[2 - i] > .5 ? '●' : '○'} ${n}</div>`).join(''); }
  const face = A.focus === 4;          // the bandha glow would sit on the face
  const rest = EYES_CLOSED.includes(d.st.id) && A.t >= trans(A.idx) * .7;
  const o = fig.update(S, { mood: { rest, lid: fig.lid, breath: br.b * 1.5, hold: br.hold, effort: Math.min(1, Math.max(0, (Math.max(...MUSCLE_IDS.map((id) => Math.max(...mus[id]))) - .6) / .3)) }, layers: face ? { ...A.layers, bandha: false } : A.layers, breath: br.b, t: now / 1000, mus, band, P, props: d.props, hold: br.hold, form: d.c.back, under: A.under });
  // camera framing
  const b = boundsOf(S), ctr = V.scale(V.add(b.lo, b.hi), .5), ext = V.sub(b.hi, b.lo);
  const asp = renderer.canvas.clientWidth / Math.max(1, renderer.canvas.clientHeight);
  const open = A.sheetOpen, ch = renderer.canvas.clientHeight, top = $('#island').getBoundingClientRect().bottom, bot = $('#sheet').getBoundingClientRect().top;
  const vis = clamp((bot - top) / ch, .6, 1), th2 = Math.tan(cam.fov / 2);
  const need = open ? Math.max(ext[1] + .5, (Math.max(ext[0], ext[2]) + .5) / asp) * .5 / th2 * 1.12 + .15 : Math.max((ext[1] + .26) / vis, (Math.max(ext[0], ext[2]) + .18) / asp) * .5 / th2 * 1.02 + .1;
  cam.tdist = need * cam.zoom; cam.dist += (cam.tdist - cam.dist) * (cam.snap ? 1 : Math.min(1, dt * 3));
  const tg = [ctr[0], Math.max(.1, ctr[1]) + cam.dist * (open ? -.17 : ((top + bot) / 2 / ch - .5) * 2 * th2), ctr[2]]; cam.target = V.lerp(cam.target, tg, cam.snap ? 1 : Math.min(1, dt * 4));
  if (A.focus === 4) {          // face zoom: look from where the face is turned, then leave the angle to the finger
    cam.target = V.add(S.head, Q.rot(S.sq[5], [0, -.01, .02])); cam.dist = .66 * cam.zoom;
    if (A.faceAt !== A.idx) {
      const f = Q.rot(S.sq[5], [0, 0, 1]), u = Q.rot(S.sq[5], [0, 1, 0]), k = f[1] > 0 ? -1 : 1;   // lying: come from the chin side (face up) or the crown side (face down)
      const d = Math.hypot(f[0], f[2]) > .45 ? f : [u[0] * k, 0, u[2] * k];
      cam.yaw = Math.atan2(d[0], d[2]) / Math.PI * 180 + 18; cam.pit = clamp(Math.asin(clamp(f[1], -1, 1)) / Math.PI * 180 + 4, -38, 62);
      if (A.t >= trans(A.idx) - .05 || !A.playing) A.faceAt = A.idx;          // keep following until the body has arrived
    }
  } else if (A.focus === 3) { cam.target = S.sj[2]; cam.dist = 1.35 * cam.zoom; } else if (A.focus) { const q = A.focus === 1 ? S.H.R : S.F.R; cam.target = V.add(A.focus === 1 ? q.wrist : q.ankle, Q.rot(A.focus === 1 ? q.qHand : q.qFoot, [0, 0, .06])); cam.dist = .62 * cam.zoom; }
  const ya = cam.yaw * Math.PI / 180, pa = cam.pit * Math.PI / 180;
  const eye = [cam.target[0] + cam.dist * Math.sin(ya) * Math.cos(pa), cam.target[1] + cam.dist * Math.sin(pa), cam.target[2] + cam.dist * Math.cos(ya) * Math.cos(pa)];
  if (A.focus === 4) eye[1] = Math.max(eye[1], .07);
  { const nm = V.norm, fw = nm(V.sub(cam.target, eye)), rt = nm(V.cross(fw, [0, 1, 0])), up = V.cross(rt, fw), dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], th = Math.tan(cam.fov / 2), cv = renderer.canvas;
    tags.forEach((el, i) => { const p = fig.bandPos && fig.bandNow[i] > .5 ? V.sub(fig.bandPos[i], eye) : null, z = p ? dt3(p, fw) : 0; el.hidden = face || !(z > .1); if (el.hidden) return;
      el.style.left = ((dt3(p, rt) / (z * th * cv.clientWidth / cv.clientHeight) + 1) / 2 * cv.clientWidth + 34) + 'px'; el.style.top = ((1 - dt3(p, up) / (z * th)) / 2 * cv.clientHeight - 8) + 'px'; }); }
  if (A.close) {
    const asp = renderer.canvas.clientWidth / Math.max(1, renderer.canvas.clientHeight), d = (.47 / asp) * .5 / Math.tan(cam.fov / 2) * cam.zoom;
    const tg = [.025, 1 - d * (A.sheetOpen ? .17 : 0), 0];
    tags.forEach((el) => el.hidden = true);
    renderer.render({ eye: [tg[0], tg[1], d], target: tg, fov: cam.fov }, closeItems(fig, A.close, cam.yaw, cam.pit), (o.sprites.clear(), o.sprites), { shadows: false, lightDir: [-.45, -.5, -.75], mus: o.mus });
  } else renderer.render({ eye, target: cam.target, fov: cam.fov }, o.items, (face && o.sprites.clear(), o.sprites), { shadows: true, lightDir: [-.45, -.85, -.55], shadowAlpha: .55, mus: o.mus });
  // breath ring
  const rp = $('#rp'); rp.style.strokeDashoffset = 276.46 * (1 - br.b); $('#rPhase').textContent = PHASE[br.ph]; $('#rCount').textContent = fa(Math.ceil(br.left));
  const bc = br.hold ? '#b9a6ff' : br.ph === 'out' ? '#7aa8ff' : '#4fe3c1'; rp.style.stroke = bc; $('#isDot').style.background = bc;
  if (A.playing && br.ph !== lastPhase) { lastPhase = br.ph; chime(br.ph === 'out' ? 330 : br.hold ? 495 : 440, 1.6, .03); }
  const rem = Math.max(0, stepDur(A.idx) - A.t); $('#timeLeft').textContent = fa(Math.ceil(rem)) + tr(' ثانیه', ' sec');
  const total = STEPS.reduce((a, _, i) => a + stepDur(i), 0), done = STEPS.slice(0, A.idx).reduce((a, _, i) => a + stepDur(i), 0) + A.t; $('#barFill').style.width = (100 * done / total) + '%';
  $('#isTime').textContent = Math.floor(done / 60) + ':' + String(Math.floor(done % 60)).padStart(2, '0');
  if (Math.floor(now / 500) !== frame.k) { frame.k = Math.floor(now / 500); if (A.sheetOpen && (A.tab === 'limbs' || A.tab === 'back' || A.tab === 'mus')) panel(false); }
  requestAnimationFrame(frame);
}
// language switch: keep the current place across the reload
document.querySelectorAll('[data-lang]').forEach((b) => {
  b.classList.toggle('on', b.dataset.lang === LANG); b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
  b.onclick = () => {
    if (b.dataset.lang === LANG || !setLang(b.dataset.lang)) return;
    try { sessionStorage.setItem('resume', JSON.stringify({ idx: A.idx, tab: A.tab, open: A.sheetOpen, len: $('#optLen').value, sound: A.sound, auto: A.auto })); } catch (e) { }
    location.reload();
  };
});
// first draw: panel needs a solve
lastSolve = solve(STEPS[0].pose); ui(); A.t = 1.5;
try {
  const r = JSON.parse(sessionStorage.getItem('resume')); sessionStorage.removeItem('resume');
  if (r) {
    if (r.len !== 'full') { $('#optLen').value = r.len; $('#optLen').onchange({ target: $('#optLen') }); }
    A.sound = $('#optSound').checked = r.sound; A.auto = $('#optAuto').checked = r.auto;
    A.idx = clamp(r.idx, 0, STEPS.length - 1); A.t = A.idx ? TRANS : 1.5;
    $(`#tabs [data-t="${r.tab}"]`).click(); if (r.open) $('#grab').click(); ui();
  }
} catch (e) { }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
requestAnimationFrame(frame);
window.__app = { go, setPlay, A, STEPS, cam };
