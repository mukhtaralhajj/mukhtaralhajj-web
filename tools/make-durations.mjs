// يحسب مدة كل سورة بدقة ويكتب الملف data/durations.json
// الاستخدام (على ويندوز):
//   node make-durations.mjs "D:\المجلد\فيه\ملفات\الصوت"
// أسماء الملفات يجب أن تبدأ برقم السورة، مثل: 001 - الفاتحة.mp3
import fs from 'node:fs';
import path from 'node:path';
import { parseFile } from 'music-metadata';

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) { console.log('اكتب مسار المجلد الذي فيه ملفات MP3 بين علامتي تنصيص.'); process.exit(1); }

const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.mp3'));
const dur = new Array(114).fill(0);
for (const f of files) {
  const m = f.match(/^(\d{1,3})/);
  if (!m) continue;
  const n = Number(m[1]);
  if (n < 1 || n > 114) continue;
  const meta = await parseFile(path.join(dir, f), { duration: true });
  dur[n - 1] = Math.round(meta.format.duration);
  console.log(String(n).padStart(3, '0'), dur[n - 1], 'ثانية');
}
const missing = dur.map((d, i) => (d ? 0 : i + 1)).filter(Boolean);
if (missing.length) { console.log('\nتنبيه: ملفات ناقصة للسور:', missing.join(', ')); process.exit(1); }
const out = { exact: true, note: 'مدد دقيقة محسوبة من الملفات', durations: dur };
fs.writeFileSync('durations.json', JSON.stringify(out));
const total = dur.reduce((a, b) => a + b, 0);
console.log(`\nتم. مجموع المصحف: ${(total / 3600).toFixed(2)} ساعة. انسخ ملف durations.json إلى مجلد data في الموقع.`);
