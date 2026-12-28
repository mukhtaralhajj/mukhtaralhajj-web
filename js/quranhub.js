/* القرآن الكريم: قائمة الأقسام + الآيات + التفسير + الإعراب + الروايات + تراجم بكل اللغات */
(function () {
const oldQuran = pages.quran;
/* عند الضغط على رابط آية/سورة من أي صفحة (غير القارئ) نحفظ تلك الصفحة للعودة إليها */
document.addEventListener('click', (e) => {
  const l = e.target.closest && e.target.closest('a[href^="#/quran/"]'); if (!l) return;
  if (!/^#\/quran\/\d+/.test(l.getAttribute('href'))) return;
  const cur = location.hash || '#/home';
  if (/^#\/quran\/\d+/.test(cur)) return;
  try { sessionStorage.setItem('rdBack', cur); } catch {}
}, true);
const CDN = (repo, path) => [`https://cdn.jsdelivr.net/gh/${repo}/${path}`, `https://raw.githubusercontent.com/${repo.replace('@', '/')}/${path}`];
const getJ = async (urls) => { let last; for (const u of urls) { try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { last = e; } } throw last; };
const norm = (s) => String(s || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
const crumbBar = (t, back) => `<div class="mq"><div class="mq-bar"><a class="back" href="${back || '#/quran'}">عودة</a><b>${t}</b></div></div>`;
const box = (inner) => `<div class="container" style="padding:18px 0 50px;max-width:900px">${inner}</div>`;
const SECTIONS = [
  ['سور القرآن', '١١٤ سورة', '📖', '#/quran/surahs'], ['أجزاء القرآن', '٣٠ جزءًا', '📚', '#/quran/juz'], ['آيات القرآن', 'بحث في الآيات والانتقال إلى آية', '🔎', '#/quran/ayat'],
  ['أحزاب القرآن', '٦٠ حزبًا وأرباعها', '🧩', '#/quran/hizb'], ['تفسير القرآن بكل اللغات', '٣٤ لغة وعشرات التفاسير', '🏛', '#/quran/tafsir'], ['تراجم القرآن بكل اللغات', '٩٨ لغة تحت كل آية', '🌍', '#/quran/trans'],
  ['إعراب القرآن', 'كتب إعراب القرآن', '✍', '#/quran/irab'], ['روايات القرآن', 'ورش • قالون • الدوري • السوسي • البزي • قنبل • شعبة', '📜', '#/quran/riwayat'],
  ['المصحف PDF', '٢٤ مصحفًا وتراجم PDF', '📄', '#/quran/pdf'],
  ['فضائل سور القرآن', 'قريبًا', '🎖', '#/quran/fadail'], ['مواضيع الآيات', 'قريبًا', '🗂', '#/quran/topics'],
];
const css = document.createElement('style');
css.textContent = `.qh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}.qh-card{display:flex;align-items:center;gap:12px;padding:14px;border-radius:18px;background:var(--surface,#fff);border:1px solid var(--line,#ddd);text-decoration:none;color:inherit}.qh-card .ic{width:46px;height:46px;border-radius:14px;background:rgba(31,122,104,.14);display:flex;align-items:center;justify-content:center;font-size:22px}.qh-card b{display:block;font-size:16px}.qh-card small{opacity:.7}.qh-sel{width:100%;padding:11px;border-radius:12px;border:1px solid var(--line,#ccc);font:inherit;background:var(--surface,#fff);color:inherit;margin:6px 0 12px}.qh-text{background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:16px;padding:14px;margin-bottom:12px}.qh-text .ay{font-family:UthmanicHafs,serif;font-size:26px;line-height:2.1}.qh-text .tx{white-space:pre-wrap;line-height:2;margin-top:6px}.qh-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.qh-chips a{border:1px solid var(--line,#ccc);border-radius:999px;padding:4px 10px;font-size:13px;text-decoration:none;color:inherit}.qh-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.qh-row input{flex:1;min-width:120px;padding:10px;border-radius:12px;border:1px solid var(--line,#ccc);font:inherit;background:var(--surface,#fff);color:inherit}.qh-res{padding:12px;border-radius:14px;border:1px solid var(--line,#ddd);margin-bottom:8px;background:var(--surface,#fff);display:block;text-decoration:none;color:inherit}.qh-res i{font-style:normal;color:#B8923A;font-weight:700;font-size:13px}.qh-res .ay{font-family:UthmanicHafs,serif;font-size:22px;line-height:2}`;
document.head.appendChild(css);

async function hub() {
  view.innerHTML = hd('القرآن الكريم', 'سور • أجزاء • أحزاب • تفسير • ترجمة • إعراب • روايات') + box(`<div class="qh-grid">${SECTIONS.map(([t, s, i, h]) => `<a class="qh-card" href="${h}"><span class="ic">${i}</span><span><b>${t}</b><small>${s}</small></span></a>`).join('')}</div>`);
}
async function listTab(k) { store.set('qtab', k); await oldQuran(); const b = document.querySelector('.mq-bar .back'); if (b) b.href = '#/quran'; }

async function hizbPage() {
  const [quran, idx] = await Promise.all([data('quran'), fetch('data/quranIndex.json').then((r) => r.json())]);
  const QN = ['', 'ربع الحزب', 'نصف الحزب', 'ثلاثة أرباع الحزب'];
  view.innerHTML = hd('أحزاب القرآن', '٦٠ حزبًا وأرباعها') + box(idx.hizb.map((h) => `<div class="qh-text"><a href="#/quran/${h.s}/${h.a}" style="text-decoration:none;color:inherit"><b>الحزب ${ad(h.n)}</b> — سورة ${quran[h.s - 1].name} آية ${ad(h.a)}</a><div class="qh-chips">${h.rub.slice(1).map((r, i) => `<a href="#/quran/${r.s}/${r.a}">${QN[i + 1]}: ${quran[r.s - 1].name} ${ad(r.a)}</a>`).join('')}</div></div>`).join(''));
}
async function ayatPage() {
  const quran = await data('quran');
  view.innerHTML = hd('آيات القرآن', 'ابحث في نص الآيات أو انتقل إلى آية') + box(`<div class="qh-text"><b>انتقل إلى آية</b><div class="qh-row" style="margin-top:8px"><input id="gs" type="number" min="1" max="114" placeholder="رقم السورة (١-١١٤)"><input id="ga" type="number" min="1" placeholder="رقم الآية"><button class="btn btn-green" id="gg">اذهب</button></div></div><div class="qh-text"><b>ابحث في نص الآيات</b><input id="aq" class="qh-sel" placeholder="اكتب كلمة أو جزءًا من آية (بدون تشكيل)"><div id="ares"></div></div>`);
  $('#gg').onclick = () => { const s = Number($('#gs').value), a = Number($('#ga').value) || 1; if (s >= 1 && s <= 114) location.hash = `#/quran/${s}/${a}`; };
  let idx = null;
  $('#aq').oninput = (e) => {
    const k = norm(e.target.value.trim()); if (k.length < 2) { $('#ares').innerHTML = ''; return; }
    if (!idx) { idx = []; quran.forEach((s) => s.ayat.forEach((t, i) => idx.push([s.id, i + 1, norm(t), t]))); }
    const out = []; for (const v of idx) { if (v[2].includes(k)) { out.push(v); if (out.length >= 60) break; } }
    $('#ares').innerHTML = `<p>${out.length >= 60 ? 'أول ٦٠ نتيجة' : ad(out.length) + ' نتيجة'}</p>` + out.map((v) => `<a class="qh-res" href="#/quran/${v[0]}/${v[1]}"><i>سورة ${quran[v[0] - 1].name} • آية ${ad(v[1])}</i><div class="ay">${esc(v[3])}</div></a>`).join('');
  };
}
const RTL = ['arabic', 'urdu', 'persian', 'pashto', 'kurdish', 'uighur'];
const clean = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();
async function tafsirPage(kind) {
  const [quran, D] = await Promise.all([data('quran'), fetch('data/tafsirEditions.json').then((r) => r.json())]);
  const irab = kind === 'irab';
  const langs = irab ? [{ id: 'arabic', ar: 'العربية' }] : D.langs.filter((l) => D.eds.some((e) => e.lang === l.id && e.kind === 'tafsir'));
  const st = { lang: irab ? 'arabic' : (store.get('tfl', 'arabic')), ed: null, s: 1 };
  view.innerHTML = hd(irab ? 'إعراب القرآن' : 'تفسير القرآن بكل اللغات', irab ? 'اختر الكتاب ثم السورة' : 'اختر اللغة ثم الكتاب ثم السورة') + box(`
    ${irab ? '' : '<label>اللغة</label><select id="tl" class="qh-sel"></select>'}
    <label>الكتاب</label><select id="te" class="qh-sel"></select>
    <label>السورة</label><select id="ts" class="qh-sel">${quran.map((s) => `<option value="${s.id}">${ad(s.id)}. سورة ${s.name}</option>`).join('')}</select>
    <div id="tout"></div>`);
  const fillEd = () => { const eds = D.eds.filter((e) => e.lang === st.lang && e.kind === (irab ? 'irab' : 'tafsir')); $('#te').innerHTML = eds.map((e) => `<option value="${e.slug}">${esc(e.name)}</option>`).join(''); st.ed = eds[0] || null; };
  if (!irab) { $('#tl').innerHTML = langs.map((l) => `<option value="${l.id}" ${l.id === st.lang ? 'selected' : ''}>${l.ar}</option>`).join(''); $('#tl').onchange = (e) => { st.lang = e.target.value; store.set('tfl', st.lang); fillEd(); load(); }; }
  $('#te').onchange = (e) => { st.ed = D.eds.find((x) => x.slug === e.target.value); load(); };
  $('#ts').onchange = (e) => { st.s = Number(e.target.value); load(); };
  async function load() {
    const out = $('#tout'); if (!st.ed) { out.innerHTML = ''; return; }
    out.innerHTML = '<p>جارٍ التحميل…</p>'; const my = st.ed.slug + st.s;
    try {
      const d = await getJ(CDN('spa5k/tafsir_api@main', `tafsir/${st.ed.slug}/${st.s}.json`));
      if (st.ed.slug + st.s !== my) return;
      const rtl = RTL.includes(st.ed.lang);
      const arr = Array.isArray(d) ? d : (d.ayahs || []); out.innerHTML = `<p><small>${esc(st.ed.author || '')}</small></p>` + arr.map((x) => { const t = quran[st.s - 1].ayat[Number(x.ayah) - 1]; return `<div class="qh-text">${t ? `<div class="ay">${esc(t)} ﴿${ad(x.ayah)}﴾</div>` : `<b>آية ${ad(x.ayah)}</b>`}<div class="tx" dir="${rtl ? 'rtl' : 'ltr'}">${esc(clean(x.text))}</div></div>`; }).join('');
    } catch { out.innerHTML = '<p>تعذّر تحميل النص. تأكد من الإنترنت وحدّث الصفحة.</p>'; }
  }
  fillEd(); load();
}
const RW = [['ara-quranwarsh', 'رواية ورش عن نافع'], ['ara-quranqaloon', 'رواية قالون عن نافع'], ['ara-qurandoori', 'رواية الدوري عن أبي عمرو'], ['ara-quransoosi', 'رواية السوسي عن أبي عمرو'], ['ara-quranbazzi', 'رواية البزي عن ابن كثير'], ['ara-quranqumbul', 'رواية قنبل عن ابن كثير'], ['ara-quranshouba', 'رواية شعبة عن عاصم'], ['ara-quranuthmanihaf', 'رواية حفص عن عاصم']];
async function riwayatPage() {
  const quran = await data('quran'); const cache = {};
  view.innerHTML = hd('روايات القرآن', 'نص المصحف بروايات القراءات — مجمع الملك فهد') + box(`<label>الرواية</label><select id="rr" class="qh-sel">${RW.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select><label>السورة</label><select id="rs" class="qh-sel">${quran.map((s) => `<option value="${s.id}">${ad(s.id)}. سورة ${s.name}</option>`).join('')}</select><p><small>قد يختلف ترقيم الآيات بين الروايات.</small></p><div id="rout"></div>`);
  async function load() {
    const k = $('#rr').value, s = Number($('#rs').value), out = $('#rout'); out.innerHTML = '<p>جارٍ التحميل…</p>';
    try {
      if (!cache[k]) { const d = await getJ(CDN('fawazahmed0/quran-api@1', `editions/${k}.min.json`)); const by = {}; d.quran.forEach((v) => (by[v.chapter] = by[v.chapter] || []).push(v)); cache[k] = by; }
      if ($('#rr').value !== k || Number($('#rs').value) !== s) return;
      out.innerHTML = `<div class="qh-text"><div class="ay" style="line-height:2.4">${(cache[k][s] || []).map((v) => `${esc(v.text)} <span style="color:#B8923A;font-size:.7em">﴿${ad(v.verse)}﴾</span>`).join(' ')}</div></div>`;
    } catch { out.innerHTML = '<p>تعذّر التحميل. تأكد من الإنترنت.</p>'; }
  }
  $('#rr').onchange = load; $('#rs').onchange = load; load();
}
async function transPage() {
  const L = await fetch('data/translations.json').then((r) => r.json());
  const cur = (() => { try { return localStorage.getItem('vtr') || 'auto'; } catch { return 'auto'; } })();
  view.innerHTML = hd('تراجم القرآن بكل اللغات', '٩٨ لغة — تظهر الترجمة تحت كل آية') + box(`<input id="tq" class="qh-sel" placeholder="ابحث عن لغة..."><div class="qh-grid" id="tg"></div>`);
  const draw = (q = '') => { const k = norm(q.trim().toLowerCase()); $('#tg').innerHTML = [{ code: 'none', ar: 'بدون ترجمة', native: '' }, ...L].filter((x) => !k || norm(x.ar).includes(k) || (x.native || '').toLowerCase().includes(k) || x.code.includes(k)).map((x) => `<a class="qh-card" href="#/quran/1" data-tv="${x.code}" style="${cur === x.code ? 'border-color:#1F7A68;border-width:2px' : ''}"><span><b>${x.ar}</b><small>${x.native || ''}</small></span></a>`).join(''); };
  draw(); $('#tq').oninput = (e) => draw(e.target.value);
  $('#tg').onclick = (e) => { const a = e.target.closest('[data-tv]'); if (!a) return; try { localStorage.setItem('vtr', a.dataset.tv); } catch {} };
}
async function pdfPage() {
  const D = await fetch('data/pdfs.json').then((r) => r.json());
  const link = (t, sub, u) => `<a class="qh-card" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span class="ic">📄</span><span><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`;
  view.innerHTML = hd('المصحف PDF', 'مصاحف وتراجم بصيغة PDF للتحميل') + box(`
    <p style="margin-bottom:12px;line-height:2">الروابط تفتح صفحة التحميل في موقع <b>${esc(D.src)}</b>، وحقوق الملفات لأصحابها (مجمع الملك فهد، وزارات الأوقاف وغيرها). نحن لا نستضيف الملفات، ونضع الروابط للتيسير فقط.</p>
    <h3 class="kufi" style="margin:16px 0 10px">المصاحف (${ad(D.mus.length)})</h3><div class="qh-grid">${D.mus.map((x) => link(x.t, '', x.u)).join('')}</div>
    <h3 class="kufi" style="margin:24px 0 10px">تراجم القرآن PDF (${ad(D.tr.length)})</h3><div class="qh-grid">${D.tr.map((x) => link('ترجمة ' + x.l, x.n, x.u)).join('')}</div>`);
}
const soon = (t) => () => { view.innerHTML = hd(t, '') + box('<div class="qh-text" style="text-align:center;padding:40px">هذا القسم قيد الإعداد وسيُضاف قريبًا بإذن الله.</div>'); };

pages.quran = async function (arg, arg2) {
  if (!arg) return hub();
  if (/^\d+$/.test(String(arg))) {
    /* تذكّر الصفحة التي جاء منها القارئ (العلامات/البحث/الرئيسية...) ليعود إليها بدل البداية */
    const r = await oldQuran.call(this, arg, arg2);
    let back = ''; try { back = sessionStorage.getItem('rdBack') || ''; } catch {}
    const a = document.querySelector('.mq-read .back');
    if (a && back && back !== location.hash) { a.href = back; a.textContent = /bookmarks/.test(back) ? 'عودة إلى علاماتي' : 'عودة'; }
    return r;
  }
  const m = { surahs: () => listTab('s'), juz: () => listTab('j'), hizb: hizbPage, ayat: ayatPage, tafsir: () => tafsirPage('tafsir'), irab: () => tafsirPage('irab'), riwayat: riwayatPage, pdf: pdfPage, trans: transPage, fadail: soon('فضائل سور القرآن'), topics: soon('مواضيع الآيات') };
  return (m[arg] || hub)();
};
})();
