/* أقسام ومميزات إضافية — المكتبة الإسلامية، الأدوات، ركن القارئ */
const NORM = (s) => QSTRIP(String(s)).replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0600-\u06FFa-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim();
const fmtDate = (iso, o) => { try { return new Date(iso + 'T12:00:00').toLocaleDateString('ar-EG', o || { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); } catch { return iso; } };
const ytIdOf = (u) => ((u || '').match(/[?&]v=([\w-]{11})/) || (u || '').match(/youtu\.be\/([\w-]{11})/) || [])[1];
const wrap = (inner, extra = '') => `<div class="container" style="padding:30px 0;${extra}">${inner}</div>`;
const hubGrid = (items) => `<div class="grid g3">${items.map(([r, i, t, p]) => `<a class="card feature" href="#/${r}"><div class="ic">${i}</div><h3 class="kufi">${t}</h3><p>${SAL(p)}</p></a>`).join('')}</div>`;

/* ---------- مشاركة كصورة ---------- */
async function shareCard({ title, text, source, quran }) {
  try { await Promise.all([document.fonts.load('40px UthmanicHafs'), document.fonts.load('700 40px Tajawal'), document.fonts.load('40px "Reem Kufi"')]); } catch {}
  const W = 1080, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0E3324'); g.addColorStop(1, '#1F5A3D');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#D9B45B'; x.lineWidth = 6; x.strokeRect(34, 34, W - 68, H - 68);
  x.lineWidth = 2; x.strokeRect(54, 54, W - 108, H - 108);
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#E6C777'; x.font = '700 40px "Reem Kufi",Tajawal,sans-serif'; x.fillText(title || '', W / 2, 130);
  x.fillText('✦', W / 2, 188);
  const fam = quran ? 'UthmanicHafs,Amiri,serif' : 'Tajawal,sans-serif';
  const maxW = W - 220, maxH = 560;
  let size = quran ? 62 : 54, lines = [], lh = 0;
  for (; size >= 24; size -= 2) {
    x.font = `${quran ? 400 : 500} ${size}px ${fam}`; lh = size * (quran ? 1.9 : 1.75);
    const words = String(text).split(/\s+/); lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    if (lines.length * lh <= maxH) break;
  }
  x.fillStyle = '#F8F3E3';
  const y0 = 545 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
  x.fillStyle = '#D9B45B'; x.font = '700 34px Tajawal,sans-serif';
  if (source) x.fillText(String(source).slice(0, 70), W / 2, 880);
  x.fillStyle = '#E6C777'; x.font = '700 36px "Reem Kufi",Tajawal,sans-serif';
  x.fillText((SITE.general || {}).siteName || 'القارئ مختار الحاج', W / 2, 960);
  x.font = '26px Tajawal,sans-serif'; x.fillStyle = 'rgba(248,243,227,.7)';
  x.fillText(location.host || '', W / 2, 1005);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'mukhtar-alhaj.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: title || '' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mukhtar-alhaj.png'; document.body.appendChild(a); a.click(); a.remove();
  toast('تم تجهيز الصورة وحفظها على جهازك');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-share]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const d = b.dataset; toast('جارٍ تجهيز الصورة…');
  shareCard({ title: SAL(d.ti || ''), text: SAL(d.st || ''), source: SAL(d.src || ''), quran: !!d.q });
}, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const t = b.dataset.copy;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('تم النسخ'), () => toast('تعذّر النسخ'));
}, true);
const shareBtn = (ti, st, src, q) => `<button class="shr" data-share data-ti="${esc(ti)}" data-st="${esc(st)}" data-src="${esc(src || '')}"${q ? ' data-q="1"' : ''}>🖼 مشاركة</button>`;

/* ---------- آية اليوم وحديث اليوم (الرئيسية) ---------- */
async function renderDaily() {
  const box = $('#dailyBox'); if (!box) return;
  try {
    const [dl, quran] = await Promise.all([data('daily'), data('quran')]);
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
    const [s, a] = dl.ayat[day % dl.ayat.length], hd_ = dl.hadith[day % dl.hadith.length];
    const ayah = quran[s - 1].ayat[a - 1];
    box.innerHTML = `<div class="grid g2 daily">
      <div class="card dly"><div class="tt">✦ آية اليوم</div><div class="tx quran-font">${esc(ayah)}</div><div class="ft"><a href="#/quran/${s}/${a}">سورة ${esc(quran[s - 1].name)} • آية ${ad(a)}</a>${shareBtn('آية اليوم', ayah, `سورة ${quran[s - 1].name} • آية ${ad(a)}`, true)}</div></div>
      <div class="card dly"><div class="tt">✦ حديث اليوم</div><div class="tx">${esc(hd_.t)}</div><div class="ft"><span>${esc(hd_.s)}</span>${shareBtn('حديث اليوم', hd_.t, hd_.s)}</div></div></div>`;
  } catch {}
}

/* ---------- مراكز الأقسام ---------- */
pages.library = () => {
  view.innerHTML = hd('المكتبة الإسلامية', 'علوم وأدوات تنفعك في دينك ودنياك') + wrap(`
    ${secTitle('علوم ومعارف', '')}${hubGrid([
    ['asma', '✨', 'أسماء الله الحسنى', 'الأسماء التسعة والتسعون ومعانيها.'],
    ['arbaeen', '📜', 'الأربعون النووية', 'أحاديث جامعة مشكولة مع المصدر والفائدة.'],
    ['prophets', '🕊️', 'قصص الأنبياء', 'قصص موجزة مع مواضعها في القرآن والعبرة.'],
    ['seerah', '🕌', 'السيرة النبوية', 'خط زمني لأهم أحداث حياة النبي ﷺ.'],
    ['fiqh', '⚖️', 'أحكام وفتاوى مختصرة', 'سؤال وجواب في الطهارة والصلاة والصيام والزكاة والحج.']])}
    <div style="height:30px"></div>${secTitle('أدوات', '')}${hubGrid([
    ['calendar', '🌙', 'التقويم الهجري', 'تاريخ اليوم والمناسبات الإسلامية.'],
    ['zakat', '🧮', 'حاسبة الزكاة', 'احسب زكاة مالك بخطوات بسيطة.'],
    ['khatma', '🗓️', 'ختمة القرآن', 'قسّم ورد ختمتك وتابع تقدمك.'],
    ['bookmarks', '🔖', 'علاماتي', 'آيات وضعت عليها علامة وآخر موضع قراءة.'],
    ['search', '🔍', 'بحث في الموقع', 'ابحث في القرآن والأذكار وكل الأقسام.'],
    ['prayer', '🕋', 'الصلاة والقبلة', 'أوقات الصلاة واتجاه القبلة وتنبيه الأذان.']])}`);
};
pages.corner = () => {
  view.innerHTML = hd(esc((SITE.nav || {}).corner || 'ركن القارئ'), 'كل ما يخص القارئ مختار الحاج') + wrap(hubGrid([
    ['selected', '🎧', 'تلاوات مختارة', 'مقاطع منتقاة من تلاوات القارئ.'],
    ['events', '📅', 'المناسبات والأمسيات', 'مواعيد الأمسيات والمحاضرات القادمة.'],
    ['news', '📰', 'أخبار القارئ', 'آخر المستجدات والإعلانات.'],
    ['lectures', '🎓', 'الدروس والخطب', 'مكتبة مرتّبة من الدروس والخطب والمحاضرات.'],
    ['gallery', '🖼️', 'صور القارئ', 'معرض صور القارئ.'],
    ['about', '👤', 'عن القارئ', 'نبذة عن القارئ مختار الحاج.'],
    ['contact', '✉️', 'تواصل معنا', 'راسلنا مباشرة.'],
    ['suggest', '💡', 'اقترح علينا', 'اقتراحاتك تهمنا.'],
    ['faq', '❓', 'الأسئلة الشائعة', 'إجابات عن أكثر الأسئلة تكرارًا.']]));
};

/* ---------- أسماء الله الحسنى ---------- */
pages.asma = async () => {
  const d = await data('asma');
  view.innerHTML = hd('أسماء الله الحسنى', 'قال النبي ﷺ: «إِنَّ لِلَّهِ تِسْعَةً وَتِسْعِينَ اسْمًا، مَنْ أَحْصَاهَا دَخَلَ الْجَنَّةَ»') + wrap(`
    <div class="card dua-card" style="margin-bottom:22px"><div class="tt">الاسم الأعظم الجامع</div><div class="tx quran-font" style="font-size:44px">${esc(d.allah.name)}</div><p style="margin-top:8px">${esc(d.allah.text)}</p></div>
    <input id="aq" class="search-in" type="search" placeholder="ابحث في الأسماء ومعانيها…" autocomplete="off">
    <div class="asma-grid" id="ag">${d.names.map((n, i) => `<div class="card asma-c" data-s="${esc(NORM(n.n + ' ' + n.t))}"><span class="no">${ad(i + 1)}</span><div class="nm quran-font">${esc(n.n)}</div><p>${esc(n.t)}</p>${shareBtn('من أسماء الله الحسنى', n.n + ' — ' + n.t, 'الاسم ' + ad(i + 1) + ' من ٩٩')}</div>`).join('')}</div>`);
  $('#aq').oninput = (e) => { const k = NORM(e.target.value); document.querySelectorAll('.asma-c').forEach((c) => (c.hidden = !!k && !c.dataset.s.includes(k))); };
};

/* ---------- الأربعون النووية ---------- */
pages.arbaeen = async (arg) => {
  const d = await data('arbaeen'); const n = Number(arg);
  const h = d[n - 1];
  if (!h) {
    view.innerHTML = hd('الأربعون النووية', 'للإمام يحيى بن شرف النووي رحمه الله — اثنان وأربعون حديثًا') + `<div class="mq"><div class="mq-sub" style="padding-top:14px"><input id="hq" type="search" placeholder="ابحث في الأحاديث…" autocomplete="off"></div>
      <div class="mq-list">${d.map((x) => `<a class="mq-row ad-row" href="#/arbaeen/${x.no}" data-s="${esc(NORM(x.title + ' ' + x.text))}"><span class="star ad-no"><i>${ad(x.no)}</i></span><span class="nm two">${esc(x.title)}</span><span class="info"><em>${esc(x.source.split('،')[0].split(' وقال')[0])}</em></span></a>`).join('')}<div class="mq-empty" id="he" hidden>لا توجد نتائج</div></div></div>`;
    $('#hq').oninput = (e) => { const k = NORM(e.target.value); let any = false; document.querySelectorAll('.ad-row').forEach((r) => { const m = !k || r.dataset.s.includes(k); r.hidden = !m; if (m) any = true; }); $('#he').hidden = any; };
    return;
  }
  const clean = h.text.replace(/\s+/g, ' ');
  view.innerHTML = hd(`الحديث ${ad(h.no)}`, esc(h.title)) + wrap(`
    <p style="margin-bottom:16px"><a class="pill" href="#/arbaeen">☰ فهرس الأربعين</a></p>
    <div class="card hadith-c"><div class="nr">${esc(h.narrator)}</div><div class="htx">${esc(clean)}</div><div class="src">${esc(h.source)}</div>
      <div class="fa"><b>الفائدة:</b> ${esc(h.benefit)}</div>
      <div class="acts">${shareBtn('الأربعون النووية — الحديث ' + ad(h.no), (clean.match(/«[^»]+»/g) || [clean]).join(' ').slice(0, 420), h.source)}<button class="shr" data-copy="${esc(h.narrator + ' ' + clean + ' — ' + h.source)}">⧉ نسخ</button></div></div>
    <div class="mq-nav" style="margin-top:26px">${n < d.length ? `<a href="#/arbaeen/${n + 1}">← ${esc(d[n].title)}</a>` : '<span></span>'}${n > 1 ? `<a href="#/arbaeen/${n - 1}">${esc(d[n - 2].title)} →</a>` : '<span></span>'}</div>`);
};

/* ---------- قصص الأنبياء ---------- */
pages.prophets = async () => {
  const d = await data('prophets');
  view.innerHTML = hd('قصص الأنبياء', 'عبر وعظات من قصص الأنبياء والمرسلين عليهم السلام') + wrap(`<div class="acc">${d.map((p, i) => `<details class="card acc-i"${i === 0 ? ' open' : ''}><summary><span class="kufi">${esc(p.name)}</span></summary>
    <div class="ref">📖 ${esc(p.ref)}</div><p class="story">${esc(p.story)}</p><div class="les"><b>العبرة:</b> ${esc(p.lesson)}</div>${shareBtn(p.name, p.story.slice(0, 300) + (p.story.length > 300 ? '…' : ''), p.ref)}</details>`).join('')}</div>
    <p class="note">القصص مختصرة بتصرف، وللتفصيل راجع المواضع المذكورة من القرآن الكريم وكتب التفسير والسيرة.</p>`);
};

/* ---------- السيرة النبوية ---------- */
pages.seerah = async () => {
  const d = await data('seerah');
  view.innerHTML = hd('السيرة النبوية', 'أهم محطات حياة النبي محمد ﷺ') + wrap(`<div class="tl">${d.map((e) => `<div class="tl-i"><span class="dot"></span><div class="card"><div class="w">${esc(e.when)}</div><h3 class="kufi">${esc(e.title)}</h3><p>${esc(e.text)}</p></div></div>`).join('')}</div>`);
};

/* ---------- أحكام وفتاوى مختصرة ---------- */
pages.fiqh = async () => {
  const d = await data('fiqh'); const cats = ['الكل', ...new Set(d.map((x) => x.cat))]; let cat = 'الكل';
  view.innerHTML = hd('أحكام وفتاوى مختصرة', 'مسائل ميسّرة في العبادات بأسلوب السؤال والجواب') + wrap(`
    <div class="chips" id="fc">${cats.map((c) => `<button class="pill" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <input id="fq" class="search-in" type="search" placeholder="ابحث في المسائل…" autocomplete="off">
    <div class="acc" id="fl"></div>
    <p class="note">هذه إجابات مختصرة للتعليم والتذكير، وليست فتوى شخصية. وللمسائل الخاصة والنوازل اسأل أهل العلم الثقات في بلدك.</p>`);
  const draw = () => {
    document.querySelectorAll('#fc .pill').forEach((b) => b.classList.toggle('on', b.dataset.c === cat));
    const k = NORM($('#fq').value);
    const l = d.filter((x) => (cat === 'الكل' || x.cat === cat) && (!k || NORM(x.q + ' ' + x.a).includes(k)));
    $('#fl').innerHTML = l.map((x) => `<details class="card acc-i"><summary>${esc(x.q)}<small>${esc(x.cat)}</small></summary><p class="story">${esc(x.a)}</p></details>`).join('') || '<p class="mq-empty">لا توجد نتائج</p>';
  };
  $('#fc').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; draw(); } };
  $('#fq').oninput = draw; draw();
};

/* ---------- التقويم الهجري ---------- */
pages.calendar = async (arg) => {
  const dl = await data('daily'); const off = Number(arg) || 0;
  const noon = (d) => { const t = new Date(d); t.setHours(12, 0, 0, 0); return t; };
  const today = noon(new Date()), h0 = hijri(today);
  if (!h0) { view.innerHTML = hd('التقويم الهجري') + wrap('<p class="mq-empty">متصفحك لا يدعم التقويم الهجري.</p>'); return; }
  let first = new Date(today); first.setDate(first.getDate() - (h0.d - 1));
  for (let i = 0; i < Math.abs(off); i++) {
    if (off > 0) { const t = new Date(first); t.setDate(t.getDate() + 27); let g = 0; while (hijri(t).d !== 1 && g++ < 6) t.setDate(t.getDate() + 1); first = t; }
    else { const t = new Date(first); t.setDate(t.getDate() - 1); first = new Date(t); first.setDate(first.getDate() - (hijri(t).d - 1)); }
  }
  const hf = hijri(first), days = [];
  for (let t = new Date(first), g = 0; hijri(t).m === hf.m && g < 31; t.setDate(t.getDate() + 1), g++) days.push(new Date(t));
  const occ = (m, d) => dl.occasions.filter((o) => o.m === m && o.d === d);
  const cells = Array(first.getDay()).fill('<span></span>').concat(days.map((g) => {
    const h = hijri(g), o = occ(h.m, h.d), isT = +g === +today, white = h.d >= 13 && h.d <= 15;
    return `<div class="cd${isT ? ' today' : ''}${o.length ? ' occ' : ''}${white ? ' white' : ''}" title="${esc(o.map((x) => x.t).join(' • '))}"><b>${ad(h.d)}</b><small>${ad(g.getDate())}/${ad(g.getMonth() + 1)}</small></div>`;
  }));
  // المناسبات القادمة خلال سنة
  const up = []; for (let i = 0, t = new Date(today); i < 400 && up.length < 8; i++, t.setDate(t.getDate() + 1)) { const h = hijri(t); occ(h.m, h.d).forEach((o) => up.push([new Date(t), o])); }
  const dayDiff = (g) => Math.round((g - today) / 864e5);
  view.innerHTML = hd('التقويم الهجري', `اليوم: ${WD[today.getDay()]} ${ad(h0.d)} ${h0.name} ${ad(h0.y)} هـ — ${today.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })} م`) + wrap(`
    <div class="cal-nav"><a class="pill" href="#/calendar/${off - 1}">→ الشهر السابق</a><b class="kufi">${hf.name} ${ad(hf.y)} هـ</b><a class="pill" href="#/calendar/${off + 1}">الشهر التالي ←</a></div>
    <div class="card"><div class="cal-g">${WD.map((w) => `<i>${w}</i>`).join('')}${cells.join('')}</div>
      <p class="note" style="margin-top:12px"><span class="lg today"></span> اليوم &nbsp; <span class="lg occ"></span> مناسبة &nbsp; <span class="lg white"></span> الأيام البيض (يُستحب صيامها)</p></div>
    ${off ? `<p style="text-align:center;margin-top:12px"><a class="pill" href="#/calendar">⌂ الشهر الحالي</a></p>` : ''}
    <div style="height:26px"></div>${secTitle('المناسبات القادمة', '')}
    <div class="grid g2">${up.map(([g, o]) => { const n = dayDiff(g); return `<div class="card occ-c"><b>${esc(o.t)}</b><p>${esc(o.n)}</p><small>${ad(o.d)} ${HM[o.m - 1]} • ${g.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })} م • ${n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : `بعد ${ad(n)} يومًا`}</small></div>`; }).join('')}</div>
    <p class="note">التاريخ الهجري محسوب بتقويم أم القرى، وقد يختلف يومًا عن رؤية الهلال في بلدك.</p>`);
};

/* ---------- حاسبة الزكاة ---------- */
pages.zakat = () => {
  const sv = store.get('zk', { cur: 'جنيه', gp: '', sp: '' });
  const f = (id, l, h, v = '') => `<div class="field"><label for="${id}">${l}</label><input id="${id}" type="text" inputmode="decimal" dir="ltr" value="${esc(v)}" ${h ? `placeholder="${esc(h)}"` : ''}></div>`;
  view.innerHTML = hd('حاسبة الزكاة', 'زكاة المال: ربع العُشر (٢٫٥٪) إن بلغ النصاب وحال عليه الحول') + wrap(`
    <div class="card zk"><div class="grid g2">
      <div class="field"><label for="zc">اسم العملة</label><input id="zc" type="text" value="${esc(sv.cur)}"></div><div></div>
      ${f('zgp', 'سعر جرام الذهب عيار ٢٤ اليوم', 'مثال: 4000', sv.gp)}${f('zsp', 'سعر جرام الفضة اليوم (اختياري)', 'مثال: 50', sv.sp)}
      ${f('z1', 'النقود (في اليد والبنك)', '٠')}${f('z2', 'الذهب والفضة المدّخرة (بالجرام عيار ٢٤)', '٠')}
      ${f('z3', 'قيمة عروض التجارة (بضاعة للبيع)', '٠')}${f('z4', 'ديون لك على الناس (مرجوّة السداد)', '٠')}
      ${f('z5', 'ديون عليك حالّة (مستحقة الآن)', '٠')}<div></div></div>
      <button class="btn btn-gold" id="zgo" style="margin-top:14px">احسب الزكاة</button>
      <div id="zr" class="zr"></div></div>
    <p class="note">الأوراق النقدية تُقاس بنصاب الذهب (٨٥ جرامًا) وهو الأحوط للفقراء. اخرج الزكاة إذا مرّت سنة هجرية كاملة على بلوغ النصاب. لا زكاة في ما تحتاجه من بيتك وسيارتك وأثاثك للاستعمال الشخصي. احسب الذهب عيار ٢٤ أو حوّل العيارات الأخرى (عيار ٢١ ≈ ٠٫٨٧٥ من ٢٤).</p>`);
  const num = (id) => parseFloat(String($('#' + id).value).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,،]/g, '')) || 0;
  $('#zgo').onclick = () => {
    const cur = $('#zc').value.trim() || 'جنيه', gp = num('zgp'), sp = num('zsp');
    store.set('zk', { cur, gp: gp || '', sp: sp || '' });
    if (!gp) { $('#zr').innerHTML = '<p class="warn">أدخل سعر جرام الذهب اليوم لنحسب النصاب.</p>'; return; }
    const gold = num('z2') * gp, wealth = num('z1') + gold + num('z3') + num('z4') - num('z5');
    const nisab = 85 * gp, ok = wealth >= nisab, zk = ok ? wealth * 0.025 : 0;
    const nf = (n) => ad(n.toLocaleString('en-US', { maximumFractionDigits: 2 }));
    $('#zr').innerHTML = `<div class="zrow"><span>صافي المال الخاضع للزكاة</span><b>${nf(wealth)} ${esc(cur)}</b></div>
      <div class="zrow"><span>النصاب (٨٥ جرام ذهب)</span><b>${nf(nisab)} ${esc(cur)}</b></div>
      ${sp ? `<div class="zrow"><span>نصاب الفضة (٥٩٥ جرام) للمقارنة</span><b>${nf(595 * sp)} ${esc(cur)}</b></div>` : ''}
      <div class="zfin ${ok ? 'yes' : ''}">${ok ? `زكاتك الواجبة: <b>${nf(zk)} ${esc(cur)}</b>` : 'لم يبلغ مالك النصاب، فلا زكاة عليك الآن.'}</div>`;
  };
};

/* ---------- ختمة القرآن ---------- */
pages.khatma = () => {
  const TOTAL = 604;
  let st = store.get('khatma', null);
  const draw = () => {
    if (!st) {
      view.innerHTML = hd('ختمة القرآن', 'حدّد مدة ختمتك ونقسّم لك الورد اليومي') + wrap(`<div class="card"><p style="margin-bottom:12px">في كم يومًا تريد أن تختم القرآن؟</p>
        <div class="chips">${[[30, 'شهر'], [60, 'شهران'], [15, 'نصف شهر'], [10, '١٠ أيام'], [7, 'أسبوع']].map(([n, t]) => `<button class="pill" data-d="${n}">${t} (${ad(n)} يومًا)</button>`).join('')}</div>
        <div class="field" style="margin-top:14px"><label for="kd">أو اكتب عدد الأيام</label><input id="kd" type="number" min="3" max="365" dir="ltr" placeholder="مثال: 45"></div>
        <button class="btn btn-gold" id="ks">ابدأ الختمة</button></div>`);
      const start = (n) => { if (n < 3 || n > 365) return toast('اكتب عددًا من ٣ إلى ٣٦٥'); st = { days: n, start: new Date().toISOString().slice(0, 10), done: [] }; store.set('khatma', st); draw(); };
      document.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => start(Number(b.dataset.d))));
      $('#ks').onclick = () => start(parseInt($('#kd').value, 10) || 0);
      return;
    }
    const pg = (i) => [Math.round((i * TOTAL) / st.days) + 1, Math.round(((i + 1) * TOTAL) / st.days)];
    const dayNo = Math.min(st.days, Math.max(1, Math.floor((Date.now() - new Date(st.start + 'T00:00:00')) / 864e5) + 1));
    const done = st.done.length, pct = Math.round((done / st.days) * 100);
    const [a, b] = pg(dayNo - 1);
    const jj = a < 22 ? 1 : Math.floor((a - 2) / 20) + 1;
    view.innerHTML = hd('ختمة القرآن', `ختمة في ${ad(st.days)} يومًا • بدأتها ${fmtDate(st.start, { day: 'numeric', month: 'long' })}`) + wrap(`
      <div class="card kh-today"><div class="tt">وِرد اليوم (اليوم ${ad(dayNo)} من ${ad(st.days)})</div>
        <div class="big">من صفحة ${ad(a)} إلى صفحة ${ad(b)}</div><p>تقريبًا ${ad(b - a + 1)} صفحة • تبدأ في الجزء ${ad(jj)}</p>
        <a class="btn btn-gold" href="#/quran/${QJUZ[jj - 1][0]}/${QJUZ[jj - 1][1]}">ابدأ القراءة من الجزء ${ad(jj)}</a></div>
      <div class="card" style="margin-top:18px"><div class="kh-bar"><i style="width:${pct}%"></i></div><p style="text-align:center;margin-top:8px">أنجزت ${ad(done)} من ${ad(st.days)} يومًا (${ad(pct)}٪)</p>
        <div class="kh-days">${Array.from({ length: st.days }, (_, i) => `<button class="kd${st.done.includes(i + 1) ? ' on' : ''}${i + 1 === dayNo ? ' now' : ''}" data-k="${i + 1}" title="الصفحات ${pg(i).join('–')}">${ad(i + 1)}</button>`).join('')}</div>
        <p class="note">اضغط على رقم اليوم لتعليمه كمُنجَز.</p></div>
      <p style="text-align:center;margin-top:16px"><button class="pill" id="kr">إعادة ضبط الختمة</button></p>`);
    document.querySelectorAll('[data-k]').forEach((x) => (x.onclick = () => { const n = Number(x.dataset.k); st.done = st.done.includes(n) ? st.done.filter((v) => v !== n) : [...st.done, n]; store.set('khatma', st); draw(); if (st.done.length === st.days) toast('تقبّل الله منك، ختمتَ القرآن 🌿'); }));
    $('#kr').onclick = () => { if (confirm('هل تريد حذف الختمة الحالية والبدء من جديد؟')) { st = null; try { localStorage.removeItem('khatma'); } catch {} draw(); } };
  };
  draw();
};

/* ---------- العلامات المرجعية وآخر قراءة ---------- */
const bmGet = () => store.get('bm', []);
function ayahBar(s, n) {
  let bar = $('#ayact'); if (!bar) { bar = document.createElement('div'); bar.id = 'ayact'; bar.className = 'ayact'; document.body.appendChild(bar); }
  if (!n) { bar.classList.remove('show'); return; }
  store.set('last', { s: s.id, a: n });
  const has = () => bmGet().some((b) => b.s === s.id && b.a === n);
  const paint = () => {
    bar.innerHTML = `<span>${esc(s.name)} • ${ad(n)}</span><button data-a="bm">${has() ? '🔖 إزالة العلامة' : '🔖 علامة'}</button><button data-a="img">🖼 صورة</button><button data-a="cp">⧉ نسخ</button><button data-a="x" aria-label="إغلاق">✕</button>`;
  };
  paint(); bar.classList.add('show');
  bar.onclick = (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const t = s.ayat[n - 1], src = `سورة ${s.name} • آية ${ad(n)}`;
    if (b.dataset.a === 'bm') { let l = bmGet(); if (has()) l = l.filter((x) => !(x.s === s.id && x.a === n)); else l.push({ s: s.id, a: n, t: Date.now() }); store.set('bm', l); paint(); toast(has() ? 'تمت إضافة العلامة' : 'أُزيلت العلامة'); }
    else if (b.dataset.a === 'img') shareCard({ title: 'من القرآن الكريم', text: t, source: src, quran: true });
    else if (b.dataset.a === 'cp') (navigator.clipboard ? navigator.clipboard.writeText(`${t} ﴿${src}﴾`) : Promise.reject()).then(() => toast('تم النسخ'), () => toast('تعذّر النسخ'));
    else { document.querySelectorAll('.mq-read .a.sel').forEach((x) => x.classList.remove('sel')); bar.classList.remove('show'); }
  };
}
addEventListener('hashchange', () => { const b = $('#ayact'); if (b) b.classList.remove('show'); });
const _quranPage = pages.quran;
pages.quran = async (a, b) => {
  await _quranPage(a, b);
  if (a) return;
  const l = store.get('last', null), q = await data('quran'), n = bmGet().length;
  const bar = $('.mq-bar'); if (!bar) return;
  const row = document.createElement('div'); row.className = 'resume';
  row.innerHTML = `${l && q[l.s - 1] ? `<a class="pill" href="#/quran/${l.s}/${l.a}">📖 متابعة القراءة: سورة ${esc(q[l.s - 1].name)} • آية ${ad(l.a)}</a>` : ''}<a class="pill" href="#/bookmarks">🔖 علاماتي${n ? ` (${ad(n)})` : ''}</a><a class="pill" href="#/search">🔍 بحث في المصحف</a>`;
  bar.after(row);
};
pages.bookmarks = async () => {
  const q = await data('quran'), l = bmGet().sort((a, b) => b.t - a.t), last = store.get('last', null);
  view.innerHTML = hd('علاماتي', 'الآيات التي وضعت عليها علامة وآخر موضع قراءة') + wrap(`
    ${last && q[last.s - 1] ? `<div class="card" style="margin-bottom:18px"><b>آخر موضع قراءة:</b> <a class="pill" href="#/quran/${last.s}/${last.a}">سورة ${esc(q[last.s - 1].name)} • آية ${ad(last.a)}</a></div>` : ''}
    ${l.length ? l.map((b) => `<div class="card bm-c"><a href="#/quran/${b.s}/${b.a}"><div class="quran-font">${esc(q[b.s - 1].ayat[b.a - 1])}</div><small>سورة ${esc(q[b.s - 1].name)} • آية ${ad(b.a)}</small></a><button class="pill" data-rm="${b.s}:${b.a}">حذف</button></div>`).join('') : '<p class="mq-empty">لا توجد علامات بعد. افتح أي سورة، واضغط على آية، ثم اختر «علامة».</p>'}`);
  view.onclick = (e) => { const r = e.target.closest('[data-rm]'); if (!r) return; const [s, a] = r.dataset.rm.split(':').map(Number); store.set('bm', bmGet().filter((x) => !(x.s === s && x.a === a))); pages.bookmarks(); };
};

/* ---------- البحث في الموقع ---------- */
pages.search = async (arg) => {
  view.innerHTML = hd('البحث في الموقع', 'القرآن • الأذكار • أسماء الله • الأربعون • الأحكام • الأسئلة') + wrap(`<input id="gq" class="search-in" type="search" placeholder="اكتب كلمة للبحث…" autocomplete="off" value="${esc(decodeURIComponent(arg || ''))}"><div id="gr"></div>`);
  const [quran, adh, asma, arb, fiqh, proph] = await Promise.all(['quran', 'adhkar', 'asma', 'arbaeen', 'fiqh', 'prophets'].map(data));
  const qn = quran.map((s) => s.ayat.map(NORM)); const adn = adh.flatMap((c) => c.items.map((it, i) => ({ c, it, i, n: NORM((it.text || '') + ' ' + (it.title || '') + ' ' + c.title) })));
  const sec = (t, items) => (items.length ? `<h3 class="kufi sr-h">${t}</h3>${items.join('')}` : '');
  const run = () => {
    const k = NORM($('#gq').value);
    if (k.length < 2) { $('#gr').innerHTML = '<p class="mq-empty">اكتب حرفين على الأقل</p>'; return; }
    const qr = []; for (let s = 0; s < 114 && qr.length < 40; s++) qn[s].forEach((t, a) => { if (qr.length < 40 && t.includes(k)) qr.push(`<a class="card sr" href="#/quran/${s + 1}/${a + 1}"><div class="quran-font">${esc(quran[s].ayat[a])}</div><small>سورة ${esc(quran[s].name)} • آية ${ad(a + 1)}</small></a>`); });
    const ar = adn.filter((x) => x.n.includes(k)).slice(0, 25).map((x) => `<a class="card sr" href="#/adhkar/${x.c.id}"><div>${esc((x.it.text || (x.it.ref ? 'آيات من القرآن' : '')).slice(0, 160))}</div><small>${esc(x.c.title)}</small></a>`);
    const as = asma.names.filter((n) => NORM(n.n + ' ' + n.t).includes(k)).map((n) => `<a class="card sr" href="#/asma"><b>${esc(n.n)}</b><div>${esc(n.t)}</div></a>`);
    const hs = arb.filter((h) => NORM(h.title + ' ' + h.text).includes(k)).map((h) => `<a class="card sr" href="#/arbaeen/${h.no}"><b>الحديث ${ad(h.no)}: ${esc(h.title)}</b></a>`);
    const fs = fiqh.filter((x) => NORM(x.q + ' ' + x.a).includes(k)).map((x) => `<a class="card sr" href="#/fiqh"><b>${esc(x.q)}</b><small>${esc(x.cat)}</small></a>`);
    const ps = proph.filter((x) => NORM(x.name + ' ' + x.story).includes(k)).map((x) => `<a class="card sr" href="#/prophets"><b>${esc(x.name)}</b></a>`);
    const fq = (SITE.faq || []).filter((x) => NORM(x.q + ' ' + x.a).includes(k)).map((x) => `<a class="card sr" href="#/faq"><b>${esc(x.q)}</b></a>`);
    const out = sec('القرآن الكريم', qr) + sec('الأذكار', ar) + sec('أسماء الله الحسنى', as) + sec('الأربعون النووية', hs) + sec('الأحكام', fs) + sec('قصص الأنبياء', ps) + sec('الأسئلة الشائعة', fq);
    $('#gr').innerHTML = out || '<p class="mq-empty">لا توجد نتائج</p>';
  };
  let tm; $('#gq').oninput = () => { clearTimeout(tm); tm = setTimeout(run, 250); }; if ($('#gq').value) run(); $('#gq').focus();
};

/* ---------- ركن القارئ ---------- */
const ytCard = (v, i, pre) => { const id = ytIdOf(v.url); return `<div class="card vcard" data-v="${id}"><div class="vthumb"><img loading="lazy" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><i>▶</i></div><div class="vt" id="${pre}-${id}">${esc(v.title || (store.get('ytTitles', {})[id]) || 'تلاوة بصوت القارئ مختار الحاج')}</div><div class="vs">${esc(v.cat || v.kind || '')}</div></div>`; };
function bindYt(root, list, pre) {
  root.onclick = (e) => { const c = e.target.closest('[data-v]'); if (!c) return; audioEl.pause(); $('#modalFrame').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${c.dataset.v}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; $('#modal').classList.add('show'); };
  const titles = store.get('ytTitles', {});
  list.forEach(async (v) => { const id = ytIdOf(v.url); if (!id || v.title || titles[id]) return; try { const j = await (await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(v.url)}`)).json(); if (j.title) { titles[id] = j.title; store.set('ytTitles', titles); const el = $(`#${pre}-${id}`); if (el) el.textContent = j.title; } } catch {} });
}
pages.selected = () => {
  const l = (SITE.selected || []).filter((x) => x.url);
  const yt = l.filter((x) => ytIdOf(x.url)), au = l.filter((x) => !ytIdOf(x.url));
  view.innerHTML = hd('تلاوات مختارة', 'مقاطع منتقاة من تلاوات القارئ مختار الحاج') + wrap(`${yt.length ? `<div class="grid g3" id="sg">${yt.map((v, i) => ytCard(v, i, 'st')).join('')}</div>` : ''}
    ${au.map((x) => `<div class="card" style="margin-top:14px"><b>${esc(x.title || 'تلاوة')}</b> <small>${esc(x.cat || '')}</small><audio controls preload="none" src="${esc(safeUrl(x.url))}" style="width:100%;margin-top:8px"></audio></div>`).join('')}
    ${l.length ? '' : '<p class="mq-empty">ستُضاف التلاوات المختارة قريبًا.</p>'}`);
  if ($('#sg')) bindYt($('#sg'), yt, 'st');
};
pages.events = () => {
  const l = (SITE.events || []).filter((x) => x.title).map((x) => ({ ...x, t: new Date((x.date || '') + 'T12:00:00') })).filter((x) => !isNaN(x.t));
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const up = l.filter((x) => x.t >= now).sort((a, b) => a.t - b.t), pa = l.filter((x) => x.t < now).sort((a, b) => b.t - a.t);
  const card = (x) => { const n = Math.round((x.t - now) / 864e5); return `<div class="card ev"><div class="dt"><b>${ad(x.t.getDate())}</b><small>${x.t.toLocaleDateString('ar-EG', { month: 'long' })}</small></div><div class="bd"><h3 class="kufi">${esc(x.title)}</h3><p>${fmtDate(x.date)}${x.time ? ' • ' + esc(x.time) : ''}${x.place ? ' • 📍 ' + esc(x.place) : ''}</p>${x.note ? `<p class="mut">${esc(x.note)}</p>` : ''}${n >= 0 ? `<span class="cdn">${n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : `بعد ${ad(n)} يومًا`}</span>` : ''}</div></div>`; };
  view.innerHTML = hd('المناسبات والأمسيات', 'مواعيد الأمسيات والمحاضرات والفعاليات') + wrap(`${up.length ? up.map(card).join('') : '<p class="mq-empty">لا توجد مناسبات قادمة حاليًا. تابعنا للمزيد.</p>'}
    ${pa.length ? `<details class="acc-i card" style="margin-top:20px"><summary>مناسبات سابقة (${ad(pa.length)})</summary>${pa.map(card).join('')}</details>` : ''}`);
};
pages.news = () => {
  const l = (SITE.news || []).filter((x) => x.title).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  view.innerHTML = hd('أخبار القارئ', 'آخر المستجدات والإعلانات') + wrap(l.length ? `<div class="grid g2">${l.map((x) => `<article class="card nw">${x.img ? `<img loading="lazy" src="${esc(x.img)}" alt="">` : ''}<small>${x.date ? fmtDate(x.date) : ''}</small><h3 class="kufi">${esc(x.title)}</h3><p>${esc(x.text || '')}</p></article>`).join('')}</div>` : '<p class="mq-empty">لا توجد أخبار حاليًا.</p>');
};
pages.lectures = () => {
  const l = (SITE.lectures || []).filter((x) => x.url); const kinds = ['الكل', ...new Set(l.map((x) => x.kind || 'دروس'))]; let k = 'الكل';
  view.innerHTML = hd('الدروس والخطب', 'مكتبة من الدروس والخطب والمحاضرات') + wrap(l.length ? `<div class="chips" id="lk">${kinds.map((x) => `<button class="pill" data-k="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="grid g3" id="lg"></div>` : '<p class="mq-empty">ستُضاف الدروس والخطب قريبًا.</p>');
  if (!l.length) return;
  const draw = () => {
    document.querySelectorAll('#lk .pill').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    const f = l.filter((x) => k === 'الكل' || (x.kind || 'دروس') === k);
    $('#lg').innerHTML = f.map((v, i) => ytIdOf(v.url) ? ytCard({ ...v, cat: v.kind || 'دروس' }, i, 'lc') : `<a class="card" href="${esc(safeUrl(v.url))}" target="_blank" rel="noopener noreferrer"><b>${esc(v.title || 'رابط')}</b><div class="vs">${esc(v.kind || 'دروس')} ↗</div></a>`).join('');
    bindYt($('#lg'), f, 'lc');
  };
  $('#lk').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { k = b.dataset.k; draw(); } }; draw();
};
pages.faq = () => {
  const l = (SITE.faq || []).filter((x) => x.q);
  view.innerHTML = hd('الأسئلة الشائعة', 'إجابات عن أكثر الأسئلة تكرارًا') + wrap(`<div class="acc">${l.map((x) => `<details class="card acc-i"><summary>${esc(x.q)}</summary><p class="story">${esc(x.a || '')}</p></details>`).join('') || '<p class="mq-empty">لا توجد أسئلة بعد.</p>'}</div>
    <p style="text-align:center;margin-top:22px">لم تجد إجابة؟ <a class="pill" href="#/contact">تواصل معنا</a></p>`);
};
const contactPage = (kind) => () => {
  const C = SITE.contact || {}, sug = kind === 'suggest';
  const em = (C.email || '').trim(), wa = String(C.whatsapp || '').replace(/\D/g, '');
  view.innerHTML = hd(sug ? 'اقترح علينا' : 'تواصل معنا', esc(C.intro || '')) + wrap(`<form class="card cf" id="cf">
    <div class="field"><label for="cn">الاسم</label><input id="cn" type="text" maxlength="80"></div>
    ${sug ? `<div class="field"><label for="ct">نوع الاقتراح</label><select id="ct"><option>اقتراح لقسم جديد</option><option>تلاوة أو درس أريده</option><option>ملاحظة على الموقع</option><option>أخرى</option></select></div>` : ''}
    <div class="field"><label for="cm">رسالتك</label><textarea id="cm" rows="6" maxlength="2000"></textarea></div>
    <div class="row" style="gap:10px;flex-wrap:wrap">${wa ? '<button class="btn btn-gold" id="cw">إرسال عبر واتساب</button>' : ''}${em ? '<button class="btn" id="ce" style="border:1px solid var(--gold)">إرسال بالبريد</button>' : ''}</div>
    ${!wa && !em ? '<p class="warn">لم تُضبط وسائل التواصل بعد. أضف البريد أو رقم واتساب من لوحة التحكم ← «التواصل والاقتراحات».</p>' : ''}
    <p class="note">يفتح الزر تطبيق واتساب أو البريد وفيه رسالتك جاهزة، وأنت من يضغط «إرسال».</p></form>`);
  $('#cf').onsubmit = (e) => e.preventDefault();
  const msg = () => { const n = $('#cn').value.trim(), m = $('#cm').value.trim(); if (!m) { toast('اكتب رسالتك أولًا'); return null; } return `${sug ? `[${$('#ct').value}]\n` : ''}${m}${n ? `\n\n— ${n}` : ''}`; };
  if ($('#cw')) $('#cw').onclick = () => { const m = msg(); if (m) window.open(`https://wa.me/${wa}?text=${encodeURIComponent(m)}`, '_blank', 'noopener'); };
  if ($('#ce')) $('#ce').onclick = () => { const m = msg(); if (m) location.href = `mailto:${em}?subject=${encodeURIComponent(sug ? 'اقتراح من الموقع' : 'رسالة من الموقع')}&body=${encodeURIComponent(m)}`; };
};
pages.contact = contactPage('contact');
pages.suggest = contactPage('suggest');

/* ---------- تنبيه الأذان ---------- */
const adhanLabels = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
function adhanTick() {
  if (!store.get('adhanOn', false) || !('Notification' in window) || Notification.permission !== 'granted' || !window.adhan) return;
  const now = new Date(), t = prayerTimes(now), done = store.get('adhanDone', {}), day = now.toDateString();
  Object.keys(adhanLabels).forEach((k) => {
    const diff = now - t[k], key = day + k;
    if (diff >= 0 && diff < 90e3 && !done[key]) {
      done[key] = 1; store.set('adhanDone', Object.fromEntries(Object.entries(done).filter(([x]) => x.startsWith(day))));
      try { new Notification(`حان الآن موعد صلاة ${adhanLabels[k]}`, { body: `حسب توقيت ${place.label}`, icon: 'img/icon-192.png', tag: 'adhan-' + k }); } catch {}
      toast(`حان الآن موعد صلاة ${adhanLabels[k]}`); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
  });
}
setInterval(adhanTick, 15000);
const _prayerPage = pages.prayer;
pages.prayer = async (a, b) => {
  await _prayerPage(a, b);
  const pw = $('#pw'); if (!pw) return;
  const ok = 'Notification' in window;
  const c = document.createElement('div'); c.className = 'card adh-c';
  const paint = () => {
    const on = store.get('adhanOn', false) && ok && Notification.permission === 'granted';
    c.innerHTML = `<b>🔔 تنبيه عند دخول وقت الصلاة</b><p>${ok ? 'ينبّهك الموقع عند دخول كل صلاة ما دامت صفحته مفتوحة في المتصفح (لا يعمل والمتصفح مغلق).' : 'متصفحك لا يدعم التنبيهات.'}</p>${ok ? `<button class="btn ${on ? '' : 'btn-gold'}" id="adhT">${on ? 'إيقاف التنبيه' : 'تفعيل التنبيه'}</button>` : ''}`;
    const bt = $('#adhT', c); if (bt) bt.onclick = async () => {
      if (on) { store.set('adhanOn', false); return paint(); }
      const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (p === 'granted') { store.set('adhanOn', true); toast('تم تفعيل تنبيه الأذان'); } else toast('لم يتم السماح بالتنبيهات من المتصفح');
      paint();
    };
  };
  paint(); const w = document.createElement('div'); w.className = 'container'; w.style.paddingBottom = '30px'; w.appendChild(c); pw.after(w);
};

/* ---------- القائمة الجانبية (☰) ---------- */
const DRAWER = [
  ['', [['home', '🏠', 'الرئيسية'], ['quran', '📖', 'المصحف'], ['audio', '🎧', 'مصحف Mp3'], ['videos', '🎬', 'المرئيات'], ['prayer', '🕋', 'الصلاة والقبلة'], ['adhkar', '📿', 'الأذكار'], ['download', '📲', 'تحميل التطبيق'], ['support', '❤️', 'ادعم الموقع']]],
  ['المكتبة الإسلامية', [['library', '📚', 'المكتبة الإسلامية'], ['asma', '✨', 'أسماء الله الحسنى'], ['arbaeen', '📜', 'الأربعون النووية'], ['prophets', '🕊️', 'قصص الأنبياء'], ['seerah', '🕌', 'السيرة النبوية'], ['fiqh', '⚖️', 'أحكام وفتاوى مختصرة']]],
  ['أدوات', [['calendar', '🌙', 'التقويم الهجري'], ['zakat', '🧮', 'حاسبة الزكاة'], ['khatma', '🗓️', 'ختمة القرآن'], ['bookmarks', '🔖', 'علاماتي'], ['search', '🔍', 'بحث في الموقع']]],
  ['ركن القارئ', [['corner', '🎙️', 'ركن القارئ'], ['selected', '🎵', 'تلاوات مختارة'], ['events', '📅', 'المناسبات والأمسيات'], ['news', '📰', 'أخبار القارئ'], ['lectures', '🎓', 'الدروس والخطب'], ['gallery', '🖼️', 'صور القارئ'], ['about', '👤', 'عن القارئ'], ['contact', '✉️', 'تواصل معنا'], ['suggest', '💡', 'اقترح علينا'], ['faq', '❓', 'الأسئلة الشائعة']]],
];
(function () {
  const ov = document.createElement('div'); ov.className = 'dr-ov';
  const dr = document.createElement('aside'); dr.className = 'drawer'; dr.id = 'drawer'; dr.setAttribute('aria-label', 'قائمة الموقع');
  document.body.append(ov, dr);
  const burger = $('#burger');
  const cur = () => (location.hash.replace(/^#/, '').split('/')[1] || 'home');
  const paint = () => {
    const nav = (SITE && SITE.nav) || {};
    dr.innerHTML = `<div class="dr-h"><b class="kufi">${esc((SITE.general || {}).siteName || 'القارئ مختار الحاج')}</b><button id="drX" aria-label="إغلاق">✕</button></div><div class="dr-b">${DRAWER.map(([g, l]) => `${g ? `<h4>${g}</h4>` : ''}${l.map(([r, i, t]) => `<a href="#/${r}" data-r="${r}"${nav[r] ? ` data-e="nav.${r}"` : ''} class="${cur() === r ? 'active' : ''}"><i>${i}</i><span>${esc(nav[r] || t)}</span></a>`).join('')}`).join('')}</div>`;
  };
  const open = (v) => { if (v) paint(); dr.classList.toggle('open', v); ov.classList.toggle('show', v); document.body.classList.toggle('dr-lock', v); burger.setAttribute('aria-expanded', v ? 'true' : 'false'); };
  burger.onclick = () => open(!dr.classList.contains('open'));
  ov.onclick = () => open(false);
  dr.onclick = (e) => { if (e.target.closest('#drX') || e.target.closest('a')) open(false); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  addEventListener('hashchange', () => open(false));
})();
