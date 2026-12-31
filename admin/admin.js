/* لوحة تحكم الموقع — تعدّل ملف data/site.json وتنشره إلى GitHub مباشرة */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

let cfg = {};
const ctx = { a: [], f: [] };          // a = الأذكار (data/adhkar.json) ، f = أسماء ملفات الصوت (data/files.json)
let ORIG = { site: '', a: '', f: '' };
let gh = store.get('gh', { owner: '', repo: '', branch: 'main' });
if (gh.token) { gh.plain = gh.token; delete gh.token; store.set('gh', gh); }
const UI = { cat: 0 };

/* ---------- أدوات المسارات ---------- */
const baseOf = (p) => (/^(a|f)(\.|$)/.test(p) ? ctx : cfg);
const getP = (_o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), baseOf(p));
function setP(_o, p, v) {
  const ks = p.split('.'); const last = ks.pop();
  const t = ks.reduce((a, k) => (a[k] ??= {}), baseOf(p)); t[last] = v;
}

/* ---------- إشعارات ---------- */
function notify(msg, type = 'ok', ms = 4500) {
  const n = document.createElement('div'); n.className = `notice ${type}`; n.textContent = msg;
  $('#notices').appendChild(n); setTimeout(() => n.remove(), ms);
}

/* ---------- حالة التعديل والمعاينة ---------- */
const snap = () => ({ site: JSON.stringify(cfg), a: JSON.stringify(ctx.a), f: JSON.stringify(ctx.f) });
const isDirty = () => { const x = snap(); return x.site !== ORIG.site || x.a !== ORIG.a || x.f !== ORIG.f; };
function refreshDirty() { $('#dirtyBadge').hidden = !isDirty(); }
let pvTimer;
const sendFrames = (m) => { [$('#pvFrame'), $('#vFrame')].forEach((f) => { if (f && f.contentWindow && f.offsetParent !== null) f.contentWindow.postMessage(m, location.origin); }); };
const pushNow = () => sendFrames({ type: 'cfg', cfg });
function pushPreview() { clearTimeout(pvTimer); pvTimer = setTimeout(pushNow, 250); }
// src === 'frame': التعديل جاء من الصفحة نفسها، فلا نعيد رسمها كي لا يضيع المؤشر
function changed(src) { refreshDirty(); if (src !== 'frame') pushPreview(); $('#abName').textContent = cfg.general?.siteName || 'الموقع'; }

/* ---------- حماية الرمز: تشفير بكلمة مرور (AES-GCM + PBKDF2) ---------- */
const u8 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const fromB = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function deriveKey(pass, salt) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptToken(token, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), new TextEncoder().encode(token));
  return { salt: u8(salt), iv: u8(iv), ct: u8(ct) };
}
async function decryptToken(enc, pass) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB(enc.iv) }, await deriveKey(pass, fromB(enc.salt)), fromB(enc.ct));
  return new TextDecoder().decode(pt);
}
let token = '';                         // الرمز يبقى في الذاكرة فقط
async function ensureToken() {
  if (token) return token;
  if (gh.plain) { token = gh.plain; return token; }
  if (gh.enc) {
    const pass = prompt('أدخل كلمة مرور لوحة التحكم لفتح رمز GitHub:');
    if (!pass) throw new Error('لم تُدخل كلمة المرور');
    try { token = await decryptToken(gh.enc, pass); } catch { throw new Error('كلمة المرور غير صحيحة'); }
  }
  return token;
}
// قفل تلقائي بعد 15 دقيقة خمول (للرمز المشفّر)
let idle; const lockSoon = () => { clearTimeout(idle); idle = setTimeout(() => { if (gh.enc) token = ''; }, 15 * 60 * 1000); };
['click', 'keydown', 'mousemove'].forEach((e) => addEventListener(e, lockSoon, { passive: true })); lockSoon();

/* ---------- GitHub API ---------- */
const api = async (path, opt = {}) => fetch(`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}${path ? '/' + path : ''}`, {
  ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${await ensureToken()}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) },
});
const connected = () => !!(gh.owner && gh.repo && (gh.plain || gh.enc || token));
const b64 = (str) => btoa(unescape(encodeURIComponent(str)));
async function putFile(path, contentB64, message) {
  let sha;
  const g = await api(`contents/${path}?ref=${encodeURIComponent(gh.branch)}`);
  if (g.ok) sha = (await g.json()).sha;
  const r = await api(`contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: contentB64, branch: gh.branch, ...(sha ? { sha } : {}) }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || r.status);
  return r.json();
}
async function publish() {
  if (!connected()) { notify('اربط لوحة التحكم بـ GitHub أولًا من قسم «الاتصال بـ GitHub».', 'warn', 6000); location.hash = '#connect'; return; }
  const btn = $('#publishBtn'); btn.disabled = true; btn.textContent = 'جارٍ النشر...';
  try {
    const x = snap();
    if (x.site !== ORIG.site) await putFile('data/site.json', b64(JSON.stringify(cfg, null, 1)), 'تحديث محتوى الموقع من لوحة التحكم');
    if (x.a !== ORIG.a) await putFile('data/adhkar.json', b64(JSON.stringify(ctx.a)), 'تحديث الأذكار من لوحة التحكم');
    if (x.f !== ORIG.f) await putFile('data/files.json', b64(JSON.stringify(ctx.f)), 'تحديث ملفات الصوت من لوحة التحكم');
    ORIG = x; refreshDirty();
    notify('تم النشر ✓ ستظهر التغييرات على الموقع خلال دقيقة تقريبًا.', 'ok', 7000);
  } catch (e) { notify('تعذّر النشر: ' + e.message, 'err', 9000); }
  btn.disabled = false; btn.textContent = 'نشر التغييرات';
}
$('#publishBtn').onclick = publish;

/* ---------- بناء الحقول ---------- */
function field(label, path, o = {}) {
  const v = getP(cfg, path) ?? '';
  const t = o.type || 'text';
  const num = o.num ? 'data-num="1" inputmode="decimal"' : '';
  let input;
  if (t === 'textarea') input = `<textarea data-path="${path}" ${o.rtl === false ? 'dir="ltr"' : ''}>${esc(v)}</textarea>`;
  else if (t === 'image') input = `<div class="row"><img class="imgprev" src="${esc(prefix(v))}" alt=""><div style="flex:1"><input type="text" dir="ltr" data-path="${path}" value="${esc(v)}"><div style="margin-top:6px"><button type="button" class="btn sm" data-act="pick" data-path="${path}">اختيار من الوسائط</button></div></div></div>`;
  else if (t === 'color') input = `<input type="color" data-path="${path}" value="${esc(v || '#000000')}">`;
  else input = `<input type="${t === 'url' ? 'url' : 'text'}" ${num} ${t === 'url' || o.ltr || o.num ? 'dir="ltr"' : ''} data-path="${path}" value="${esc(v)}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}>`;
  return `<div class="field"><label>${label}</label>${input}${o.hint ? `<div class="hint">${o.hint}</div>` : ''}</div>`;
}
function sel(label, path, opts, hint) {
  const v = getP(cfg, path) ?? opts[0][0];
  return `<div class="field"><label>${label}</label><select data-path="${path}">${opts.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
}
const prefix = (p) => (/^(https?:|data:|blob:)/.test(p) ? p : '../' + p);
const box = (title, inner) => `<div class="postbox"><h2>${title}</h2><div class="inside">${inner}</div></div>`;

function repeater(path, o) {
  const list = getP(cfg, path) || [];
  return list.map((it, i) => `<div class="item"><div class="ih"><span class="t">${esc(o.title(it, i))}</span>
    <button class="btn sm" data-act="up" data-path="${path}" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
    <button class="btn sm" data-act="down" data-path="${path}" data-i="${i}" ${i === list.length - 1 ? 'disabled' : ''}>↓</button>
    <button class="btn sm danger" data-act="del" data-path="${path}" data-i="${i}">حذف</button></div>
    <div class="ib">${o.fields(`${path}.${i}`, it, i)}</div></div>`).join('') +
    `<button class="btn primary" data-act="add" data-path="${path}" data-kind="${o.kind}">＋ ${o.addLabel}</button>`;
}
const NEW = {
  i18n: () => ({ ar: '', en: '', id: '' }),
  feature: () => ({ route: 'quran', icon: '⭐', title: 'قسم جديد', text: 'وصف القسم' }),
  dua: () => ({ title: 'دعاء', text: '' }),
  video: () => ({ url: '', title: '', category: 'تلاوات' }),
  adhkarcat: () => ({ id: 'cat' + Date.now().toString(36), title: 'قسم جديد', items: [] }),
  dhikr: () => ({ title: '', text: '', count: 1, source: '' }),
  social: () => ({ t: 'منصة جديدة', u: 'https://', c: '#2271b1', i: '🔗' }),
  photo: () => ({ img: '', caption: '' }),
  faq: () => ({ q: '', a: '' }),
  slink: () => ({ t: 'تبرّع الآن', u: 'https://' }),
  sacc: () => ({ t: 'فودافون كاش', v: '' }),
  news: () => ({ title: '', date: new Date().toISOString().slice(0, 10), text: '', img: '' }),
  event: () => ({ title: '', date: new Date().toISOString().slice(0, 10), time: '', place: '', note: '' }),
  selected: () => ({ title: '', url: '', cat: 'تلاوات', note: '' }),
  lecture: () => ({ title: '', url: '', kind: 'درس' }),
  reciter: () => ({ id: 'r' + Date.now().toString(36), name: 'قارئ جديد', img: '', base: 'https://', pattern: '{NNN}.mp3' }),
};
const LIST_KIND = { features: 'feature', social: 'social', videos: 'video', reciters: 'reciter' };
const RC_PRESETS = [
  ['مشاري راشد العفاسي', 'https://server8.mp3quran.net/afs'],
  ['عبدالباسط عبدالصمد (مرتّل)', 'https://server7.mp3quran.net/basit'],
  ['ماهر المعيقلي', 'https://server12.mp3quran.net/maher'],
  ['عبدالرحمن السديس', 'https://server11.mp3quran.net/sds'],
  ['سعود الشريم', 'https://server7.mp3quran.net/shur'],
  ['محمود خليل الحصري', 'https://server13.mp3quran.net/husr'],
];

/* ---------- الصفحات ---------- */
const P = {};
const ytId = (u) => ((u || '').match(/[?&]v=([\w-]{11})/) || (u || '').match(/youtu\.be\/([\w-]{11})/) || [])[1];

P.dashboard = () => `<h1>لوحة المعلومات</h1><p class="lead">مرحبًا بك. من هنا تتحكم في كل محتوى الموقع.</p>
  ${connected() ? '' : `<div class="notice warn"><b>لم يتم الربط بـ GitHub بعد.</b> يمكنك التعديل والمعاينة، لكن النشر يحتاج الربط. <a href="#connect">اربط الآن ←</a></div>`}
  <div class="metrics">
    <div class="metric"><b>${(cfg.videos || []).length}</b>مقطع مرئي</div>
    <div class="metric"><b>${(cfg.social || []).length}</b>منصة تواصل</div>
    <div class="metric"><b>${(cfg.features || []).length}</b>بطاقة في الرئيسية</div>
    <div class="metric"><b>${(cfg.duas || []).length}</b>دعاء يومي</div>
    <div class="metric"><b>${ctx.a.reduce((n, c) => n + (c.items || []).length, 0)}</b>ذكر ودعاء</div>
  </div>
  <div class="grid2">
    ${box('إجراءات سريعة', `<p><a class="btn" href="#home">✏ تعديل الصفحة الرئيسية</a></p><p style="margin-top:8px"><a class="btn" href="#videos">🎬 إضافة مقطع مرئي</a></p><p style="margin-top:8px"><a class="btn" href="#appearance">🎨 تغيير الألوان</a></p><p style="margin-top:8px"><a class="btn" href="#download">📱 روابط المتاجر</a></p>`)}
    ${box('حالة الموقع', `<p>اسم الموقع: <b>${esc(cfg.general?.siteName)}</b></p><p>الإصدار: <b>${esc(cfg.general?.version)}</b></p><p>الاتصال: <b>${connected() ? `✓ ${esc(gh.owner)}/${esc(gh.repo)}` : '✗ غير متصل'}</b></p><p>التغييرات: <b>${isDirty() ? 'غير منشورة' : 'منشورة ✓'}</b></p>`)}
  </div>
  ${box('كيف تعمل اللوحة؟', `<ol class="steps"><li>افتح «المحرر المرئي» وانقر على أي نص أو صورة في الصفحة لتعديلها مباشرة، أو استخدم القوائم الجانبية للروابط والقرّاء.</li><li>شاهد النتيجة فورًا من زر «معاينة حيّة» أعلى الصفحة.</li><li>اضغط <b>نشر التغييرات</b> لتظهر على الموقع للزوار.</li></ol>`)}`;

P.home = () => `<h1>الصفحة الرئيسية</h1><p class="lead">نصوص الواجهة الرئيسية وصورة القارئ والبطاقات والأدعية.</p>
  ${box('قسم الواجهة (الهيرو)', `<div class="grid2"><div>
    ${field('الشارة الصغيرة', 'hero.badge')}${field('العنوان — السطر الأول', 'hero.title1')}${field('العنوان — السطر الثاني', 'hero.title2')}${field('العنوان — الاسم (بالذهبي)', 'hero.title3')}</div><div>
    ${field('الوصف', 'hero.lead', { type: 'textarea' })}${field('نص الزر الأول', 'hero.btn1')}${field('نص الزر الثاني', 'hero.btn2')}</div></div>
    ${field('صورة القارئ', 'hero.image', { type: 'image' })}`)}
  ${box('عناوين قسم البطاقات', `${field('العنوان', 'featuresTitle')}${field('العنوان الفرعي', 'featuresSub')}`)}
  ${box('البطاقات', repeater('features', { kind: 'feature', addLabel: 'إضافة بطاقة', title: (f) => `${f.icon} ${f.title}`,
    fields: (p) => `<div class="grid2">${field('الأيقونة (إيموجي)', p + '.icon')}${field('العنوان', p + '.title')}</div>${field('الوصف', p + '.text', { type: 'textarea' })}
      <div class="field"><label>الصفحة المرتبطة</label><select data-path="${p}.route">${Object.entries({ quran: 'المصحف', audio: 'مصحف Mp3', radio: 'إذاعة القرآن الكريم', videos: 'المرئيات', prayer: 'الصلاة', adhkar: 'الأذكار', library: 'المكتبة الإسلامية', asma: 'أسماء الله الحسنى', arbaeen: 'الأربعون النووية', prophets: 'قصص الأنبياء', seerah: 'السيرة النبوية', fiqh: 'الأحكام', calendar: 'التقويم الهجري', zakat: 'حاسبة الزكاة', khatma: 'ختمة القرآن', corner: 'ركن القارئ', gallery: 'صور القارئ', download: 'التحميل', about: 'عن القارئ' }).map(([r, t]) => `<option value="${r}" ${getP(cfg, p + '.route') === r ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` }))}
  ${box('أدعية اليوم (يظهر دعاء مختلف كل يوم)', repeater('duas', { kind: 'dua', addLabel: 'إضافة دعاء', title: (d) => d.text.slice(0, 50) || 'دعاء جديد',
    fields: (p) => `${field('العنوان', p + '.title')}${field('نص الدعاء', p + '.text', { type: 'textarea' })}` }))}
  ${box('قسم التحميل في الرئيسية', `${field('العنوان', 'download.title')}${field('النص', 'download.text', { type: 'textarea' })}`)}`;

P.videos = () => `<h1>المرئيات</h1><p class="lead">أضف روابط يوتيوب. إن تركتَ العنوان فارغًا يجلبه الموقع تلقائيًا من يوتيوب.</p>
  ${repeater('videos', { kind: 'video', addLabel: 'إضافة مقطع', title: (v, i) => `${i + 1}. ${v.title || v.url || 'مقطع جديد'}`,
    fields: (p, v) => { const id = ytId(v.url); return `<div class="row" style="align-items:flex-start">${id ? `<img class="thumb" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="">` : '<div class="thumb"></div>'}<div style="flex:1">${field('رابط يوتيوب', p + '.url', { type: 'url', ph: 'https://www.youtube.com/watch?v=...' })}${field('العنوان (اختياري)', p + '.title')}${field('التصنيف', p + '.category')}</div></div>`; } })}`;

P.gallery = () => `<h1>صور القارئ</h1><p class="lead">أضف الصور (من جهازك أو من الصور المرفوعة). تظهر بإطارات متساوية المقاس.</p>
  ${box('العناوين', `<div class="grid2">${field('عنوان الصفحة', 'gallery.title')}${field('الوصف', 'gallery.sub')}</div>`)}
  ${repeater('gallery.photos', { kind: 'photo', addLabel: 'إضافة صورة', title: (p, i) => `${i + 1}. ${p.caption || 'صورة'}`,
    fields: (p) => `${field('الصورة', p + '.img', { type: 'image' })}${field('التعليق (اختياري)', p + '.caption')}` })}`;

P.news = () => `<h1>أخبار القارئ</h1><p class="lead">أضف خبرًا أو إعلانًا يظهر في «ركن القارئ ← أخبار القارئ».</p>
  ${repeater('news', { kind: 'news', addLabel: 'إضافة خبر', title: (n, i) => `${i + 1}. ${n.title || 'خبر جديد'} ${n.date ? '— ' + n.date : ''}`,
    fields: (p) => `<div class="grid2">${field('العنوان', p + '.title')}${field('التاريخ', p + '.date', { ltr: true, ph: '2026-12-22', hint: 'بالشكل: سنة-شهر-يوم' })}</div>${field('نص الخبر', p + '.text', { type: 'textarea' })}${field('صورة (اختياري)', p + '.img', { type: 'image' })}` })}`;
P.events = () => `<h1>المناسبات والأمسيات</h1><p class="lead">مواعيد الأمسيات والمحاضرات القادمة. تنتقل تلقائيًا إلى «مناسبات سابقة» بعد انتهاء تاريخها.</p>
  ${repeater('events', { kind: 'event', addLabel: 'إضافة مناسبة', title: (e, i) => `${i + 1}. ${e.title || 'مناسبة جديدة'} ${e.date ? '— ' + e.date : ''}`,
    fields: (p) => `${field('العنوان', p + '.title')}<div class="grid2">${field('التاريخ', p + '.date', { ltr: true, ph: '2026-12-30', hint: 'بالشكل: سنة-شهر-يوم' })}${field('الوقت', p + '.time', { ph: 'بعد صلاة العشاء' })}</div>${field('المكان', p + '.place')}${field('ملاحظة (اختياري)', p + '.note')}` })}`;
P.selected = () => `<h1>تلاوات مختارة</h1><p class="lead">أضف روابط يوتيوب (أو رابط ملف صوتي mp3 مباشر). تظهر في «ركن القارئ ← تلاوات مختارة».</p>
  ${repeater('selected', { kind: 'selected', addLabel: 'إضافة تلاوة', title: (v, i) => `${i + 1}. ${v.title || v.url || 'تلاوة جديدة'}`,
    fields: (p, v) => { const id = ytId(v.url); return `<div class="row" style="align-items:flex-start">${id ? `<img class="thumb" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="">` : '<div class="thumb"></div>'}<div style="flex:1">${field('الرابط (يوتيوب أو mp3)', p + '.url', { type: 'url' })}${field('العنوان (اختياري)', p + '.title')}${field('التصنيف', p + '.cat')}</div></div>`; } })}`;
P.lectures = () => `<h1>الدروس والخطب</h1><p class="lead">روابط يوتيوب للدروس والخطب والمحاضرات. يمكنك تحديد النوع لتظهر في فلاتر الصفحة.</p>
  ${repeater('lectures', { kind: 'lecture', addLabel: 'إضافة درس أو خطبة', title: (v, i) => `${i + 1}. ${v.title || v.url || 'جديد'}`,
    fields: (p) => `${field('الرابط', p + '.url', { type: 'url' })}${field('العنوان (اختياري)', p + '.title')}${field('النوع', p + '.kind', { hint: 'مثال: خطبة، درس، محاضرة' })}` })}`;
P.faq = () => `<h1>الأسئلة الشائعة</h1><p class="lead">الأسئلة التي تظهر في «ركن القارئ ← الأسئلة الشائعة».</p>
  ${repeater('faq', { kind: 'faq', addLabel: 'إضافة سؤال', title: (f, i) => `${i + 1}. ${f.q || 'سؤال جديد'}`,
    fields: (p) => `${field('السؤال', p + '.q')}${field('الجواب', p + '.a', { type: 'textarea' })}` })}`;
P.contact = () => `<h1>التواصل والاقتراحات</h1><p class="lead">تُستخدم في صفحتَي «تواصل معنا» و«اقترح علينا». يفتح الموقع رسالة جاهزة في واتساب أو البريد.</p>
  ${box('وسائل التواصل', `${field('نص ترحيبي', 'contact.intro')}<div class="grid2">${field('البريد الإلكتروني', 'contact.email', { ltr: true, ph: 'name@example.com' })}${field('رقم واتساب', 'contact.whatsapp', { ltr: true, ph: '201001234567', hint: 'بالصيغة الدولية بدون + ولا أصفار (مثال مصر: 201001234567)' })}</div>`)}`;

P.support = () => `<h1>الدعم والإعلانات</h1><p class="lead">تتحكم هنا بصفحة «ادعم الموقع» وبالإعلانات. كل ما تحفظه يظهر في الموقع والتطبيق.</p>
  ${box('زر التبرع داخل التطبيق', `<p class="lead">يُخفى التبرع في التطبيق افتراضيًا (يحتاج مراجعة سياسات المتجر). بعد قبول التطبيق في Google Play اختر «يظهر» فتظهر روابط التبرع المكتوبة أدناه للمستخدمين عند فتح التطبيق، بدون إعادة بناء. هذا لا يؤثر على موقعك الإلكتروني.</p>${sel('زر التبرع في التطبيق', 'support.appDonate', [['off', 'مخفي'], ['on', 'يظهر']])}`)}
  ${box('نص صفحة الدعم', `${field('العنوان', 'support.title')}${field('النص', 'support.text', { type: 'textarea' })}`)}
  <h2 style="margin:18px 0 6px">روابط التبرع</h2><p class="lead">روابط PayPal أو أي منصة تبرع (يجب أن تبدأ بـ https).</p>
  ${repeater('support.links', { kind: 'slink', addLabel: 'إضافة رابط تبرع', title: (l, i) => `${i + 1}. ${l.t || 'رابط'}`, fields: (p) => `${field('نص الزر', p + '.t')}${field('الرابط', p + '.u', { type: 'url', ph: 'https://paypal.me/...' })}` })}
  <h2 style="margin:18px 0 6px">أرقام حسابات / محافظ</h2><p class="lead">مثل فودافون كاش أو حساب بنكي، مع زر نسخ للزائر.</p>
  ${repeater('support.accounts', { kind: 'sacc', addLabel: 'إضافة حساب', title: (l, i) => `${i + 1}. ${l.t || 'حساب'}`, fields: (p) => `${field('الاسم', p + '.t')}${field('الرقم', p + '.v', { ltr: true })}` })}
  ${box('إعلانات Google AdSense', `<p class="lead">بعد قبول موقعك في adsense.google.com انسخ «معرّف الناشر» (يبدأ بـ ca-pub-) هنا. اترك الحقل فارغًا لإيقاف الإعلانات.</p><div class="grid2">${field('معرّف الناشر', 'ads.client', { ltr: true, ph: 'ca-pub-1234567890123456' })}${field('رقم وحدة الإعلان (اختياري)', 'ads.slot', { ltr: true, ph: '1234567890' })}</div>`)}
  ${box('إعلانات التطبيق (AdMob)', `<p class="lead">تحكّم في إعلانات تطبيق الجوال من هنا، وتصل التغييرات للتطبيق تلقائيًا عند فتحه بدون إعادة بناء. من اشترى «إزالة الإعلانات» لا تظهر له أبدًا. التغييرات في المعرّفات الحقيقية تتطلب أن تكون قد أضفت App ID في app.json قبل البناء.</p>
    <div class="grid2">${sel('الإعلانات في التطبيق', 'appAds.enabled', [['on', 'مفعّلة'], ['off', 'متوقفة تمامًا']], 'اختر «متوقفة» لإخفائها عن كل المستخدمين فورًا.')}${sel('وضع الاختبار', 'appAds.test', [['on', 'إعلانات اختبار (بدون أرباح)'], ['off', 'إعلانات حقيقية']], 'ابقِه على الاختبار حتى تضع معرّفاتك الحقيقية.')}</div>
    <div class="grid2">${sel('بانر الصفحة الرئيسية', 'appAds.home', [['on', 'يظهر'], ['off', 'مخفي']])}${sel('بانر صفحة «المزيد»', 'appAds.more', [['on', 'يظهر'], ['off', 'مخفي']])}</div>
    <div class="grid2">${field('معرّف وحدة البانر - أندرويد', 'appAds.androidBanner', { ltr: true, ph: 'ca-app-pub-1234567890123456/1234567890' })}${field('معرّف وحدة البانر - آيفون', 'appAds.iosBanner', { ltr: true, ph: 'ca-app-pub-1234567890123456/1234567890' })}</div>
    <div class="hint">لا تضغط على إعلاناتك الحقيقية بنفسك أبدًا فقد يوقف AdMob حسابك.</div>`)}
  ${box('إعلان برعاية (يدوي)', `<p class="lead">إن اتفقت مع جهة تريد الإعلان لديك مباشرة، ضع بياناتها هنا ويظهر في الرئيسية.</p>${field('العنوان', 'promo.title')}${field('النص', 'promo.text')}${field('الصورة', 'promo.img', { type: 'image' })}${sel('طريقة العرض', 'promo.layout', [['banner', 'بانر عريض بعرض الصفحة (الصورة فقط)'], ['card', 'بطاقة (صورة صغيرة مع العنوان والنص)']], 'للبانر العريض يكفي رفع الصورة ورابط الإعلان، ولا يلزم العنوان والنص.')}${field('رابط الإعلان', 'promo.url', { type: 'url' })}`)}`;
P.lang = () => {
  const items = getP(cfg, 'i18n.items') || [];
  return `<h1>اللغات والترجمة</h1><p class="lead">تتحكم هنا باللغات التي تظهر في أيقونة اللغة بالتطبيق والموقع، وبنصوص الواجهة المترجمة. تصل التعديلات للتطبيق تلقائيًا عند فتحه. ترجمة الآيات تحت كل آية مدمجة في التطبيق (Saheeh International للإنجليزية، ووزارة الشؤون الدينية الإندونيسية للإندونيسية) ولا تحتاج تعديلًا.</p>
  ${box('اللغات المفعّلة', `<div class="grid2">${sel('English (الإنجليزية)', 'i18n.enabled.en', [['on', 'مفعّلة'], ['off', 'متوقفة']])}${sel('Bahasa Indonesia (الإندونيسية)', 'i18n.enabled.id', [['on', 'مفعّلة'], ['off', 'متوقفة']])}</div>${sel('ترجمة الآيات تحت كل آية (في التطبيق)', 'i18n.verses', [['on', 'مفعّلة'], ['off', 'متوقفة']], 'العربية متاحة دائمًا ولا يمكن إيقافها.')}${field('لغات ترجمة تريد إخفاءها (رموز مفصولة بفاصلة)', 'i18n.hideTrans', {ltr: true, ph: 'مثال: zh-tw, en-hk', hint: 'اكتب رموز اللغات التي لا تريد ظهورها في قائمة تراجم الآيات (الرموز موجودة في صفحة تراجم القرآن).'})}`)}
  ${box('نصوص الواجهة (' + items.length + ')', `<p class="lead">النص العربي على اليمين، وتكتب الترجمة في الخانتين. اترك الخانة فارغة ليبقى النص العربي. لإضافة نص جديد اضغط «إضافة نص».</p>
  <div style="overflow:auto;max-height:560px"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:right;padding:6px">العربية</th><th style="padding:6px">English</th><th style="padding:6px">Indonesia</th><th></th></tr></thead><tbody>
  ${items.map((r, i) => `<tr style="border-top:1px solid #ddd"><td style="padding:4px"><input type="text" data-path="i18n.items.${i}.ar" value="${esc(r.ar || '')}"></td><td style="padding:4px"><input type="text" dir="ltr" data-path="i18n.items.${i}.en" value="${esc(r.en || '')}"></td><td style="padding:4px"><input type="text" dir="ltr" data-path="i18n.items.${i}.id" value="${esc(r.id || '')}"></td><td><button class="btn sm danger" data-act="del" data-path="i18n.items" data-i="${i}">حذف</button></td></tr>`).join('')}
  </tbody></table></div><button class="btn primary" style="margin-top:10px" data-act="add" data-path="i18n.items" data-kind="i18n">＋ إضافة نص</button>`)}`;
};
P.social = () => `<h1>منصات التواصل</h1><p class="lead">الروابط التي تظهر في الرئيسية وصفحة «عن القارئ».</p>
  ${box('العناوين', `<div class="grid2">${field('عنوان القسم', 'socialTitle')}${field('الوصف', 'socialSub')}</div>`)}
  ${repeater('social', { kind: 'social', addLabel: 'إضافة منصة', title: (s) => `${s.i} ${s.t}`,
    fields: (p) => `<div class="grid2">${field('اسم المنصة', p + '.t')}${field('الرمز', p + '.i', { hint: 'حرف أو إيموجي' })}</div>${field('الرابط', p + '.u', { type: 'url' })}${field('اللون', p + '.c', { type: 'color' })}` })}`;

P.download = () => `<h1>تحميل التطبيق</h1><p class="lead">روابط المتجرين ونصوص صفحة التحميل. اترك الرابط فارغًا ليظهر «قريبًا».</p>
  ${box('روابط المتاجر', `${field('رابط App Store (آيفون)', 'download.appStoreUrl', { type: 'url', ph: 'https://apps.apple.com/...' })}${field('رابط Google Play (أندرويد)', 'download.playStoreUrl', { type: 'url', ph: 'https://play.google.com/store/apps/details?id=...' })}${field('رابط ملف APK مباشر (يظهر زر «حمّل ملف APK»)', 'download.apkUrl', { type: 'url', ph: 'https://files.mukhtaralhajj.com/mukhtar-alhaj.apk' })}`)}
  ${box('نصوص صفحة التحميل', `${field('العنوان', 'download.pageTitle')}${field('النص', 'download.pageText', { type: 'textarea' })}`)}`;

P.about = () => `<h1>عن القارئ</h1><p class="lead">محتوى صفحة «عن القارئ».</p>
  ${box('المحتوى', `${field('العنوان', 'about.title')}${field('النص', 'about.text', { type: 'textarea' })}${field('الصورة', 'about.image', { type: 'image' })}`)}`;

const PRESETS = {
  'الأخضر والذهبي (الافتراضي)': { light: { bg: '#F6F1E4', surface: '#FFFDF7', ink: '#1B2E22', muted: '#5E6F63', green: '#1F5A3D', green2: '#2F7A52', gold: '#B8923A', goldSoft: '#E9D9A8', line: '#E2D6B8', hero1: '#123B29', hero2: '#1F5A3D' }, dark: { bg: '#0C1A13', surface: '#13271D', ink: '#F1EBD8', muted: '#A5B8AA', green: '#3C9468', green2: '#4FB07C', gold: '#D9B45B', goldSoft: '#3B3418', line: '#25402F', hero1: '#08140E', hero2: '#12301F' }, c: ['#1F5A3D', '#B8923A'] },
  'الأزرق الملكي': { light: { bg: '#F2F5FA', surface: '#FFFFFF', ink: '#14213D', muted: '#5B6780', green: '#1D3E7A', green2: '#2C5AA8', gold: '#C79A3B', goldSoft: '#F1E2B8', line: '#D9E0EE', hero1: '#0E2347', hero2: '#1D3E7A' }, dark: { bg: '#0B1224', surface: '#131C36', ink: '#EAF0FF', muted: '#9AA8C7', green: '#4F82D6', green2: '#6A9BEA', gold: '#E0B65A', goldSoft: '#3A3016', line: '#223055', hero1: '#070D1C', hero2: '#122448' }, c: ['#1D3E7A', '#C79A3B'] },
  'البنفسجي الهادئ': { light: { bg: '#F7F3FA', surface: '#FFFFFF', ink: '#2A1B3D', muted: '#6B5C7D', green: '#5B3A87', green2: '#7A52AD', gold: '#C08A2E', goldSoft: '#F0DDB4', line: '#E4D9EF', hero1: '#2E1A4A', hero2: '#5B3A87' }, dark: { bg: '#130C1F', surface: '#1D1330', ink: '#F2EBFA', muted: '#B2A3C7', green: '#9C73D6', green2: '#B38CEA', gold: '#E0B25A', goldSoft: '#3A2D14', line: '#33244F', hero1: '#0D0716', hero2: '#2A1848' }, c: ['#5B3A87', '#C08A2E'] },
  'البني الدافئ': { light: { bg: '#FAF4EA', surface: '#FFFFFF', ink: '#3A2A1A', muted: '#7A6650', green: '#7A4B22', green2: '#9A6431', gold: '#C28A2A', goldSoft: '#F2DFB5', line: '#EADBC3', hero1: '#3F2410', hero2: '#7A4B22' }, dark: { bg: '#18110A', surface: '#231910', ink: '#F5EBDD', muted: '#BBA78C', green: '#C98A4B', green2: '#DDA064', gold: '#E6B85C', goldSoft: '#3B2E15', line: '#3A2B1B', hero1: '#100A05', hero2: '#33200F' }, c: ['#7A4B22', '#C28A2A'] },
};
const colorBox = (l, p) => `<label>${l}<input type="color" data-path="${p}" value="${esc(getP(cfg, p) || '#000000')}"></label>`;
const LABELS = { bg: 'الخلفية', surface: 'البطاقات', ink: 'لون النص', muted: 'نص ثانوي', green: 'اللون الأساسي', green2: 'الأساسي الفاتح', gold: 'الذهبي', goldSoft: 'ذهبي فاتح', line: 'الحدود', hero1: 'الواجهة (بداية)', hero2: 'الواجهة (نهاية)' };
P.appearance = () => `<h1>المظهر والألوان</h1><p class="lead">اختر نمطًا جاهزًا أو عدّل كل لون بنفسك. تنعكس التغييرات في المعاينة الحيّة فورًا.</p>
  ${box('أنماط جاهزة', `<div class="swatches">${Object.entries(PRESETS).map(([n, p]) => `<button class="preset" data-act="preset" data-n="${esc(n)}"><i style="background:${p.c[0]}"></i><i style="background:${p.c[1]}"></i>${n}</button>`).join('')}</div>`)}
  ${box('الوضع الفاتح', `<div class="colors">${Object.keys(LABELS).map((k) => colorBox(LABELS[k], 'theme.light.' + k)).join('')}</div>`)}
  ${box('الوضع الليلي', `<div class="colors">${Object.keys(LABELS).map((k) => colorBox(LABELS[k], 'theme.dark.' + k)).join('')}</div>`)}`;

P.general = () => `<h1>الإعدادات العامة</h1><p class="lead">اسم الموقع والإصدار وعناوين القائمة وتذييل الصفحة.</p>
  ${box('الموقع', `<div class="grid2">${field('اسم الموقع', 'general.siteName')}${field('رقم الإصدار', 'general.version')}</div>${field('عنوان الصفحة في المتصفح', 'general.pageTitle')}${field('الشعار (صورة دائرية بجانب الاسم)', 'general.logo', { type: 'image' })}`)}
  ${box('عناوين القائمة العلوية', `<div class="grid2">${Object.keys(cfg.nav || {}).map((k) => field(({ home: 'الرئيسية', quran: 'المصحف', audio: 'مصحف Mp3', radio: 'إذاعة القرآن الكريم', videos: 'المرئيات', prayer: 'الصلاة والقبلة', adhkar: 'الأذكار', download: 'التحميل', about: 'عن القارئ', gallery: 'صور القارئ', library: 'المكتبة الإسلامية', corner: 'ركن القارئ' })[k] || k, 'nav.' + k)).join('')}</div>`)}
  ${box('التذييل', `${field('نص الحقوق (السطر الأول)', 'footer.text')}${field('نص الحقوق (يمين الصفحة)', 'footer.copyright')}`)}`;

P.media = () => `<h1>الوسائط</h1><p class="lead">الصور المرفوعة في مجلد <code>img</code> من مستودع الموقع.</p>
  ${connected() ? '' : '<div class="notice warn">الوسائط تحتاج الربط بـ GitHub. <a href="#connect">اربط الآن</a></div>'}
  ${box('رفع صورة جديدة', `<input type="file" id="upFile" accept="image/*"><p class="hint" style="margin-top:6px">يُفضّل أن يكون حجم الصورة أقل من 1 ميغابايت. الاسم بالإنجليزية دون مسافات.</p><button class="btn primary" id="upBtn" style="margin-top:8px">رفع الصورة</button>`)}
  ${box('مكتبة الوسائط', '<div id="mediaList" class="media-grid">جارٍ التحميل...</div>')}`;

P.connect = () => `<h1>الاتصال بـ GitHub</h1><p class="lead">تحتاج هذه الخطوة مرة واحدة فقط. يُحفظ الرمز في متصفحك وحده ولا يُرسل لأي جهة سوى GitHub.</p>
  ${box('بيانات المستودع', `<div class="grid2">${field('اسم حساب GitHub', 'gh.owner', { ltr: true })}${field('اسم المستودع', 'gh.repo', { ltr: true })}</div>${field('الفرع', 'gh.branch', { ltr: true })}
    <div class="field"><label>رمز الوصول (Token)</label><input type="password" dir="ltr" id="ghToken" autocomplete="off" placeholder="${gh.enc ? '•••• محفوظ ومشفّر — اتركه فارغًا للإبقاء عليه' : gh.plain ? '•••• محفوظ — اتركه فارغًا للإبقاء عليه' : 'github_pat_...'}"></div>
    <div class="field"><label>كلمة مرور لوحة التحكم (موصى بها بشدة)</label><input type="password" id="ghPass" autocomplete="new-password" placeholder="تُستخدم لتشفير الرمز على هذا الجهاز"><div class="hint">يُشفَّر الرمز بخوارزمية AES-256 ولا يُحفظ بشكل مقروء. ستُسأل عن كلمة المرور عند أول نشر في كل جلسة، ويُقفل تلقائيًا بعد 15 دقيقة خمول. إن تركتها فارغة يُحفظ الرمز دون تشفير.</div></div>
    <button class="btn primary" id="ghSave">حفظ واختبار الاتصال</button> <button class="btn danger" id="ghForget">نسيان الرمز</button>`)}
  ${box('كيف أحصل على الرمز؟', `<ol class="steps"><li>ادخل إلى <code>github.com/settings/personal-access-tokens/new</code></li><li>اسم الرمز: «لوحة التحكم»، والمدة: سنة.</li><li>تحت <b>Repository access</b> اختر <b>Only select repositories</b> ثم مستودع الموقع.</li><li>تحت <b>Permissions ← Repository permissions</b> اجعل <b>Contents</b> = <b>Read and write</b>.</li><li>اضغط <b>Generate token</b>، انسخ الرمز والصقه أعلاه.</li></ol><p class="hint">الرمز محدود بمستودع الموقع فقط. لا تشاركه مع أحد، ويمكنك إلغاؤه من GitHub في أي وقت.</p>`)}
  ${box('نسخة احتياطية', `<button class="btn" id="exp">⬇ تصدير الإعدادات (JSON)</button> <label class="btn" style="cursor:pointer">⬆ استيراد<input type="file" id="imp" accept=".json" hidden></label>`)}`;

P.adhkar = () => {
  const cats = ctx.a; if (UI.cat >= cats.length) UI.cat = Math.max(0, cats.length - 1);
  const c = cats[UI.cat]; const base = `a.${UI.cat}`;
  return `<h1>الأذكار والأدعية</h1><p class="lead">أقسام الأذكار ونصوصها. يمكن أن يكون الذكر نصًّا مكتوبًا أو آيات تُقرأ من المصحف تلقائيًا.</p>
  <div class="notice warn">راجع النصوص والمصادر مع أحد أهل العلم قبل النشر للجمهور.</div>
  ${box('الأقسام', `<div class="row"><select id="catSel">${cats.map((x, i) => `<option value="${i}" ${i === UI.cat ? 'selected' : ''}>${esc(x.title)} (${(x.items || []).length})</option>`).join('')}</select>
    <button class="btn sm" data-act="up" data-path="a" data-i="${UI.cat}">↑</button><button class="btn sm" data-act="down" data-path="a" data-i="${UI.cat}">↓</button>
    <button class="btn sm danger" data-act="del" data-path="a" data-i="${UI.cat}">حذف القسم</button><button class="btn primary sm" data-act="add" data-path="a" data-kind="adhkarcat">＋ قسم جديد</button></div>`)}
  ${c ? `${box('بيانات القسم', `<div class="grid2">${field('عنوان القسم', base + '.title')}${field('المعرّف (إنجليزي بدون مسافات)', base + '.id', { ltr: true, hint: 'يُستخدم في رابط القسم. لا تغيّره إلا للضرورة.' })}</div>`)}
  ${box('الأذكار في هذا القسم', repeater(base + '.items', { kind: 'dhikr', addLabel: 'إضافة ذكر', title: (d, i) => `${i + 1}. ${d.title || (d.text ? d.text.slice(0, 45) : d.ref ? `آيات: سورة ${d.ref.surah} (${d.ref.from}${d.ref.to ? '-' + d.ref.to : ''})` : 'ذكر جديد')}`,
    fields: (p, d) => `<div class="field"><label>النوع</label><select data-act-change="itype" data-p="${p}"><option value="text" ${d.ref ? '' : 'selected'}>نص مكتوب</option><option value="ref" ${d.ref ? 'selected' : ''}>آيات من المصحف</option></select></div>
      ${field('عنوان (اختياري)', p + '.title')}
      ${d.ref ? `<div class="grid2">${field('رقم السورة', p + '.ref.surah', { num: true })}${field('من آية', p + '.ref.from', { num: true })}${field('إلى آية (اختياري)', p + '.ref.to', { num: true })}</div>` : field('نص الذكر', p + '.text', { type: 'textarea' })}
      <div class="grid2">${field('عدد التكرار', p + '.count', { num: true })}${field('المصدر', p + '.source')}</div>` }))}` : '<p>لا توجد أقسام.</p>'}`;
};

P.reciters = () => `<h1>القرّاء والتلاوات</h1><p class="lead">أضف أي عدد من القرّاء. يظهرون في صفحة «مصحف Mp3» ويختار الزائر القارئ الذي يريد الاستماع إليه.</p>
  ${box('القارئ الأساسي', `<div class="grid2">${field('الاسم', 'general.mainReciter')}${field('الصورة', 'general.mainReciterImg', { type: 'image' })}</div><p class="hint">ملفاته وأسماؤها من قسم «الصوتيات».</p>`)}
  ${box('كيف أضيف قارئًا؟', `<ol class="steps"><li>اضغط «＋ إضافة قارئ» ثم اكتب الاسم واختر صورة.</li><li>اختر قارئًا من «قوالب جاهزة» أو الصق <b>رابط المجلد</b> الذي فيه ملفات السور.</li><li>تأكد من <b>نمط اسم الملف</b>: <code>{NNN}</code> = رقم السورة بثلاث خانات (001) و<code>{N}</code> = الرقم بدون أصفار، فمثلًا <code>{NNN}.mp3</code> تعطي 001.mp3 .</li><li>اضغط «اختبار» وتأكد أن الصوت يعمل قبل النشر.</li></ol>`)}
  ${repeater('reciters', { kind: 'reciter', addLabel: 'إضافة قارئ', title: (r, i) => `${i + 1}. ${r.name || 'قارئ جديد'}`,
    fields: (p, r) => `<div class="grid2">${field('اسم القارئ', p + '.name')}${field('الصورة', p + '.img', { type: 'image' })}</div>
      <div class="field"><label>قوالب جاهزة (اختياري)</label><select data-act-change="rcpreset" data-p="${p}"><option value="">— اختر قارئًا —</option>${RC_PRESETS.map(([n], k) => `<option value="${k}">${esc(n)}</option>`).join('')}</select><div class="hint">القوالب من موقع mp3quran.net. جرّب زر «اختبار» للتأكد قبل النشر.</div></div>
      ${field('رابط مجلد الملفات', p + '.base', { type: 'url', hint: 'مثال: https://server8.mp3quran.net/afs' })}
      ${field('نمط اسم الملف', p + '.pattern', { ltr: true, hint: 'مثال: {NNN}.mp3' })}
      <a class="btn sm" target="_blank" rel="noopener noreferrer" href="${esc(/^https?:\/\//.test(r.base || '') ? String(r.base).replace(/\/+$/, '') + '/' + String(r.pattern || '{NNN}.mp3').replace('{NNN}', '001').replace('{N}', '1') : '#')}">▶ اختبار (سورة الفاتحة)</a>` })}`;

const VPAGES = [['#/home', 'الصفحة الرئيسية'], ['#/quran', 'المصحف — قائمة السور'], ['#/audio', 'مصحف Mp3 والقرّاء'], ['#/videos', 'المرئيات'], ['#/prayer', 'الصلاة والقبلة'], ['#/adhkar', 'الأذكار'], ['#/download', 'تحميل التطبيق'], ['#/gallery', 'صور القارئ'], ['#/library', 'المكتبة الإسلامية'], ['#/asma', 'أسماء الله الحسنى'], ['#/arbaeen', 'الأربعون النووية'], ['#/corner', 'ركن القارئ'], ['#/selected', 'تلاوات مختارة'], ['#/events', 'المناسبات والأمسيات'], ['#/news', 'أخبار القارئ'], ['#/lectures', 'الدروس والخطب'], ['#/support', 'ادعم الموقع'], ['#/faq', 'الأسئلة الشائعة'], ['#/contact', 'تواصل معنا'], ['#/about', 'عن القارئ']];
P.visualDrawer = () => `${box('أنماط جاهزة', `<div class="swatches">${Object.entries(PRESETS).map(([n, p]) => `<button class="preset" data-act="preset" data-n="${esc(n)}"><i style="background:${p.c[0]}"></i><i style="background:${p.c[1]}"></i>${n}</button>`).join('')}</div>`)}
  ${box('الوضع الفاتح', `<div class="colors">${Object.keys(LABELS).map((k) => colorBox(LABELS[k], 'theme.light.' + k)).join('')}</div>`)}
  ${box('الوضع الليلي', `<div class="colors">${Object.keys(LABELS).map((k) => colorBox(LABELS[k], 'theme.dark.' + k)).join('')}</div>`)}
  <p class="hint">الروابط (المتاجر، يوتيوب، التواصل) تُعدَّل من القوائم الجانبية: «تحميل التطبيق» و«المرئيات» و«منصات التواصل».</p>`;
P.visual = () => `<div class="vbar"><b>🖌 المحرر المرئي</b>
    <select id="vPage">${VPAGES.map(([h, t]) => `<option value="${h}">${t}</option>`).join('')}</select><span class="vsp"></span>
    <button class="btn sm" data-v="light">☀ فاتح</button><button class="btn sm" data-v="dark">🌙 ليلي</button>
    <button class="btn sm" data-v="mobile">📱</button><button class="btn sm" data-v="desktop">💻</button>
    <button class="btn sm primary" data-v="colors">🎨 الألوان</button></div>
  <div class="vhint">انقر على أي نص في الصفحة لتعديله مباشرة، وعلى أي صورة لتغييرها. مرّر المؤشر فوق البطاقات لتحريكها أو حذفها، واضغط «＋ إضافة عنصر» لإضافة جديد. ثم اضغط <b>نشر التغييرات</b>.</div>
  <div class="vwrap"><div class="vstage" id="vStage"><iframe id="vFrame" title="المحرر المرئي" src="../index.html?preview=1&edit=1#/home"></iframe></div>
  <div id="vDrawer" hidden>${P.visualDrawer()}</div></div>`;

let quranNames = null;
P.audio = () => `<h1>الصوتيات</h1><p class="lead">مصدر ملفات التلاوة وأسماء الملفات لكل سورة.</p>
  ${box('مصدر الملفات', `${field('عنوان المجلد (Archive.org أو أي استضافة)', 'general.audioBase', { type: 'url', hint: 'رابط الملف النهائي = هذا العنوان + / + <code>001 - الفاتحة.mp3</code> (رقم السورة بثلاث خانات - الاسم).' })}`)}
  ${box('أسماء الملفات (114 سورة)', '<div id="audioRows">جارٍ التحميل...</div>')}`;
async function fillAudio() {
  const el = $('#audioRows'); if (!el) return;
  try { quranNames ||= (await (await fetch('../data/quran.json')).json()).map((s) => s.name); } catch { el.textContent = 'تعذّر تحميل أسماء السور'; return; }
  const base = (cfg.general?.audioBase || '').replace(/\/$/, '');
  el.innerHTML = quranNames.map((n, i) => { const nm = `${String(i + 1).padStart(3, '0')} - ${ctx.f[i] || ''}.mp3`; return `<div class="row" style="margin-bottom:6px"><b style="width:130px">${i + 1}. ${esc(n)}</b>
    <input type="text" data-path="f.${i}" value="${esc(ctx.f[i] || '')}"><a class="btn sm" target="_blank" rel="noopener" href="${esc(base + '/' + encodeURIComponent(nm))}">اختبار</a></div>`; }).join('');
}

P.settings = () => `<h1>الصلاة والمصحف</h1><p class="lead">القيم الافتراضية لصفحتي الصلاة والمصحف (يغيّرها الزائر لنفسه متى شاء).</p>
  ${box('الصلاة والقبلة', `<div class="grid2">${field('المدينة الافتراضية (الاسم)', 'prayer.label')}<div></div>${field('خط العرض (Latitude)', 'prayer.lat', { num: true })}${field('خط الطول (Longitude)', 'prayer.lon', { num: true })}</div>
    <div class="grid2"><div class="field"><label>طريقة الحساب الافتراضية</label><select data-path="prayer.method">${Object.entries({ Egyptian: 'الهيئة المصرية', UmmAlQura: 'أم القرى', MuslimWorldLeague: 'رابطة العالم الإسلامي', Karachi: 'كراتشي', Dubai: 'دبي', Kuwait: 'الكويت', Qatar: 'قطر', NorthAmerica: 'أمريكا الشمالية' }).map(([k, v]) => `<option value="${k}" ${cfg.prayer?.method === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label>المذهب (وقت العصر)</label><select data-path="prayer.madhab"><option value="shafi" ${cfg.prayer?.madhab !== 'hanafi' ? 'selected' : ''}>الجمهور</option><option value="hanafi" ${cfg.prayer?.madhab === 'hanafi' ? 'selected' : ''}>حنفي</option></select></div></div>`)}
  ${box('المصحف', `${field('حجم الخط الافتراضي (22 – 56)', 'quran.fontSize', { num: true })}`)}`;

/* ---------- عرض الصفحة ---------- */
let curKey = '';
const refresh = () => { if (curKey === 'visual' && $('#vDrawer')) { $('#vDrawer').innerHTML = P.visualDrawer(); } else render(); };
function render() {
  const name = (location.hash.slice(1) || 'visual').split('/')[0];
  const key = P[name] && name !== 'visualDrawer' ? name : 'visual';
  curKey = key; document.body.classList.toggle('is-visual', key === 'visual');
  $$('#side a').forEach((a) => a.classList.toggle('active', a.dataset.p === key));
  $('#side').classList.remove('open');
  let html = P[key]();
  // حقول الاتصال تُقرأ من gh وليس cfg
  if (key === 'connect') html = html.replace(/data-path="gh\.(\w+)" value="[^"]*"/g, (_, k) => `data-gh="${k}" value="${esc(gh[k])}"`);
  $('#panel').innerHTML = html;
  if (key === 'visual') bindVisual();
  if (key === 'media') loadMedia();
  if (key === 'audio') fillAudio();
  const cs = $('#catSel'); if (cs) cs.onchange = () => { UI.cat = Number(cs.value); render(); };
  if (key === 'connect') bindConnect();
  scrollTo(0, 0);
}
addEventListener('hashchange', render);

/* ---------- التفاعل ---------- */
$('#panel').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.gh) return;
  if (t.dataset.path) {
    setP(cfg, t.dataset.path, t.dataset.num ? (t.value === '' ? '' : Number(t.value)) : t.value); changed();
    const img = t.closest('.row')?.querySelector('.imgprev'); if (img) img.src = prefix(t.value);
  }
});
$('#panel').addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.actChange === 'itype') {
    const it = getP(cfg, t.dataset.p);
    if (t.value === 'ref') { delete it.text; it.ref = { surah: 1, from: 1 }; } else { delete it.ref; it.text = ''; }
    changed(); return render();
  }
  if (t.dataset.actChange === 'rcpreset') {
    const k = t.value; if (k === '') return; const r = getP(cfg, t.dataset.p); const [n, b] = RC_PRESETS[Number(k)];
    r.name = n; r.base = b; r.pattern = '{NNN}.mp3'; changed(); return render();
  }
  if (t.tagName === 'SELECT' && t.dataset.path) { setP(cfg, t.dataset.path, t.value); changed(); }
});
$('#panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, path = b.dataset.path, i = Number(b.dataset.i);
  const list = path ? getP(cfg, path) : null;
  if (a === 'add') { list.push(NEW[b.dataset.kind]()); }
  else if (a === 'del') { if (!confirm('هل تريد حذف هذا العنصر؟')) return; list.splice(i, 1); }
  else if (a === 'up' && i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; }
  else if (a === 'down' && i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; }
  else if (a === 'preset') { const p = PRESETS[b.dataset.n]; cfg.theme = JSON.parse(JSON.stringify({ light: p.light, dark: p.dark })); }
  else if (a === 'pick') return openMedia(path);
  changed(); refresh(); if (curKey === 'visual') pushNow();
});

/* ---------- الاتصال ---------- */
function bindConnect() {
  $$('[data-gh]').forEach((i) => i.addEventListener('input', () => { gh[i.dataset.gh] = i.value.trim(); }));
  $('#ghForget').onclick = () => { delete gh.enc; delete gh.plain; token = ''; store.set('gh', gh); notify('تم حذف الرمز من هذا المتصفح.'); render(); };
  $('#ghSave').onclick = async () => {
    const t = $('#ghToken').value.trim(), pass = $('#ghPass').value;
    if (t) {
      token = t; delete gh.enc; delete gh.plain;
      if (pass) { if (pass.length < 8) return notify('كلمة المرور قصيرة (8 أحرف على الأقل)', 'warn'); gh.enc = await encryptToken(t, pass); } else gh.plain = t;
    }
    delete gh.token;
    store.set('gh', gh);
    try {
      const r = await api(''); const j = await r.json();
      if (!r.ok) throw new Error(j.message || r.status);
      if (!j.permissions?.push) notify('تم الاتصال، لكن الرمز لا يملك صلاحية الكتابة. اجعل Contents = Read and write.', 'warn', 8000);
      else notify('تم الاتصال بنجاح ✓ يمكنك الآن النشر.', 'ok');
    } catch (e) { notify('فشل الاتصال: ' + e.message, 'err', 8000); }
  };
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 1)], { type: 'application/json' })); a.download = 'site.json'; a.click(); };
  $('#imp').onchange = async (e) => { try { cfg = JSON.parse(await e.target.files[0].text()); changed(); notify('تم استيراد الإعدادات (لم تُنشر بعد).'); } catch { notify('ملف غير صالح', 'err'); } };
}

/* ---------- الوسائط ---------- */
let mediaCache = null;
async function listMedia() {
  if (!connected()) return [{ name: 'reciter.jpg', path: 'img/reciter.jpg' }];
  const r = await api(`contents/img?ref=${encodeURIComponent(gh.branch)}`);
  if (!r.ok) throw new Error('تعذّر قراءة مجلد الصور');
  return (await r.json()).filter((f) => /\.(png|jpe?g|webp|gif|svg)$/i.test(f.name)).map((f) => ({ name: f.name, path: f.path }));
}
async function loadMedia() {
  const el = $('#mediaList');
  try { mediaCache = await listMedia(); el.innerHTML = mediaCache.map((m) => `<figure><img src="${prefix(m.path)}" alt=""><div>${esc(m.name)}</div><code style="font-size:11px">${esc(m.path)}</code></figure>`).join('') || 'لا توجد صور'; }
  catch (e) { el.textContent = e.message; }
  $('#upBtn').onclick = async () => {
    const f = $('#upFile').files[0]; if (!f) return notify('اختر صورة أولًا', 'warn');
    if (!connected()) return notify('اربط GitHub أولًا', 'warn');
    if (f.size > 4e6) return notify('الصورة كبيرة جدًا (أكثر من 4 ميغابايت)', 'warn');
    const name = f.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(f); });
    try { await putFile('img/' + name, data, 'رفع صورة: ' + name); notify('تم رفع الصورة ✓ (تظهر على الموقع بعد دقيقة)'); loadMedia(); } catch (e) { notify('فشل الرفع: ' + e.message, 'err', 8000); }
  };
}
let pickPath = null;
// تجهيز الصورة: تصغير صور JPEG الكبيرة (حتى 1600 بكسل) ثم تحويلها إلى base64
async function prepImage(f) {
  const ext = (f.name.match(/\.(png|jpe?g|webp|gif|svg)$/i) || [, 'jpg'])[1].toLowerCase().replace('jpeg', 'jpg');
  let name = f.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  name = (name || 'image') + '-' + Date.now().toString(36);
  if (/^image\/(jpeg|webp)$/.test(f.type)) {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return { file: name + '.jpg', data: c.toDataURL('image/jpeg', 0.88).split(',')[1] };
  }
  if (f.size > 4e6) throw new Error('الصورة كبيرة جدًا (أكثر من 4 ميغابايت)');
  const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(f); });
  return { file: name + '.' + ext, data };
}
async function openMedia(path) {
  pickPath = path; $('#mediaModal').hidden = false;
  $('#mmGrid').innerHTML = `<div class="mm-up"><label class="btn primary">⬆ رفع صورة من جهازك<input type="file" accept="image/*" id="mmFile" hidden></label><span class="hint" id="mmMsg">أو اختر من الصور المرفوعة سابقًا:</span></div><div class="media-grid" id="mmg">جارٍ التحميل...</div>`;
  $('#mmFile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!connected()) { notify('اربط لوحة التحكم بـ GitHub أولًا (قسم «الاتصال بـ GitHub») لرفع الصور.', 'warn', 7000); return; }
    $('#mmMsg').textContent = 'جارٍ رفع الصورة...';
    try {
      const { file, data } = await prepImage(f);
      await putFile('img/' + file, data, 'رفع صورة: ' + file);
      setP(cfg, pickPath, 'img/' + file); $('#mediaModal').hidden = true; changed(); refresh(); pushNow();
      notify('تم رفع الصورة ✓ ستظهر على الموقع بعد دقيقة تقريبًا (قد تبدو مكسورة في المعاينة حتى ينتهي النشر).', 'ok', 8000);
    } catch (err) { $('#mmMsg').textContent = 'فشل الرفع: ' + err.message; }
  };
  try { const l = await listMedia(); $('#mmg').innerHTML = l.map((m) => `<figure data-path="${esc(m.path)}"><img src="${prefix(m.path)}" alt=""><div>${esc(m.name)}</div></figure>`).join('') || 'لا توجد صور بعد'; }
  catch (e) { $('#mmg').textContent = e.message; }
}
$('#mmGrid').onclick = (e) => { const f = e.target.closest('figure'); if (!f) return; setP(cfg, pickPath, f.dataset.path); $('#mediaModal').hidden = true; changed(); refresh(); pushNow(); };
$('#mmClose').onclick = () => ($('#mediaModal').hidden = true);

/* ---------- المحرر المرئي ---------- */
function bindVisual() {
  const fr = $('#vFrame'); fr.onload = pushNow;
  $('#vPage').onchange = (e) => { try { fr.contentWindow.location.hash = e.target.value; } catch { fr.src = '../index.html?preview=1&edit=1' + e.target.value; } };
  $$('[data-v]').forEach((b) => (b.onclick = () => {
    const v = b.dataset.v;
    if (v === 'light' || v === 'dark') sendFrames({ type: 'theme', t: v });
    else if (v === 'mobile') $('#vStage').style.maxWidth = '420px';
    else if (v === 'desktop') $('#vStage').style.maxWidth = '';
    else if (v === 'colors') { const d = $('#vDrawer'); d.hidden = !d.hidden; }
  }));
}
addEventListener('message', (e) => {
  const fr = $('#vFrame'); const m = e.data;
  if (e.origin !== location.origin || !fr || e.source !== fr.contentWindow || !m) return;
  if (m.type === 'edit' && typeof m.path === 'string' && /^[\w.]+$/.test(m.path)) { setP(cfg, m.path, String(m.value ?? '').slice(0, 2000)); changed('frame'); }
  else if (m.type === 'pickImage' && /^[\w.]+$/.test(m.path || '')) openMedia(m.path);
  else if (m.type === 'page') { const h = String(m.hash || '').replace(/^.*#/, '#'); const o = $('#vPage'); const i = VPAGES.findIndex(([x]) => h === x || (x === '#/quran' && h.startsWith('#/quran'))); if (o && i >= 0) o.selectedIndex = i; }
  else if (m.type === 'list' && LIST_KIND[m.path]) {
    cfg[m.path] ||= []; const list = cfg[m.path]; const i = Number(m.idx);
    if (m.op === 'add') list.push(NEW[LIST_KIND[m.path]]());
    else if (m.op === 'del') { if (!confirm('هل تريد حذف هذا العنصر؟')) return; list.splice(i, 1); }
    else if (m.op === 'up' && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
    else if (m.op === 'down' && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
    changed(); pushNow();
  }
});

/* ---------- المعاينة والقائمة ---------- */
$('#previewBtn').onclick = () => {
  const p = $('#preview'); p.hidden = !p.hidden;
  if (!p.hidden) { $('#pvFrame').src = '../index.html?preview=1'; $('#pvFrame').onload = pushNow; }
};
$('#pvClose').onclick = () => ($('#preview').hidden = true);
$$('.pv-head [data-w]').forEach((b) => (b.onclick = () => ($('#preview').style.width = b.dataset.w + 'px')));
$('#menuToggle').onclick = () => $('#side').classList.toggle('open');
addEventListener('beforeunload', (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- البدء ---------- */
(async () => {
  const j = async (n) => (await fetch(`../data/${n}.json?v=${Date.now()}`)).json();
  try { cfg = await j('site'); } catch { cfg = {}; notify('تعذّر تحميل إعدادات الموقع', 'err'); }
  try { ctx.a = await j('adhkar'); ctx.f = await j('files'); } catch { notify('تعذّر تحميل الأذكار أو ملفات الصوت', 'err'); }
  const x = snap(); ORIG = { site: x.site, a: x.a, f: x.f };
  $('#abName').textContent = cfg.general?.siteName || 'الموقع';
  render();
})();
