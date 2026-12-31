// Schematic anatomy of the pelvic floor in mula bandha (bones and muscle only). The lift is exaggerated to be readable.
import { tr } from './lang.js';
const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:99;background:#0d1016;color:#eee;overflow:auto;display:none;padding:calc(env(safe-area-inset-top) + 12px) 16px 32px;line-height:1.8';
box.dir = tr('rtl', 'ltr');
const T = (x, y, s, c = '#cfd6e4') => `<text x="${x}" y="${y}" fill="${c}" font-size="12" text-anchor="middle">${s}</text>`;
box.innerHTML = `<button class="chip" data-x>${tr('بستن', 'Close')}</button>
<h3>${tr('مولا باندا: کف لگن (طرح آموزشی، حرکت اغراق‌شده)', 'Mula bandha: pelvic floor (schematic, exaggerated)')}</h3>
<input type="range" min="0" max="100" style="width:100%" aria-label="${tr('میزان انقباض', 'Contraction')}">
<h4>${tr('از پهلو', 'Side view')}</h4><svg viewBox="0 0 320 210" style="width:100%" direction="${tr('rtl', 'ltr')}" data-side></svg>
<h4>${tr('از بالا، نگاه به داخل لگن', 'From above, into the pelvis')}</h4><svg viewBox="0 0 320 220" style="width:100%" direction="${tr('rtl', 'ltr')}" data-top></svg>
<p>${tr('جای آن: عضلات بین استخوان شرمگاهی در جلو، دنبالچه در پشت و دو استخوان نشیمنگاه در کناره‌ها.', 'Where: the muscles between the pubic bone, the tailbone and the two sit bones.')}</p>
<p>${tr('پیدا کردنش: ملایم طوری منقبض کنید که انگار هم‌زمان جلوی خروج گاز و ادرار را می‌گیرید و آن را به بالا بکشید. باسن، ران و شکمِ بالا شل بمانند و نفس حبس نشود. ۵ ثانیه نگه دارید و ۵ ثانیه کامل رها کنید. موقع ادرار تمرین نکنید. اگر درد دارید یا حس نمی‌کنید، فیزیوتراپیست کف لگن کمک می‌کند.', 'Find it: gently squeeze and lift as if holding in gas and urine. Keep buttocks, thighs and upper belly soft and keep breathing. Hold 5 s, release fully 5 s. Do not practise while urinating. For pain or no sensation, see a pelvic floor physiotherapist.')}</p>`;
document.body.append(box);
const q = (s) => box.querySelector(s), range = q('input');
let auto = true, raf = 0;
function draw(k) {
  const y = 178 - 62 * k;
  q('[data-side]').innerHTML = `<ellipse cx="55" cy="112" rx="20" ry="34" fill="#d9cfb8"/>${T(55, 62, tr('استخوان شرمگاهی', 'Pubic bone'))}
  <path d="M258 30Q300 80 262 138L250 128Q276 80 242 36Z" fill="#d9cfb8"/>${T(270, 162, tr('دنبالچه', 'Tailbone'))}
  <g fill="#3a4658" transform="translate(0 ${-30 * k})"><ellipse cx="102" cy="105" rx="26" ry="22"/><ellipse cx="158" cy="98" rx="22" ry="30"/><ellipse cx="212" cy="105" rx="17" ry="36"/></g>
  ${T(102, 109 - 30 * k, tr('مثانه', 'Bladder'))}${T(158, 102 - 30 * k, tr('رحم', 'Uterus'))}${T(212, 109 - 30 * k, tr('راست‌روده', 'Rectum'))}
  <path d="M70 130Q160 ${y + 40} 254 132" fill="none" stroke="#ff5a4e" stroke-width="${9 + 6 * k}" stroke-linecap="round"/>
  <path d="M160 205V${188 - 20 * k}m-7 8l7-9 7 9" fill="none" stroke="#5f9" stroke-width="3" opacity="${k}"/>${T(105, 196, tr('عضله‌ی بالابرنده', 'Levator ani'), '#ff8a80')}`;
  const rx = 30 - 17 * k, ry = 52 - 22 * k; let s = `<ellipse cx="160" cy="110" rx="130" ry="92" fill="none" stroke="#d9cfb8" stroke-width="12"/>`;
  for (let i = 0; i < 36; i++) { const a = i / 36 * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a); s += `<path d="M${160 + 122 * c} ${110 + 85 * n}L${160 + rx * c} ${122 + ry * n}" stroke="#ff5a4e" stroke-width="${4 + 3 * k}" opacity=".8"/>`; }
  s += `<ellipse cx="160" cy="122" rx="${rx}" ry="${ry}" fill="#1b2130" stroke="#ffb0a8" stroke-width="${2 + 3 * k}"/>${T(160, 14, tr('جلو', 'Front'))}${T(160, 216, tr('پشت', 'Back'))}`;
  q('[data-top]').innerHTML = s;
}
function loop(t) { const k = auto ? Math.min(1, Math.max(0, .5 - .85 * Math.cos(t / 1600))) : range.value / 100; if (auto) range.value = k * 100; draw(k); raf = requestAnimationFrame(loop); }
range.addEventListener('input', () => { auto = false; });
document.getElementById('pelvic').addEventListener('click', () => { auto = true; box.style.display = 'block'; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); });
q('[data-x]').addEventListener('click', () => { box.style.display = 'none'; cancelAnimationFrame(raf); });
