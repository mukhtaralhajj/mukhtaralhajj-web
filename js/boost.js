/* التحديث البصري على نمط التطبيق + آية اليوم (صورة) + الدعم والتبرع + الإعلانات */
(function () {
const S = () => SITE.support || {};
const okUrl = (u) => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';

/* ---------- آية اليوم كصورة ---------- */
const PAL = [['#1F7A68', '#2B8F7A'], ['#16534A', '#1F7A68'], ['#2C6E8F', '#3E8FB0'], ['#6B4E2E', '#9C7A4A'], ['#3B5B3A', '#5F8A5B'], ['#274B63', '#3F7391'], ['#5B3F6B', '#8362A0']];
async function drawAyah(canvas, text, ref, pal) {
  try { await Promise.all([document.fonts.load('40px UthmanicHafs'), document.fonts.load('600 30px "IBM Plex Sans Arabic"')]); } catch {}
  const W = 1080, H = 1080; canvas.width = W; canvas.height = H;
  const x = canvas.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.08)';
  const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 16; i++) { const a = (Math.PI / 8) * i, rr = i % 2 ? r * 0.62 : r; x.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); } x.closePath(); x.fill(); };
  star(W - 40, 40, 330); star(40, H - 40, 260);
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 4; x.strokeRect(36, 36, W - 72, H - 72);
  x.lineWidth = 1.5; x.strokeRect(56, 56, W - 112, H - 112);
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '600 36px "IBM Plex Sans Arabic",Tajawal,sans-serif'; x.fillText('آية اليوم', W / 2, 130);
  const maxW = W - 240, maxH = 600; let size = 68, lines = [], lh = 0;
  const t = '﴿ ' + text + ' ﴾';
  for (; size >= 26; size -= 2) {
    x.font = `${size}px UthmanicHafs,Amiri,serif`; lh = size * 1.95;
    const words = t.split(/\s+/); lines = []; let cur = '';
    for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (x.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; }
    if (cur) lines.push(cur);
    if (lines.length * lh <= maxH) break;
  }
  x.fillStyle = '#fff';
  const y0 = 540 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
  x.fillStyle = 'rgba(255,255,255,.92)'; x.font = '600 34px "IBM Plex Sans Arabic",Tajawal,sans-serif'; x.fillText(ref, W / 2, 900);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '500 28px "IBM Plex Sans Arabic",Tajawal,sans-serif';
  x.fillText((SITE.general || {}).siteName || 'القارئ مختار الحاج', W / 2, 970);
}
window.renderDaily = async function () {
  const box = $('#dailyBox'); if (!box) return;
  try {
    const [dl, quran] = await Promise.all([data('daily'), data('quran')]);
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
    const [s, a] = dl.ayat[day % dl.ayat.length], hd_ = dl.hadith[day % dl.hadith.length];
    const ayah = quran[s - 1].ayat[a - 1], ref = `سورة ${quran[s - 1].name} • آية ${ad(a)}`;
    box.innerHTML = `<div class="ayah-wrap"><div class="at"><span>✦ آية اليوم</span><a href="#/quran/${s}/${a}" style="color:var(--green);font-size:15px">${esc(ref)} ‹</a></div>
      <canvas id="ayahCv" class="ayah-img" role="img" aria-label="${esc(ayah)}"></canvas>
      <div class="ayah-acts"><button id="ayahDl">⬇ حفظ الصورة</button><button id="ayahSh">↗ مشاركة</button><button id="ayahCp">⧉ نسخ الآية</button></div></div>
      <div class="card dly" style="margin-bottom:22px"><div class="tt">✦ حديث اليوم</div><div class="tx">${esc(SAL(hd_.t))}</div><div class="ft"><span>${esc(hd_.s)}</span>${shareBtn('حديث اليوم', hd_.t, hd_.s)}</div></div>`;
    const cv = $('#ayahCv'); await drawAyah(cv, ayah, ref, PAL[day % PAL.length]);
    const blob = () => new Promise((r) => cv.toBlob(r, 'image/png'));
    $('#ayahDl').onclick = async () => { const b = await blob(); const l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = 'ayah-of-the-day.png'; document.body.appendChild(l); l.click(); l.remove(); toast('تم حفظ الصورة'); };
    $('#ayahSh').onclick = async () => {
      const b = await blob(), f = new File([b], 'ayah.png', { type: 'image/png' });
      try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'آية اليوم' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      $('#ayahDl').click();
    };
    $('#ayahCp').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(`${ayah}\n(${ref})`) : Promise.reject()).then(() => toast('تم النسخ'), () => toast('تعذّر النسخ'));
  } catch {}
};

/* ---------- صفحة الدعم والتبرع ---------- */
const supportDefaults = { title: 'ادعم استمرار هذا العمل', text: 'الموقع والتطبيق مجانيان بالكامل لوجه الله تعالى. إن نفعك ما فيهما فشاركهما صدقةً جارية، ويمكنك دعم استمرارهما وتطويرهما بالتبرع الاختياري.', links: [], accounts: [] };
pages.support = () => {
  const d = { ...supportDefaults, ...S() };
  const links = (d.links || []).filter((l) => okUrl(l.u)).map((l) => `<a href="${esc(okUrl(l.u))}" target="_blank" rel="noopener noreferrer"><span>${esc(l.t || 'تبرّع')}</span><span>‹</span></a>`).join('');
  const accs = (d.accounts || []).filter((a) => a.v).map((a) => `<div class="sp-acc"><span>${esc(a.t || '')}</span><b>${esc(a.v)}</b><button data-copy="${esc(a.v)}">نسخ</button></div>`).join('');
  const url = location.origin + location.pathname, msg = encodeURIComponent(`${(SITE.general || {}).siteName || 'القارئ مختار الحاج'} — المصحف والتلاوات والأذان والأذكار\n${url}`);
  view.innerHTML = hd(d.title, 'صدقة جارية تصل لك أجرها بإذن الله') + wrap(`
    <div class="card"><p style="font-size:18px;line-height:2">${esc(SAL(d.text))}</p>
      ${links || accs ? `<div class="sp-links">${links}${accs}</div>` : '<p style="margin-top:14px;color:var(--muted)">سيتم إضافة وسائل التبرع قريبًا. يمكنك الآن دعمنا بمشاركة الموقع.</p>'}</div>
    <h3 class="kufi" style="margin:26px 0 12px">شارك الموقع (صدقة جارية)</h3>
    <div class="ayah-acts"><a href="https://wa.me/?text=${msg}" target="_blank" rel="noopener noreferrer">واتساب</a><a href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${msg}" target="_blank" rel="noopener noreferrer">تيليجرام</a><a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">فيسبوك</a><button data-copy="${esc(url)}">نسخ الرابط</button></div>
    <p style="margin-top:20px;color:var(--muted);font-size:14px">كما أن الإعلانات الظاهرة في الموقع (إن وُجدت) تساعد في تغطية تكاليف الاستضافة والتطوير.</p>`);
};
pages.privacy = async () => {
  const em = (SITE.contact || {}).email || '';
  let P = { updated: '', sections: [] };
  try { P = await (await fetch('data/privacy.json')).json(); } catch {}
  view.innerHTML = hd('سياسة الخصوصية', 'آخر تحديث: ' + P.updated) + wrap(`<div class="card" style="line-height:2.1">` + P.sections.map((x) => `<h3 class="kufi" style="margin-top:14px">${esc(x.h)}</h3><p>${esc(x.p)}</p>`).join('') +
  `<h3 class="kufi" style="margin-top:14px">تواصل معنا</h3><p>لأي استفسار عن الخصوصية: ${em ? `<a href="mailto:${esc(em)}">${esc(em)}</a>` : 'عبر صفحة «تواصل معنا» في الموقع'}.</p>
  <h3 class="kufi" style="margin-top:14px">إعلانات الموقع</h3><p>قد يعرض الموقع إعلانات Google AdSense وقد تستخدم ملفات تعريف الارتباط. يمكنك إدارتها من إعدادات إعلانات Google.</p></div>`);
};
(() => { const st = document.createElement('style'); st.textContent = '.promo-banner{display:block;margin:0 auto 22px;max-width:1200px;text-decoration:none;border-radius:16px;overflow:hidden;border:1px solid rgba(0,0,0,.12);background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.08)}.promo-banner small{display:block;padding:4px 14px;font-size:12px;color:#777;background:#fafafa}.promo-banner img{display:block;width:100%;height:auto}'; document.head.appendChild(st); })();
/* بانر الدعم في الرئيسية */
const promoHtml = (pr) => {
  return `${okUrl(pr.url) ? (pr.img && pr.layout !== 'card'
    ? `<a class="promo-banner" href="${esc(okUrl(pr.url))}" target="_blank" rel="sponsored noopener noreferrer" aria-label="${esc(pr.title || 'إعلان برعاية')}"><small>إعلان برعاية</small><img src="${esc(pr.img)}" alt="${esc(pr.title || 'إعلان')}" loading="lazy"></a>`
    : `<a class="promo" href="${esc(okUrl(pr.url))}" target="_blank" rel="sponsored noopener noreferrer">${okUrl(pr.img) || /^img\//.test(pr.img || '') ? `<img src="${esc(pr.img)}" alt="">` : ''}<div><small>إعلان برعاية</small><h3>${esc(pr.title || '')}</h3><p>${esc(pr.text || '')}</p></div></a>`) : ''}`;
};
const oldHome = pages.home;
pages.home = async function () {
  await oldHome.apply(this, arguments);
  const d = { ...supportDefaults, ...S() };
  const host = $('#dailyBox'); if (!host) return;
  const pr = SITE.promo || {};
  const feat = view.querySelector('section.block'); const ph = promoHtml(pr); if (feat && ph.trim()) feat.insertAdjacentHTML('beforebegin', `<div class="container" style="padding-top:18px">${ph}</div>`);
  host.insertAdjacentHTML('afterend', `<div class="support-banner"><div class="sb-t"><h3 class="kufi">❤ ${esc(d.title)}</h3><p>تبرّع أو شارك الموقع صدقةً جارية</p></div><a class="btn" href="#/support">ادعم الآن</a></div>`);
};

/* ---------- إعلانات Google AdSense (تُفعَّل من لوحة التحكم) ---------- */
let adsLoaded = false;
function adsInit() {
  const A = SITE.ads || {};
  if (!/^ca-pub-\d{10,20}$/.test(A.client || '')) return;
  if (!adsLoaded) { adsLoaded = true; const sc = document.createElement('script'); sc.async = true; sc.crossOrigin = 'anonymous'; sc.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${A.client}`; document.head.appendChild(sc); }
}
function placeAds() {
  const A = SITE.ads || {};
  if (!/^ca-pub-\d{10,20}$/.test(A.client || '') || A.enabled === false) return;
  const slot = /^\d{6,}$/.test(A.slot || '') ? A.slot : '';
  const v = $('#view'); if (!v || v.querySelector('.ad-slot')) return;
  const r = (location.hash.replace(/^#\//, '').split('/')[0]) || 'home';
  if (['audio', 'support', 'contact', 'suggest'].includes(r)) return;
  const mk = () => { const d = document.createElement('div'); d.className = 'ad-slot'; d.innerHTML = `<small>إعلان</small><ins class="adsbygoogle" style="display:block" data-ad-client="${A.client}" ${slot ? `data-ad-slot="${slot}"` : ''} data-ad-format="auto" data-full-width-responsive="true"></ins>`; return d; };
  const a = mk(); v.appendChild(a); /* إعلان واحد فقط في أسفل كل صفحة (بما فيها الرئيسية) */
  try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
}
adsInit();
const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(() => { adsInit(); placeAds(); }, 600); });
mo.observe(document.getElementById('view'), { childList: true });
/* رابط الدعم في القائمة الجانبية والتذييل */
const ft = document.querySelector('footer .container div:last-child');
if (ft) ft.insertAdjacentHTML('beforeend', '<br><a href="#/support" style="color:#CFEFE4;font-weight:700">❤ ادعم الموقع</a> • <a href="#/privacy" style="color:#CFEFE4">سياسة الخصوصية</a>');
})();
