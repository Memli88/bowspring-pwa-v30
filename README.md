# Bowspring Power Flow (PWA)

اپ PWA برای iPhone 15 Pro — بدون هیچ وابستگی خارجی (WebGL خالص، کاملاً آفلاین).

## انتشار روی GitHub Pages
1. یک مخزن جدید بسازید و **همه‌ی فایل‌های این پوشه** (نه خود پوشه) را در ریشه‌ی آن آپلود کنید.
2. Settings → Pages → Source: `Deploy from a branch` → Branch: `main` / `(root)`.
3. آدرس `https://<user>.github.io/<repo>/` را در Safari باز کنید → Share → Add to Home Screen.

## فلو (۶۴ مرحله)
۶۴ مرحله، حدود ۳۰ دقیقه در حالت کامل (پیش‌فرض)؛ حالت فشرده‌ی ۱۵ دقیقه از منوی فهرست حرکات. ترتیب در `SEQ` داخل `js/content.js` است؛ `add(id, side, via)` می‌تواند حرکت را از یک شکل میانی (`via`) عبور دهد.

## ویرایش حرکات
- `js/poses.js`: هندسه‌ی هر حرکت (موقعیت دست/پا، جهت مچ‌ها، زاویه‌ی ستون فقرات). فقط سمت راست نوشته می‌شود؛ سمت چپ خودکار آینه می‌شود.
- `js/content-en.js` و `js/lang.js`: متن انگلیسی و انتخاب زبان (از منوی فهرست حرکات). هر متنی را که در `content.js` عوض می‌کنید اینجا هم عوض کنید.
- `js/content.js`: متن فارسی، نوع کمر (`hero` | `taco` | `halo` | `normal`)، فعال‌سازی عضلات، باندا‌ها، مدت و ریتم تنفس، ترتیب سیکوئنس (`SEQ`).
- زاویه‌ی مچ دست/پا، آرنج، زانو و قوس کمر در اپ از هندسه‌ی واقعی فیگور محاسبه می‌شود، پس همیشه با تصویر یکی است.

## فیگور (v27)
مدل بدن، صورت و مو: "Beth" by patromes (https://sketchfab.com/3d-models/beth-e420c8717e704c1a88e6351e1722a77e), CC BY 4.0, adapted. لایسنس، ذکر نام سازنده را الزامی می‌کند. لباس: "Bikini" by danigamer495channel (https://sketchfab.com/3d-models/bikini-10bdff4280da4062959842f9936f942f), CC BY 4.0, adapted. ست ورزشی: "Female Lingerie Sports Outfit" by pranav753g (https://sketchfab.com/3d-models/female-lingerie-sports-outfit-819a08b87b8642c0905ed62ebba81e1b), CC BY 4.0, adapted. اسکلت همان اسکلت قبلی برنامه است.
ساخت دوباره: `python3 tools/bake_beth.py <پوشه‌ی beth> <figure.bin نسخه‌ی v26> .`
