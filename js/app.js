/* موقع القارئ مختار الحاج — صفحة واحدة بتنقل بالروابط (#/...) */
let SITE = {};
let CONFIG = {};
let SOCIAL = [];
let DUAS = [];
const isPreview = new URLSearchParams(location.search).has('preview');
const isEdit = new URLSearchParams(location.search).has('edit');
// علامات التحرير المرئي: تُضاف فقط داخل لوحة التحكم
const E = (p) => (isEdit ? ` data-e="${p}"` : '');
const EL = (p) => (isEdit ? ` data-list="${p}"` : '');
const EI = (p) => (isEdit ? ` data-img="${p}"` : '');
const EA = (p) => (isEdit ? ` data-addlist="${p}"` : '');

async function loadSite() {
  try { return await (await fetch('data/site.json?v=' + Date.now())).json(); } catch { return {}; }
}
function applySite(cfg) {
  SITE = cfg;
  const g = cfg.general || {}, d = cfg.download || {};
  CONFIG = { appStoreUrl: d.appStoreUrl || '', playStoreUrl: d.playStoreUrl || '', apkUrl: d.apkUrl || '', version: g.version || '1.0.0', audioBase: g.audioBase || 'https://archive.org/download/cvxcb0623bbb' };
  SOCIAL = cfg.social || [];
  const pr = cfg.prayer;
  if (pr && !store.get('place', null) && isFinite(pr.lat) && isFinite(pr.lon)) place = { lat: Number(pr.lat), lon: Number(pr.lon), label: pr.label || 'القاهرة' };
  DUAS = (cfg.duas || []).map((x) => [x.title, x.text]);
  // الألوان
  const toVars = (o) => Object.entries(o || {}).filter(([k, v]) => /^[a-zA-Z0-9]+$/.test(k) && safeCss(v)).map(([k, v]) => `--${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`).join(';');
  let st = document.getElementById('theme-vars');
  if (!st) { st = document.createElement('style'); st.id = 'theme-vars'; document.head.appendChild(st); }
  st.textContent = `:root{${toVars(cfg.theme && cfg.theme.light)}}:root[data-theme="dark"]{${toVars(cfg.theme && cfg.theme.dark)}}`;
  // الشريط والتذييل
  document.title = g.pageTitle || document.title;
  const brand = document.querySelector('.brand');
  if (brand) { brand.querySelector('span').textContent = g.siteName || ''; if (g.logo) brand.querySelector('img').src = g.logo; }
  document.querySelectorAll('#menu a').forEach((a) => { const t = cfg.nav && cfg.nav[a.dataset.r]; if (t) a.textContent = t; });
  const f = cfg.footer || {};
  const fb = document.getElementById('fTitle'); if (fb) fb.textContent = g.siteName || '';
  const ft = document.getElementById('fText'); if (ft) ft.textContent = f.text || '';
  const fc = document.getElementById('fCopy'); if (fc) fc.textContent = f.copyright || '';
  if (isEdit) {
    if (brand) { const sp = brand.querySelector('span'); sp.dataset.e = 'general.siteName'; brand.querySelector('img').dataset.img = 'general.logo'; }
    if (ft) ft.dataset.e = 'footer.text'; if (fc) fc.dataset.e = 'footer.copyright'; if (fb) fb.dataset.e = 'general.siteName';
    document.querySelectorAll('#menu a').forEach((a) => (a.dataset.e = 'nav.' + a.dataset.r));
  }
}

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const SAL = (t) => String(t).replace(/ﷺ/g, 'صلى الله عليه وسلم');
const esc = (s) => SAL(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// حماية: لا يُسمح إلا بروابط http/https وألوان صحيحة (حتى لو تغيّرت الإعدادات بشكل خاطئ)
const safeUrl = (u) => (/^https?:\/\//i.test(String(u).trim()) ? String(u).trim() : '#');
const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(String(c)) ? c : '#555555');
const safeCss = (v) => (/^#[0-9a-f]{3,8}$/i.test(String(v)) ? v : null);
const ad = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const pad2 = (n) => String(n).padStart(2, '0');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.style.display = 'none'), 2600);
}

/* ---------- البيانات ---------- */
const cache = {};
async function data(name) {
  if (!cache[name]) cache[name] = fetch(`data/${name}.json`).then((r) => r.json());
  return cache[name];
}

/* ---------- المظهر ---------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#themeBtn').textContent = t === 'dark' ? '☀️' : '🌙';
}
applyTheme(store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('#themeBtn').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  store.set('theme', t); applyTheme(t);
};
$('#burger').onclick = () => $('#menu').classList.toggle('open');
$('#yr').textContent = new Date().getFullYear();

/* ---------- القرّاء ---------- */
const mainReciter = () => ({ id: 'main', name: (SITE.general || {}).mainReciter || 'القارئ مختار الحاج', img: (SITE.general || {}).mainReciterImg || 'img/reciter.jpg', base: CONFIG.audioBase, pattern: '{NNN} - {NAME}.mp3', main: true });
const allReciters = () => [mainReciter(), ...(SITE.reciters || []).map((r, i) => ({ id: r.id || 'r' + i, name: r.name || '', img: r.img || '', base: String(r.base || '').replace(/\/+$/, ''), pattern: r.pattern || '{NNN}.mp3', i })).filter((r) => r.name && /^https?:\/\//i.test(r.base))];
let curReciter = store.get('reciter', 'main');
const getReciter = () => allReciters().find((r) => r.id === curReciter) || allReciters()[0];
function audioUrl(rc, id, files) {
  const path = rc.pattern.replace('{NNN}', String(id).padStart(3, '0')).replace('{N}', String(id)).replace('{NAME}', files[id - 1] || '');
  return `${rc.base}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/* ---------- مشغّل الصوت ---------- */
const audioEl = $('#audio');
let nowSurah = null;
const pad3 = (n) => String(n).padStart(3, '0');
function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${pad2(s % 60)}`; }
async function playSurah(id) {
  const [quran, files] = await Promise.all([data('quran'), data('files')]);
  const s = quran[id - 1]; if (!s) return;
  const rc = getReciter();
  nowSurah = id;
  audioEl.src = audioUrl(rc, id, files);
  $('#pTitle').textContent = `سورة ${s.name}`;
  const pr = document.querySelector('#player .ttl small'); if (pr) pr.textContent = rc.name;
  $('#player').classList.add('show');
  audioEl.play().catch(() => toast('تعذّر تشغيل الملف، تأكد من الاتصال بالإنترنت'));
  syncPlayButtons();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: `سورة ${s.name}`, artist: rc.name, artwork: [{ src: new URL(rc.img || 'img/reciter.jpg', location.href).href }] });
}
function syncPlayButtons() {
  $('#pPlay').textContent = audioEl.paused ? '▶' : '⏸';
  document.querySelectorAll('[data-play]:not(.btn)').forEach((b) => {
    const on = Number(b.dataset.play) === nowSurah && !audioEl.paused;
    b.classList.toggle('on', on); b.textContent = on ? '⏸' : '▶';
  });
}
$('#pPlay').onclick = () => (audioEl.paused ? audioEl.play() : audioEl.pause());
$('#pNext').onclick = () => nowSurah && nowSurah < 114 && playSurah(nowSurah + 1);
$('#pPrev').onclick = () => nowSurah && nowSurah > 1 && playSurah(nowSurah - 1);
audioEl.addEventListener('play', syncPlayButtons);
audioEl.addEventListener('pause', syncPlayButtons);
audioEl.addEventListener('ended', () => nowSurah && nowSurah < 114 && playSurah(nowSurah + 1));
audioEl.addEventListener('timeupdate', () => {
  $('#pCur').textContent = fmt(audioEl.currentTime); $('#pDur').textContent = fmt(audioEl.duration);
  if (audioEl.duration) $('#pSeek').value = (audioEl.currentTime / audioEl.duration) * 1000;
});
$('#pSeek').oninput = (e) => { if (audioEl.duration) audioEl.currentTime = (e.target.value / 1000) * audioEl.duration; };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-play]');
  if (!b) return;
  e.stopPropagation();
  const id = Number(b.dataset.play);
  if (id === nowSurah) audioEl.paused ? audioEl.play() : audioEl.pause(); else playSurah(id);
}, true);

/* ---------- الهجري ---------- */
const HM = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function hijri(d = new Date()) {
  try {
    const p = {};
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d).forEach((x) => (p[x.type] = x.value));
    const y = parseInt(p.year, 10), m = parseInt(p.month, 10), day = parseInt(p.day, 10);
    return y && m && day ? { y, m, d: day, name: HM[m - 1] } : null;
  } catch { return null; }
}

/* ---------- أوقات الصلاة ---------- */
const METHODS = { Egyptian: 'الهيئة المصرية', UmmAlQura: 'أم القرى', MuslimWorldLeague: 'رابطة العالم الإسلامي', Karachi: 'كراتشي', Dubai: 'دبي', Kuwait: 'الكويت', Qatar: 'قطر', NorthAmerica: 'أمريكا الشمالية' };
const CAIRO = { lat: 30.0444, lon: 31.2357, label: 'القاهرة' };
let place = store.get('place', CAIRO);
const defMethod = () => (SITE.prayer || {}).method || 'Egyptian';
const defMadhab = () => (SITE.prayer || {}).madhab || 'shafi';
const defFs = () => Number((SITE.quran || {}).fontSize) || 32;
function prayerTimes(date, loc = place) {
  const A = window.adhan;
  const params = A.CalculationMethod[store.get('method', defMethod())]();
  params.madhab = store.get('madhab', defMadhab()) === 'hanafi' ? A.Madhab.Hanafi : A.Madhab.Shafi;
  return new A.PrayerTimes(new A.Coordinates(loc.lat, loc.lon), date, params);
}
const clock12 = (d) => { let h = d.getHours(); const s = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return `${h}:${pad2(d.getMinutes())} ${s}`; };
const clock24 = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
function nextPrayerInfo(now = new Date()) {
  const t = prayerTimes(now);
  const list = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  for (let i = 0; i < list.length; i++) {
    if (t[list[i][0]] > now) {
      const prev = i ? { n: list[i - 1][1], t: t[list[i - 1][0]] } : { n: 'العشاء', t: prayerTimes(new Date(now - 864e5)).isha };
      return { key: list[i][0], name: list[i][1], time: t[list[i][0]], prev, today: t };
    }
  }
  const tm = prayerTimes(new Date(+now + 864e5));
  return { key: 'fajr', name: 'الفجر', time: tm.fajr, prev: { n: 'العشاء', t: t.isha }, today: t, tomorrow: tm };
}
function locate(cb) {
  if (!navigator.geolocation) return toast('المتصفح لا يدعم تحديد الموقع');
  navigator.geolocation.getCurrentPosition((p) => {
    place = { lat: p.coords.latitude, lon: p.coords.longitude, label: 'موقعك الحالي' };
    store.set('place', place); cb && cb();
  }, () => toast('لم يتم السماح بتحديد الموقع، نستخدم القاهرة'), { timeout: 10000 });
}

/* ---------- الصفحات ---------- */
const pages = {};
let timers = [];
const clearTimers = () => { timers.forEach(clearInterval); timers = []; };

const hd = (t, s) => `<div class="page-head"><div class="container"><h1 class="kufi">${SAL(t)}</h1>${s ? `<p>${SAL(s)}</p>` : ''}</div></div>`;
const secTitle = (t, s, pt, ps) => `<div class="sec-title"><h2 class="kufi"${pt ? E(pt) : ''}>${t}</h2><div class="orn">✦</div>${s ? `<p${ps ? E(ps) : ''}>${s}</p>` : ''}</div>`;

function storeButtons() {
  const b = (url, ico, small, big) => url
    ? `<a class="store" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer"><span class="big">${ico}</span><span><small>${small}</small><b>${big}</b></span></a>`
    : `<span class="store soon"><span class="big">${ico}</span><span><small>قريبًا على</small><b>${big}</b></span></span>`;
  const apk = CONFIG.apkUrl
    ? `<a class="store" href="${esc(safeUrl(CONFIG.apkUrl))}" rel="noopener noreferrer" download><span class="big">⬇</span><span><small>أندرويد — تثبيت مباشر</small><b>حمّل ملف APK</b></span></a>`
    : `<span class="store soon"><span class="big">⬇</span><span><small>قريبًا</small><b>ملف APK</b></span></span>`;
  return b(CONFIG.appStoreUrl, '', 'حمّله من', 'App Store') + b(CONFIG.playStoreUrl, '▶', 'احصل عليه من', 'Google Play') + apk;
}

pages.home = async () => {
  const H = SITE.hero || {}, D = SITE.download || {};
  const dua = DUAS.length ? DUAS[Math.floor(Date.now() / 864e5) % DUAS.length] : ['', ''];
  view.innerHTML = `
  <section class="hero"><div class="container">
    <div>
      <span class="hero-badge"${E('hero.badge')}>${esc(H.badge || '')}</span>
      <h1 class="kufi"><span class="t1"${E('hero.title1')}>${esc(H.title1 || '')}</span> <br><span class="t2"${E('hero.title2')}>${esc(H.title2 || '')}</span> <span${E('hero.title3')}>${esc(H.title3 || '')}</span></h1>
      <p class="lead"${E('hero.lead')}>${esc(H.lead || '')}</p>
      <div class="hero-actions">
        <a class="btn btn-gold" href="#/download">⬇ <span${E('hero.btn1')}>${esc(H.btn1 || '')}</span></a>
        <a class="btn btn-ghost" href="#/audio">▶ <span${E('hero.btn2')}>${esc(H.btn2 || '')}</span></a>
      </div>
    </div>
    <div class="arch"${EI('hero.image')}><img src="${esc(H.image || 'img/reciter.jpg')}" alt=""></div>
  </div></section>

  <section class="home-logo"><div class="container"><img src="${esc(((SITE.general || {}).homeLogo) || 'img/logo.jpg')}" alt="شعار القارئ مختار الحاج"${EI('general.homeLogo')}></div></section>

  <div class="container prayer-strip"><div class="strip-card" id="strip"></div></div>

  <section class="block"><div class="container">
    ${secTitle(esc(SITE.featuresTitle || ''), esc(SITE.featuresSub || ''), 'featuresTitle', 'featuresSub')}
    <div class="grid g3"${EA('features')}>
      ${(SITE.features || []).map((f, i) => `<a class="card feature" href="#/${esc(f.route)}"${EL('features.' + i)}><div class="ic"${E(`features.${i}.icon`)}>${esc(f.icon)}</div><h3 class="kufi"${E(`features.${i}.title`)}>${esc(f.title)}</h3><p${E(`features.${i}.text`)}>${esc(f.text)}</p></a>`).join('')}
    </div>
  </div></section>

  <section class="block" style="padding-top:0"><div class="container">
    <div id="dailyBox"></div>
    ${dua[1] ? `<div class="card dua-card"><div class="tt">${esc(dua[0])}</div><div class="tx quran-font">${esc(dua[1])}</div></div>` : ''}
  </div></section>

  <section class="dl block"><div class="container">
    <div><h2 class="kufi"${E('download.title')}>${esc(D.title || '')}</h2><p${E('download.text')}>${esc(D.text || '')}</p><div class="stores">${storeButtons()}</div></div>
    <div class="phone"><div class="ph-h"></div><div class="ph-b"></div><div class="ph-b"></div><div class="ph-b"></div><div class="ph-b"></div></div>
  </div></section>

  <section class="block"><div class="container">
    ${secTitle(esc(SITE.socialTitle || ''), esc(SITE.socialSub || ''), 'socialTitle', 'socialSub')}
    ${socialGrid()}
  </div></section>`;
  const draw = () => {
    const n = nextPrayerInfo(); const h = hijri();
    $('#strip').innerHTML = `
      <div><div class="t">${n.prev.n}</div><div class="v">${clock24(n.prev.t)}</div></div>
      <div class="hijri-badge"><b>${h ? ad(h.d) : ''}</b>${h ? h.name : ''}</div>
      <div><div class="t">${n.name} القادمة</div><div class="v">${clock24(n.time)}</div></div>`;
  };
  draw(); timers.push(setInterval(draw, 30000));
  if (typeof renderDaily === 'function') renderDaily();
};

function socialGrid() {
  return `<div class="socials"${EA('social')}>${SOCIAL.map((s, i) => `<a class="card social" href="${esc(safeUrl(s.u))}" target="_blank" rel="noopener noreferrer"${EL('social.' + i)}><span class="sic" style="background:${safeColor(s.c)}">${esc(s.i)}</span><b${E(`social.${i}.t`)}>${esc(s.t)}</b></a>`).join('')}</div>`;
}

/* ===== المصحف — تصميم المصحف ===== */
const QJUZ = [[1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41], [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]];
const QHIZB = [[1, 1], [2, 75], [2, 142], [2, 203], [2, 253], [3, 15], [3, 93], [3, 171], [4, 24], [4, 88], [4, 148], [5, 27], [5, 82], [6, 36], [6, 111], [7, 1], [7, 88], [7, 171], [8, 41], [9, 34], [9, 93], [10, 26], [11, 6], [11, 84], [12, 53], [13, 19], [15, 1], [16, 51], [17, 1], [17, 99], [18, 75], [20, 1], [21, 1], [22, 1], [23, 1], [24, 21], [25, 21], [26, 111], [27, 56], [28, 51], [29, 46], [31, 22], [33, 31], [34, 24], [36, 28], [37, 145], [39, 32], [40, 41], [41, 47], [43, 24], [46, 1], [48, 18], [51, 31], [55, 1], [58, 1], [62, 1], [67, 1], [72, 1], [78, 1], [87, 1]];
const QSTRIP = (t) => t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
const STAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="8" y="8" width="24" height="24" rx="1.5"/><rect x="8" y="8" width="24" height="24" rx="1.5" transform="rotate(45 20 20)"/></g></svg>';
const star = (n) => `<span class="star">${STAR}<i>${ad(n)}</i></span>`;
const firstWords = (t, n = 7) => t.split(' ').slice(0, n).join(' ');

pages.quran = async (arg, arg2) => {
  const quran = await data('quran');
  if (arg) return reader(quran, Number(arg), Number(arg2) || 0);
  let tab = store.get('qtab', 's');
  view.innerHTML = `<div class="mq">
    <div class="mq-bar"><a class="back" href="#/home">عودة</a><b>القرآن الكريم</b></div>
    <div class="mq-tabs">${[['s', 'السور'], ['j', 'الأجزاء'], ['h', 'الأحزاب']].map(([k, t]) => `<button data-tab="${k}">${t}</button>`).join('')}</div>
    <div class="mq-sub"><input id="q" type="search" placeholder="ابحث عن سورة بالاسم أو الرقم..." aria-label="بحث"></div>
    <div class="mq-list" id="list"></div></div>`;
  const rowS = (s) => `<a class="mq-row" href="#/quran/${s.id}">${star(s.id)}<span class="nm">${s.name}</span><span class="info"><em>آياتها ${ad(s.n)}</em><em>${s.type === 'Meccan' ? 'مكّيّة' : 'مدنيّة'}</em></span></a>`;
  const rowP = (label, no, [sid, ay]) => `<a class="mq-row" href="#/quran/${sid}/${ay}">${star(no)}<span class="nm two">${label} ${ad(no)}<small class="quran-font">${esc(firstWords(quran[sid - 1].ayat[ay - 1]))}</small></span><span class="info"><em>آية ${ad(ay)}</em><em>سورة ${quran[sid - 1].name}</em></span></a>`;
  const draw = () => {
    document.querySelectorAll('.mq-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $('.mq-sub').style.display = tab === 's' ? '' : 'none';
    const k = QSTRIP($('#q').value.trim());
    if (tab === 's') $('#list').innerHTML = quran.filter((s) => !k || QSTRIP(s.name).includes(k) || String(s.id) === k || s.en.toLowerCase().includes(k.toLowerCase())).map(rowS).join('') || '<p class="mq-empty">لا توجد نتائج</p>';
    else if (tab === 'j') $('#list').innerHTML = QJUZ.map((p, i) => rowP('الجزء', i + 1, p)).join('');
    else $('#list').innerHTML = QHIZB.map((p, i) => rowP('الحزب', i + 1, p)).join('');
  };
  document.querySelectorAll('.mq-tabs button').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; store.set('qtab', tab); draw(); }));
  $('#q').oninput = draw; draw();
};

/* ألوان التجويد (مفاتيح التجويد) */
const TJ = {
  ham_wasl: ['همزة الوصل', '#9AA0A6'], slnt: ['حرف لا يُنطق', '#9AA0A6'], laam_shamsiyah: ['لام شمسية', '#9AA0A6'],
  madda_normal: ['مدّ طبيعي — حركتان', '#4D6DF2'], madda_permissible: ['مدّ جائز — ٢ أو ٤ أو ٦', '#2F43E0'],
  madda_necessary: ['مدّ لازم — ٦ حركات', '#1B2BB0'], madda_obligatory: ['مدّ واجب — ٤ أو ٥', '#2144C1'],
  qalqalah: ['قلقلة', '#E0262E'], ikhfa_shafawi: ['إخفاء شفوي', '#D500B7'], ikhfa: ['إخفاء', '#9400A8'],
  idgham_shafawi: ['إدغام شفوي', '#3FA000'], iqlab: ['إقلاب', '#12A8E8'], idgham_ghunnah: ['إدغام بغنة', '#169777'],
  idgham_wo_ghunnah: ['إدغام بلا غنة', '#169200'], idgham_mutajanisayn: ['إدغام متجانسين', '#8E8E8E'],
  idgham_mutaqaribain: ['إدغام متقاربين', '#8E8E8E'], ghunnah: ['غنّة', '#FF7E1E'],
};
const TJ_CSS = Object.entries(TJ).map(([k, v]) => `.tj-${k}{color:${v[1]}}`).join('');
(() => { const st = document.createElement('style'); st.textContent = TJ_CSS; document.head.appendChild(st); })();

// النص الملوّن يُجلب من واجهة Quran.com العامة ثم يُحفظ في المتصفح ليعمل دون إنترنت لاحقًا
const tjMem = {};
async function loadTajweed(id, count) {
  if (tjMem[id]) return tjMem[id];
  const key = 'tj2:' + id;
  const saved = store.get(key, null);
  if (saved && saved.length === count) return (tjMem[id] = saved);
  try {
    const r = await fetch(`https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=${id}`);
    const j = await r.json();
    const vs = (j.verses || []).map((v) => v.text_uthmani_tajweed || '');
    if (vs.length !== count || vs.some((x) => !x)) return null;
    const out = vs.map((html) => {
      const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
      const segs = [];
      doc.childNodes.forEach((n) => {
        if (n.nodeType === 3) segs.push([n.textContent, '']);
        else if (n.nodeName === 'TAJWEED') { const c = (n.getAttribute('class') || '').trim(); segs.push([n.textContent, TJ[c] ? c : '']); }
        else if (!(n.nodeName === 'SPAN' && /end/.test(n.className || ''))) segs.push([n.textContent, '']);
      });
      return segs;
    });
    // ذاكرة مؤقتة محدودة (آخر ٨ سور)
    const keys = store.get('tj2keys', []).filter((k) => k !== key); keys.push(key);
    while (keys.length > 8) { try { localStorage.removeItem(keys.shift()); } catch {} }
    store.set('tj2keys', keys); store.set(key, out);
    return (tjMem[id] = out);
  } catch { return null; }
}

function reader(quran, id, focus) {
  const s = quran[id - 1];
  if (!s) return (view.innerHTML = hd('السورة غير موجودة'));
  const fs = store.get('fs', defFs());
  const wantTj = (SITE.quran || {}).tajweed !== false && store.get('tj', true);
  view.innerHTML = `<div class="mq mq-read" style="--fs:${fs}px">
    <div class="mq-bar top"><a class="back" href="#/quran">عودة</a><b class="sname">${s.name}</b></div>
    <div class="mq-page">
      ${id !== 1 && id !== 9 ? '<div class="mq-bis quran-font">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>' : ''}
      <div class="mq-text quran-font" id="ay"></div>
      <div class="mq-nav">
        ${id < 114 ? `<a href="#/quran/${id + 1}">السورة التالية ←</a>` : '<span></span>'}
        ${id > 1 ? `<a href="#/quran/${id - 1}">→ السورة السابقة</a>` : ''}
      </div>
    </div>
    <div class="mq-foot">
      <button id="lg" class="lg">◀ مفاتيح التجويد</button>
      <span class="grow"></span>
      <button id="fm" aria-label="تصغير الخط">أ-</button><button id="fp" aria-label="تكبير الخط">أ+</button>
      <button class="listen" data-play="${s.id}">▶</button>
    </div>
    <div class="mq-legend" id="lgp" hidden>
      <label class="tgl"><input type="checkbox" id="tjon" ${wantTj ? 'checked' : ''}> إظهار ألوان التجويد</label>
      <div class="lg-grid">${Object.values(TJ).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
    </div></div>`;
  const ay = $('#ay');
  const plain = () => s.ayat.map((t, i) => `<span class="a" data-n="${i + 1}">${esc(t)}<span class="end">${ad(i + 1)}</span></span>`).join(' ');
  const colored = (tj) => tj.map((segs, i) => `<span class="a" data-n="${i + 1}">${segs.map(([t, c]) => (c ? `<span class="tj-${c}">${esc(t)}</span>` : esc(t))).join('')}<span class="end">${ad(i + 1)}</span></span>`).join(' ');
  ay.innerHTML = plain();
  const mark = () => { if (!focus) return; const el = ay.querySelector(`.a[data-n="${focus}"]`); if (el) { el.classList.add('sel'); el.scrollIntoView({ block: 'center' }); } };
  mark();
  let tjData = null;
  const apply = () => { const on = $('#tjon').checked && tjData; ay.innerHTML = on ? colored(tjData) : plain(); mark(); };
  if (wantTj) loadTajweed(id, s.n).then((d) => { tjData = d; if (d && location.hash.startsWith('#/quran/' + id) && $('#ay')) apply(); });
  $('#tjon').onchange = async (e) => { store.set('tj', e.target.checked); if (e.target.checked && !tjData) { tjData = await loadTajweed(id, s.n); if (!tjData) toast('تعذّر تحميل ألوان التجويد، تأكد من الاتصال بالإنترنت'); } apply(); };
  $('#lg').onclick = () => { const p = $('#lgp'); p.hidden = !p.hidden; $('#lg').textContent = (p.hidden ? '◀' : '▼') + ' مفاتيح التجويد'; };
  ay.onclick = (e) => { const a = e.target.closest('.a'); if (!a) return; const was = a.classList.contains('sel'); ay.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); if (!was) a.classList.add('sel'); if (typeof ayahBar === 'function') ayahBar(s, was ? 0 : Number(a.dataset.n)); };
  const set = (d) => { const v = Math.max(22, Math.min(60, store.get('fs', defFs()) + d)); store.set('fs', v); $('.mq-read').style.setProperty('--fs', v + 'px'); };
  $('#fm').onclick = () => set(-2); $('#fp').onclick = () => set(2);
  syncPlayButtons();
}

/* مصحف Mp3 */
pages.audio = async () => {
  const quran = await data('quran');
  const chips = () => allReciters().map((r, i) => `<button class="rc ${r.id === getReciter().id ? 'on' : ''}" data-rc="${r.id}"${r.main ? '' : EL('reciters.' + r.i)}>
      <img src="${esc(r.img || 'img/reciter.jpg')}" alt=""${r.main ? EI('general.mainReciterImg') : EI('reciters.' + r.i + '.img')}><span${r.main ? E('general.mainReciter') : E('reciters.' + r.i + '.name')}>${esc(r.name)}</span></button>`).join('');
  view.innerHTML = hd('مصحف Mp3', 'المصحف كاملًا بصوت القرّاء — اختر القارئ ثم اضغط على السورة للاستماع') + `<div class="container">
    <div class="rc-strip" id="rcs"${EA('reciters')}>${chips()}</div>
    <div class="tools" style="margin-top:6px"><button class="btn btn-green" data-play="1">▶ شغّل من الفاتحة</button></div>
    <input class="searchbox" id="q" placeholder="ابحث عن سورة...">
    <div class="grid g2" id="list"></div></div>`;
  const draw = (q = '') => {
    const k = QSTRIP(q.trim());
    $('#list').innerHTML = quran.filter((s) => !k || QSTRIP(s.name).includes(k) || String(s.id) === k).map((s) => `
      <div class="card surah-card"><div class="num"><span>${ad(s.id)}</span></div>
      <div class="meta"><div class="nm quran-font">سُورَةُ ${s.name}</div><div class="sub">${ad(s.n)} آية</div></div>
      <button class="play-mini" data-play="${s.id}" aria-label="تشغيل">▶</button></div>`).join('');
    syncPlayButtons();
  };
  $('#rcs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rc]'); if (!b || isEdit) return;
    curReciter = b.dataset.rc; store.set('reciter', curReciter);
    document.querySelectorAll('.rc').forEach((x) => x.classList.toggle('on', x.dataset.rc === curReciter));
    if (nowSurah) { const was = nowSurah; playSurah(was); }
  });
  draw(); $('#q').oninput = (e) => draw(e.target.value);
};

/* المرئيات */
pages.videos = async () => {
  const vids = SITE.videos || [];
  const idOf = (u) => (u.match(/[?&]v=([\w-]{11})/) || [])[1];
  const titles = store.get('ytTitles', {});
  view.innerHTML = hd('المرئيات', 'تلاوات مرئية بصوت القارئ مختار الحاج') + `<div class="container" style="padding:30px 0"><div class="grid g3" id="vg"${EA('videos')}>
    ${vids.map((v, vi) => { const id = idOf(v.url); return `<div class="card vcard" data-v="${id}"${EL('videos.' + vi)}><div class="vthumb"><img loading="lazy" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><i>▶</i></div>
      <div class="vt" id="t-${id}">${esc(titles[id] || v.title || 'تلاوة بصوت القارئ مختار الحاج')}</div><div class="vs">${esc(v.category || 'تلاوات')}</div></div>`; }).join('')}
  </div></div>`;
  $('#vg').onclick = (e) => {
    const c = e.target.closest('[data-v]'); if (!c) return;
    audioEl.pause();
    $('#modalFrame').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${c.dataset.v}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    $('#modal').classList.add('show');
  };
  // جلب العناوين الحقيقية من يوتيوب (إن سمح المتصفح)
  vids.forEach(async (v) => {
    const id = idOf(v.url); if (titles[id]) return;
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(v.url)}`);
      const j = await r.json();
      if (j.title) { titles[id] = j.title; store.set('ytTitles', titles); const el = $(`#t-${id}`); if (el) el.textContent = j.title; }
    } catch {}
  });
};
const closeModal = () => { $('#modal').classList.remove('show'); $('#modalFrame').innerHTML = ''; };
$('#modalX').onclick = closeModal;
$('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeModal());

/* الصلاة والقبلة */
pages.prayer = async () => {
  const A = window.adhan;
  view.innerHTML = hd('الصلاة والقبلة', 'أوقات الصلاة بحسب موقعك واتجاه القبلة') + `<div class="container" style="padding:30px 0" id="pw"></div>`;
  const draw = () => {
    const now = new Date(); const n = nextPrayerInfo(now); const t = n.today;
    const tm = n.tomorrow || prayerTimes(new Date(+now + 864e5));
    const night = tm.fajr - t.maghrib;
    const mid = new Date(+t.maghrib + night / 2), third = new Date(+tm.fajr - night / 3);
    const h = hijri(now);
    const qb = A.Qibla(new A.Coordinates(place.lat, place.lon));
    const tile = (k, nm, d) => `<div class="ptile ${n.key === k ? 'next' : ''}"><b>${nm}</b><span>${clock12(d)}</span></div>`;
    $('#pw').innerHTML = `
      <div class="p-top">
        <div class="pbox"><div class="big">${place.label}</div><button class="pill" id="loc" style="margin-top:8px">📍 تحديد موقعي</button></div>
        <div class="pbox"><div class="big quran-font">${WD[now.getDay()]}</div>${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}</div>
        <div class="pbox"><div class="big quran-font">${h ? h.name : ''}</div>${h ? `${h.y}-${pad2(h.m)}-${pad2(h.d)}` : ''}</div>
      </div>
      <div class="next-box"><div>${n.name} ${clock24(n.time)} بعد</div><div class="cd" id="cd"></div></div>
      <div class="ptiles">
        ${tile('fajr', 'الفجر', t.fajr)}<div class="ptile"><b>الشروق</b><span>${clock12(t.sunrise)}</span></div>
        ${tile('dhuhr', 'الظهر', t.dhuhr)}${tile('asr', 'العصر', t.asr)}${tile('maghrib', 'المغرب', t.maghrib)}${tile('isha', 'العشاء', t.isha)}
        <div class="ptile"><b>منتصف الليل</b><span>${clock12(mid)}</span></div><div class="ptile"><b>الثلث الأخير</b><span>${clock12(third)}</span></div>
      </div>
      <div class="tools" style="margin:22px 0">
        <label>طريقة الحساب: <select class="searchbox" id="mt">${Object.entries(METHODS).map(([k, v]) => `<option value="${k}" ${store.get('method', defMethod()) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>المذهب (العصر): <select class="searchbox" id="md"><option value="shafi">الجمهور</option><option value="hanafi" ${store.get('madhab', defMadhab()) === 'hanafi' ? 'selected' : ''}>حنفي</option></select></label>
      </div>
      ${secTitle('اتجاه القبلة', `زاوية القبلة من الشمال: ${ad(Math.round(qb))}°`)}
      <div class="card qibla-wrap">
        <div class="compass" id="cp"><span class="n">ش</span><div class="needle" id="nd" style="transform:rotate(${qb}deg)"></div></div>
        <p style="color:var(--muted);margin-top:14px;text-align:center">على الهاتف: اضغط الزر ثم أدِر جهازك ليتحرك المؤشر نحو الكعبة المشرفة.</p>
        <button class="btn btn-green" id="orient" style="margin-top:10px">تفعيل البوصلة</button>
      </div>`;
    $('#loc').onclick = () => locate(draw);
    $('#mt').onchange = (e) => { store.set('method', e.target.value); draw(); };
    $('#md').onchange = (e) => { store.set('madhab', e.target.value); draw(); };
    $('#orient').onclick = async () => {
      try {
        if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) {
          if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return toast('لم يتم السماح باستخدام البوصلة');
        }
        const h = (e) => {
          const a = e.webkitCompassHeading ?? (e.alpha != null ? 360 - e.alpha : null);
          if (a == null) return;
          $('#cp').style.transform = `rotate(${-a}deg)`;
        };
        window.addEventListener('deviceorientationabsolute', h, true);
        window.addEventListener('deviceorientation', h, true);
        toast('تم تفعيل البوصلة');
      } catch { toast('البوصلة غير متاحة على هذا الجهاز'); }
    };
    const tick = () => {
      const el = $('#cd'); if (!el) return;
      const s = Math.max(0, Math.floor((n.time - new Date()) / 1000));
      el.textContent = `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
      if (s === 0) setTimeout(draw, 1200);
    };
    tick(); clearTimers(); timers.push(setInterval(tick, 1000));
  };
  draw();
};

/* الأذكار */
pages.adhkar = async (arg) => {
  const [cats, quran] = await Promise.all([data('adhkar'), data('quran')]);
  const txt = (it) => it.text ? [it.text, false] : it.ref ? [quran[it.ref.surah - 1].ayat.slice(it.ref.from - 1, (it.ref.to || it.ref.from)).join(' '), true] : ['', false];
  const cur = arg === 'tasbeeh' ? 'tasbeeh' : cats.find((x) => x.id === arg);
  if (!cur) {
    /* صفحة الفهرس */
    const groups = [...new Set(cats.map((c) => c.group || 'الأذكار'))];
    const row = (c) => `<a class="mq-row ad-row" href="#/adhkar/${c.id}" data-s="${esc(c.title)}"><span class="star ad-no"><i>${c.no ? ad(c.no) : '❖'}</i></span><span class="nm two">${esc(c.title)}</span><span class="info"><em>${ad(c.items.length)} ${c.items.length > 10 ? 'ذكرًا' : 'أذكار'}</em></span></a>`;
    view.innerHTML = hd('الأذكار والأدعية', 'اختر الباب • اضغط على الذكر لعدّ التكرار') + `<div class="mq"><div class="mq-sub" style="padding-top:14px"><input id="adq" type="search" placeholder="ابحث في الأذكار…" autocomplete="off"></div>
      <div class="mq-list"><a class="mq-row ad-row" href="#/adhkar/tasbeeh" data-s="السبحة الإلكترونية"><span class="star ad-no"><i>📿</i></span><span class="nm two">السبحة الإلكترونية</span><span class="info"><em>عدّاد التسبيح</em></span></a>
      ${groups.map((g) => `<div class="ad-grp" data-g>${esc(g)}</div>${cats.filter((c) => (c.group || 'الأذكار') === g).map(row).join('')}`).join('')}
      <div class="mq-empty" id="ade" hidden>لا توجد نتائج</div></div></div>`;
    const q = $('#adq');
    q.oninput = () => {
      const v = q.value.trim(); let any = false;
      document.querySelectorAll('.ad-row').forEach((r) => { const m = !v || r.dataset.s.includes(v); r.hidden = !m; if (m) any = true; });
      document.querySelectorAll('[data-g]').forEach((g) => { let n = g.nextElementSibling, vis = false; while (n && n.classList.contains('ad-row')) { if (!n.hidden) vis = true; n = n.nextElementSibling; } g.hidden = !vis; });
      $('#ade').hidden = any;
    };
    return;
  }
  let body;
  if (cur === 'tasbeeh') {
    body = `<div class="card tasbeeh"><div class="tools">${[33, 99, 100, 1000].map((n) => `<button class="pill" data-t="${n}">${ad(n)}</button>`).join('')}</div>
      <button class="tbtn" id="tb"><span id="tc">٠</span><small id="tg">الهدف ٣٣</small></button><button class="pill" id="tr">تصفير</button><div id="td" style="color:var(--green);font-weight:800"></div></div>`;
  } else {
    const k = cats.indexOf(cur), pv = cats[k - 1], nx = cats[k + 1];
    body = `<div class="grid g3" style="align-items:start">${cur.items.map((it, i) => { const [t, q] = txt(it); return `<div class="card dhikr" data-n="${it.count || 1}" data-i="${i}">
      ${it.title ? `<div class="ttl">${esc(it.title)}</div>` : ''}<div class="tx ${q ? 'q quran-font' : ''}">${esc(t)}</div>
      <div class="ft"><span>${esc(it.source || '')}</span><button class="shr" data-share data-st="${esc(t)}" data-src="${esc(it.source || cur.title)}" data-ti="${esc(it.title || cur.title)}"${q ? ' data-q="1"' : ''} aria-label="مشاركة كصورة">🖼 مشاركة</button><span class="cnt">${ad(it.count || 1)}</span></div></div>`; }).join('')}</div>
      <div class="mq-nav" style="margin-top:26px">${nx ? `<a href="#/adhkar/${nx.id}">← ${esc(nx.title)}</a>` : '<span></span>'}${pv ? `<a href="#/adhkar/${pv.id}">${esc(pv.title)} →</a>` : '<span></span>'}</div>`;
  }
  view.innerHTML = hd(cur === 'tasbeeh' ? 'السبحة الإلكترونية' : esc(cur.title), cur === 'tasbeeh' ? '' : 'اضغط على الذكر لعدّ التكرار') + `<div class="container" style="padding-top:20px"><p style="margin-bottom:16px"><a class="pill" href="#/adhkar">☰ فهرس الأذكار</a></p>${body}</div>`;
  document.querySelectorAll('.dhikr').forEach((el) => {
    const total = Number(el.dataset.n); let done = 0; const cnt = $('.cnt', el);
    el.onclick = () => { done = done >= total ? 0 : done + 1; cnt.textContent = done >= total ? '✓' : ad(total - done); el.classList.toggle('done', done >= total); };
  });
  if (cur === 'tasbeeh') {
    let c = 0, g = 33; const up = () => { $('#tc').textContent = ad(c); $('#tg').textContent = `الهدف ${ad(g)}`; $('#td').textContent = c >= g ? 'تقبّل الله منك ✓' : ''; };
    $('#tb').onclick = () => { c++; up(); if (navigator.vibrate) navigator.vibrate(15); };
    $('#tr').onclick = () => { c = 0; up(); };
    document.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { g = Number(b.dataset.t); up(); }));
  }
};

/* التحميل */
pages.download = () => {
  view.innerHTML = hd('تحميل التطبيق', 'متوفر للآيفون والأندرويد') + `
  <section class="dl block" style="margin-top:0"><div class="container">
    <div><h2 class="kufi"${E('download.pageTitle')}>${esc((SITE.download || {}).pageTitle || '')}</h2>
      <p${E('download.pageText')}>${esc((SITE.download || {}).pageText || '')}</p>
      <div class="stores">${storeButtons()}</div>
      ${CONFIG.apkUrl ? '<p style="margin-top:14px;opacity:.85;font-size:15px;line-height:1.9">لتثبيت ملف APK على أندرويد: حمّل الملف وافتحه، وإن طُلب منك فاسمح بالتثبيت من هذا المصدر. النسخة للأندرويد فقط، ومتوفرة حتى تُنشر النسخ الرسمية في المتاجر.</p>' : ''}
      <p style="margin-top:18px;opacity:.8;font-size:15px">الإصدار ${CONFIG.version} — الإصدار الأول</p></div>
    <div class="phone"><div class="ph-h"></div><div class="ph-b"></div><div class="ph-b"></div><div class="ph-b"></div><div class="ph-b"></div></div>
  </div></section>
  <section class="block"><div class="container">${secTitle('مميزات التطبيق')}
    <div class="grid g3">${[
      ['📖', 'مصحف كامل', 'نص المصحف بالخط العثماني مع علامات مرجعية ومتابعة القراءة.'],
      ['🎧', 'تشغيل في الخلفية', 'استمع للتلاوة والشاشة مقفلة مع التحكم من شاشة القفل.'],
      ['🕌', 'مواقيت دقيقة', 'أوقات الصلاة بحسب موقعك مع طرق حساب متعددة.'],
      ['🧭', 'بوصلة القبلة', 'تحديد اتجاه القبلة من أي مكان.'],
      ['📿', 'أذكار وسبحة', 'أذكار اليوم والليلة وسبحة إلكترونية.'],
      ['🎨', 'مظاهر وخطوط', 'اختر المظهر والخط الذي يريح عينك.'],
    ].map(([i, t, p]) => `<div class="card feature"><div class="ic">${i}</div><h3 class="kufi">${t}</h3><p>${p}</p></div>`).join('')}</div>
  </div></section>`;
};

/* صور القارئ */
pages.gallery = () => {
  const G = SITE.gallery || {}, ph = G.photos || [];
  view.innerHTML = hd(esc(G.title || 'صور القارئ'), esc(G.sub || '')) + `<div class="container" style="padding:34px 0"><div class="gal"${EA('gallery.photos')}>
    ${ph.map((p, i) => `<figure class="gal-i" data-src="${esc(p.img)}"${EL('gallery.photos.' + i)}><div class="gal-f"><img loading="lazy" src="${esc(p.img)}" alt="${esc(p.caption || '')}"></div>${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure>`).join('')}
  </div>${ph.length ? '' : '<p class="mq-empty">لم تُضف صور بعد.</p>'}</div>`;
  $('.gal').onclick = (e) => {
    const f = e.target.closest('.gal-i'); if (!f || isEdit) return;
    $('#modalFrame').innerHTML = `<img src="${esc(f.dataset.src)}" alt="" style="max-width:100%;max-height:82vh;display:block;margin:auto;border-radius:12px">`;
    $('#modal').classList.add('show');
  };
};

/* عن القارئ */
pages.about = () => {
  const A = SITE.about || {};
  view.innerHTML = hd(esc(SITE.nav?.about || 'عن القارئ'), esc(SITE.socialTitle || '')) + `<div class="container" style="padding:40px 0">
    <div class="card" style="display:grid;grid-template-columns:240px 1fr;gap:26px;align-items:center" id="ab">
      <img src="${esc(A.image || 'img/reciter.jpg')}" alt=""${EI('about.image')} style="border-radius:20px;border:3px solid var(--gold)">
      <div><h2 class="kufi"${E('about.title')} style="color:var(--green);font-size:32px">${esc(A.title || '')}</h2>
      <p${E('about.text')} style="margin-top:10px">${esc(A.text || '')}</p>
      <p style="margin-top:8px;color:var(--muted)">الإصدار ${esc(CONFIG.version)} — الإصدار الأول</p></div>
    </div>
    <div style="margin-top:36px">${secTitle(esc(SITE.socialTitle || ''), '', 'socialTitle')}${socialGrid()}</div></div>
    <style>@media(max-width:700px){#ab{grid-template-columns:1fr!important}}</style>`;
};

/* ---------- التحرير المرئي (داخل لوحة التحكم فقط) ---------- */
const sendEdit = (m) => { try { parent.postMessage(m, location.origin); } catch {} };
function enableEdit() {
  document.body.classList.add('edit-mode');
  document.querySelectorAll('[data-e]').forEach((el) => { el.contentEditable = 'true'; el.spellcheck = false; });
  document.querySelectorAll('[data-img]').forEach((el) => el.classList.add('e-img'));
  view.querySelectorAll('[data-list]').forEach((el) => {
    if (el.querySelector(':scope > .e-tb')) return;
    const tb = document.createElement('span'); tb.className = 'e-tb'; tb.contentEditable = 'false';
    tb.innerHTML = '<button data-op="up" title="تحريك للأمام">→</button><button data-op="down" title="تحريك للخلف">←</button><button data-op="del" title="حذف">✕</button>';
    el.appendChild(tb);
  });
  view.querySelectorAll('[data-addlist]').forEach((c) => {
    if (c.querySelector(':scope > .e-add')) return;
    const b = document.createElement('button'); b.className = 'e-add'; b.type = 'button'; b.dataset.op = 'add'; b.textContent = '＋ إضافة عنصر'; c.appendChild(b);
  });
}
if (isEdit) {
  document.addEventListener('input', (e) => {
    const el = e.target.closest && e.target.closest('[data-e]'); if (!el) return;
    sendEdit({ type: 'edit', path: el.dataset.e, value: el.innerText.replace(/\s*\n+\s*/g, ' ').trim() });
  });
  document.addEventListener('paste', (e) => {
    const el = e.target.closest && e.target.closest('[data-e]'); if (!el) return;
    e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\n+/g, ' '));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-e]')) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    const op = e.target.closest('[data-op]');
    if (op) {
      e.preventDefault(); e.stopPropagation();
      if (op.dataset.op === 'add') { const c = op.closest('[data-addlist]'); return sendEdit({ type: 'list', op: 'add', path: c.dataset.addlist }); }
      const it = op.closest('[data-list]'); const ps = it.dataset.list.split('.');
      return sendEdit({ type: 'list', op: op.dataset.op, path: ps[0], idx: Number(ps[1]) });
    }
    const im = e.target.closest('[data-img]');
    if (im) { e.preventDefault(); e.stopPropagation(); return sendEdit({ type: 'pickImage', path: im.dataset.img }); }
    const a = e.target.closest('a');
    if (a && !a.closest('#menu') && !a.closest('.brand')) e.preventDefault();
    if (a && a.closest('.brand')) e.preventDefault();
    if (a && a.closest('#menu')) sendEdit({ type: 'page', hash: a.getAttribute('href') });
  }, true);
  addEventListener('hashchange', () => sendEdit({ type: 'page', hash: location.hash }));
}

/* ---------- التوجيه ---------- */
async function route() {
  clearTimers();
  $('#menu').classList.remove('open');
  const [, r = 'home', arg, arg2] = location.hash.replace(/^#/, '').split('/');
  const name = pages[r] ? r : 'home';
  document.querySelectorAll('#menu a').forEach((a) => a.classList.toggle('active', a.dataset.r === name));
  view.innerHTML = '<div class="container" style="padding:80px 0;text-align:center;color:var(--muted)">جارٍ التحميل...</div>';
  try { await pages[name](arg, arg2); } catch (e) { console.error(e); view.innerHTML = '<div class="container" style="padding:80px 0;text-align:center">تعذّر تحميل الصفحة، حدّث الصفحة وحاول مرة أخرى.</div>'; }
  if (!(name === 'quran' && arg2)) scrollTo(0, 0);
  syncPlayButtons();
  if (isEdit) enableEdit();
}
addEventListener('hashchange', route);
(async () => {
  applySite(await loadSite());
  await route();
  // وضع المعاينة داخل لوحة التحكم: تستقبل الإعدادات الجارية دون حفظ
  if (isPreview) addEventListener('message', async (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'theme') return applyTheme(e.data.t === 'dark' ? 'dark' : 'light');
    if (e.data.type !== 'cfg') return;
    const y = scrollY; applySite(e.data.cfg); await route(); scrollTo(0, y);
  });
})();
