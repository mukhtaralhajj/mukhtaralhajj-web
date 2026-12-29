/* الإذاعة المباشرة — تلاوة متواصلة للمصحف كاملًا، متزامنة بالساعة بين جميع المستمعين.
   الفكرة: ندوّر المصحف (114 سورة) في دورة واحدة تبدأ من لحظة ثابتة (ANCHOR)،
   فيعرف كل متصفح أي سورة تُتلى «الآن» وفي أي ثانية منها، دون خادم بث. */
(() => {
  const ANCHOR = Date.UTC(2026, 0, 1, 0, 0, 0); // بداية الدورة (لا تغيّرها بعد النشر حتى لا يختلف الجميع)
  const ra = new Audio();
  ra.preload = 'none';
  let R = null;            // { dur, starts, total, exact }
  let cur = 0;             // رقم السورة الجارية
  let on = false;          // هل الإذاعة تعمل
  let retry = 0;
  let wantOffset = null;
  let liveMode = true;     // هل المستمع على البث المباشر الحقيقي؟
  let repeatOn = false;    // تكرار السورة الحالية
  let sleepAt = 0;         // وقت انتهاء المؤقّت (ms)

  // المدد الدقيقة تُقرأ مباشرة من أرشيف الإنترنت (دون تنزيل أي ملف)، وإن تعذّر نستعمل التقدير المحفوظ في data/durations.json
  const META_URL = 'https://archive.org/metadata/cvxcb0623bbb';
  const toSec = (v) => {
    if (v == null) return 0;
    const t = String(v).trim();
    if (t.includes(':')) return t.split(':').reduce((a, x) => a * 60 + Number(x), 0);
    return Number(t) || 0;
  };
  async function exactFromArchive() {
    try {
      const c = JSON.parse(localStorage.getItem('rdDur2') || 'null');
      if (c && Date.now() - c.t < 7 * 864e5 && c.d.length === 114) return c.d;
    } catch {}
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
    try {
      const j = await (await fetch(META_URL, { signal: ctl.signal })).json();
      const d = new Array(114).fill(0);
      (j.files || []).forEach((f) => {
        const m = /^(\d{3}) - .*\.mp3$/i.exec(f.name || '');
        if (!m || /_64kb/i.test(f.name)) return;
        const n = Number(m[1]); const L = Math.round(toSec(f.length));
        if (n >= 1 && n <= 114 && L > 0 && (!d[n - 1] || f.source === 'original')) d[n - 1] = L;
      });
      if (d.every((x) => x > 0)) { try { localStorage.setItem('rdDur2', JSON.stringify({ t: Date.now(), d })); } catch {} return d; }
    } catch {} finally { clearTimeout(to); }
    return null;
  }
  async function load() {
    if (R) return R;
    const d = await data('durations');
    const ex = await exactFromArchive();
    const dur = (ex || d.durations).map((x) => Math.max(1, Number(x) || 1));
    const starts = []; let t = 0;
    dur.forEach((x) => { starts.push(t); t += x; });
    R = { dur, starts, total: t, exact: !!ex || !!d.exact };
    return R;
  }
  // أين نحن الآن في الدورة؟
  function livePos(ts = Date.now()) {
    const t = ((((ts - ANCHOR) / 1000) % R.total) + R.total) % R.total;
    let i = R.starts.length - 1;
    while (i > 0 && R.starts[i] > t) i--;
    return { id: i + 1, off: t - R.starts[i] };
  }
  const fmtT = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? `${h}:${pad2(m)}` : `${m}`) + `:${pad2(x)}`; };
  const hhmm = (ts) => { const d = new Date(ts); return ad(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`); };

  async function srcFor(id) {
    const files = await data('files');
    return audioUrl(mainReciter(), id, files);
  }
  async function playId(id, off = 0) {
    cur = id; wantOffset = off > 1 ? off : null;
    ra.src = await srcFor(id);
    try { await ra.play(); retry = 0; }
    catch (e) { toast('اضغط زر التشغيل مرة أخرى لبدء الإذاعة'); setOn(false); }
    media(id);
  }
  ra.addEventListener('loadedmetadata', () => {
    if (wantOffset != null && isFinite(ra.duration)) {
      ra.currentTime = Math.min(wantOffset, Math.max(0, ra.duration - 2));
    }
    wantOffset = null;
  });
  // السورة انتهت → التالية مباشرة (وبعد الناس تتزامن مع الجدول)
  ra.addEventListener('ended', async () => {
    if (!on) return;
    await load();
    if (repeatOn) { liveMode = false; return playId(cur, 0); }
    playId(cur >= 114 ? 1 : cur + 1, 0);
  });
  ra.addEventListener('error', () => {
    if (!on) return;
    if (retry++ < 4) setTimeout(() => on && playId(cur, 0), 3000);
    else { toast('تعذّر الاتصال بالبث، حاول لاحقًا'); setOn(false); }
  });
  ra.addEventListener('play', () => {
    // إيقاف مشغّل المصحف العادي عند تشغيل الإذاعة
    if (typeof audioEl !== 'undefined' && !audioEl.paused) audioEl.pause();
  });
  // وإيقاف الإذاعة إذا شغّل المستخدم سورة من المشغّل العادي
  if (typeof audioEl !== 'undefined') audioEl.addEventListener('play', () => { if (on) stop(); });

  async function start() {
    await load();
    ra.playbackRate = 1; if (typeof spIdx !== 'undefined') spIdx = 0;
    liveMode = true;
    setOn(true);
    const p = livePos();
    await playId(p.id, p.off);
  }
  function stop() { ra.pause(); ra.removeAttribute('src'); setOn(false); }
  function setOn(v) { on = v; if (!v) { liveMode = true; } document.body.classList.toggle('radio-on', v); pill(); if (typeof paintAll === 'function') paintAll(); }

  function media(id) {
    if (!('mediaSession' in navigator)) return;
    data('quran').then((q) => {
      const s = q[id - 1]; const rc = mainReciter();
      navigator.mediaSession.metadata = new MediaMetadata({ title: `إذاعة القرآن الكريم — سورة ${s ? s.name : ''}`, artist: rc.name, album: 'بث مباشر', artwork: [{ src: new URL(rc.img || 'img/reciter.jpg', location.href).href }] });
      navigator.mediaSession.setActionHandler('play', start);
      navigator.mediaSession.setActionHandler('pause', stop);
      ['seekto', 'seekforward', 'seekbackward', 'previoustrack', 'nexttrack'].forEach((a) => { try { navigator.mediaSession.setActionHandler(a, null); } catch {} });
    });
  }

  /* شارة صغيرة تظهر في كل الصفحات والإذاعة تعمل */
  let pillEl = null;
  function pill() {
    if (!pillEl) {
      pillEl = document.createElement('a');
      pillEl.className = 'radio-pill'; pillEl.href = '#/radio';
      pillEl.innerHTML = '<i></i><span>الإذاعة تعمل</span>';
      document.body.appendChild(pillEl);
    }
    const here = location.hash.startsWith('#/radio');
    pillEl.style.display = on && !here ? 'flex' : 'none';
  }
  addEventListener('hashchange', pill);

  /* ===== المشغّل: بطاقة القارئ ===== */
  const SPEEDS = [1, 1.25, 1.5, 0.85];
  let spIdx = 0;
  const SLEEPS = [0, 15, 30, 60, 90];
  let slpIdx = 0;
  try { ra.volume = Math.min(1, Math.max(0, Number(localStorage.getItem('rdVol') ?? 1))); } catch {}
  const IC = {
    back: '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" fill="currentColor"/><text x="12" y="16.5" font-size="7.5" text-anchor="middle" fill="currentColor" font-weight="800">10</text></svg>',
    fwd: '<svg viewBox="0 0 24 24" width="30" height="30"><g transform="translate(24 0) scale(-1 1)"><path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" fill="currentColor"/></g><text x="12" y="16.5" font-size="7.5" text-anchor="middle" fill="currentColor" font-weight="800">10</text></svg>',
    prev: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M17 5h2v14h-2zM15 5v14L5 12z" fill="currentColor" transform="translate(24 0) scale(-1 1)"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M17 5h2v14h-2zM15 5v14L5 12z" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
    rep: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z" fill="currentColor"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" fill="currentColor"/></svg>',
    dl: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 3v11m0 0l-4-4m4 4l4-4M5 19h14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const wavePRNG = (seed) => { let x = seed * 9301 + 49297; return () => ((x = (x * 9301 + 49297) % 233280) / 233280); };
  const buildWave = (id) => { const r = wavePRNG(id + 7); return Array.from({ length: 56 }, () => `<i style="height:${8 + Math.round(r() * r() * 46 + r() * 8)}px"></i>`).join(''); };

  function playerHtml(p) {
    const rc = mainReciter();
    const dl = (SITE.general || {}).fullMushafUrl || 'https://archive.org/details/cvxcb0623bbb';
    return `<div class="card rdp" id="${p}Card">
      <div class="rdp-photo" style="background-image:url('${esc(rc.img || 'img/reciter.jpg')}')"></div>
      <div class="rdp-body">
        <div class="rdp-head">
          <span class="rd-live"><i></i> بث مباشر</span>
          <button class="rdp-golive" id="${p}Lv" hidden>العودة للمباشر</button>
          <h2 class="rdp-name">الشيخ مختار الحاج</h2>
          <div class="rdp-tags"><span>إذاعة القرآن الكريم</span><b></b><span>حفص عن عاصم</span><b></b><span>المصحف المرتل</span></div>
        </div>
        <div class="rdp-line"></div>
        <div class="rdp-now">
          <div class="rdp-star"><span id="${p}Num">١</span></div>
          <div class="rdp-col"><div class="rdp-nm quran-font" id="${p}Now">…</div><div class="rdp-of" id="${p}Of"></div></div>
        </div>
        <div class="rdp-wave" id="${p}Wave" data-id="0"></div>
        <div class="rdp-times"><span id="${p}Cur">0:00</span><button class="rdp-spd" dir="ltr" id="${p}Spd" aria-label="سرعة التشغيل">1×</button><span id="${p}Dur">–:––</span></div>
        <div class="rdp-ctl">
          <button class="rdp-sk" id="${p}Back" aria-label="رجوع ١٠ ثوانٍ">${IC.back}</button>
          <button class="rdp-sk rdp-sm" id="${p}Prev" aria-label="السورة السابقة">${IC.prev}</button>
          <div class="rdp-ring" id="${p}Ring"><button class="rdp-play" id="${p}Play" aria-label="تشغيل الإذاعة">${IC.play}</button></div>
          <button class="rdp-sk rdp-sm" id="${p}Next" aria-label="السورة التالية">${IC.next}</button>
          <button class="rdp-sk" id="${p}Fwd" aria-label="تقديم ١٠ ثوانٍ">${IC.fwd}</button>
        </div>
        <div class="rdp-foot">
          <button class="rdp-opt" id="${p}Rep">${IC.rep}<span>تكرار</span></button>
          <button class="rdp-opt" id="${p}Slp">${IC.moon}<span id="${p}SlpT">مؤقّت</span></button>
          <label class="rdp-opt rdp-vol">🔊<input type="range" id="${p}Vol" min="0" max="100" value="100" aria-label="مستوى الصوت"></label>
          <a class="rdp-dl" href="${esc(safeUrl(dl))}" target="_blank" rel="noopener noreferrer">${IC.dl}<span>تحميل المصحف كاملًا</span></a>
        </div>
      </div>
    </div>`;
  }

  function wirePlayer(p) {
    const g = (x) => document.getElementById(p + x);
    g('Play').onclick = () => (on ? stop() : start());
    g('Lv').onclick = () => start();
    g('Spd').onclick = () => { spIdx = (spIdx + 1) % SPEEDS.length; ra.playbackRate = SPEEDS[spIdx]; paintAll(); };
    g('Back').onclick = () => { if (!on) return; ra.currentTime = Math.max(0, ra.currentTime - 10); liveMode = false; paintAll(); };
    g('Fwd').onclick = () => { if (!on) return; ra.currentTime = Math.min((ra.duration || 1e9) - 1, ra.currentTime + 10); liveMode = false; paintAll(); };
    g('Prev').onclick = () => { if (!on) return; liveMode = false; playId(cur <= 1 ? 114 : cur - 1, 0); };
    g('Next').onclick = () => { if (!on) return; liveMode = false; playId(cur >= 114 ? 1 : cur + 1, 0); };
    g('Rep').onclick = () => { repeatOn = !repeatOn; if (repeatOn) liveMode = false; paintAll(); };
    g('Slp').onclick = () => {
      slpIdx = (slpIdx + 1) % SLEEPS.length;
      const m = SLEEPS[slpIdx];
      sleepAt = m ? Date.now() + m * 60000 : 0;
      toast(m ? `ستتوقف الإذاعة بعد ${ad(m)} دقيقة` : 'تم إلغاء المؤقّت');
      paintAll();
    };
    const v = g('Vol'); v.value = Math.round(ra.volume * 100);
    v.oninput = () => { ra.volume = v.value / 100; try { localStorage.setItem('rdVol', String(ra.volume)); } catch {} };
  }

  async function snapshot() {
    await load();
    const q = await data('quran');
    const live = livePos();
    const id = on && cur ? cur : live.id;
    const dur = (on && id === cur && isFinite(ra.duration) && ra.duration > 0) ? ra.duration : R.dur[id - 1];
    const pos = on && id === cur ? ra.currentTime : live.off;
    return { q, id, dur, pos };
  }
  function paintPlayer(p, st) {
    const g = (x) => document.getElementById(p + x); if (!g('Play')) return;
    g('Play').innerHTML = on ? IC.pause : IC.play; g('Play').classList.toggle('on', on);
    g('Play').setAttribute('aria-label', on ? 'إيقاف الإذاعة' : 'تشغيل الإذاعة');
    const ratio = Math.min(1, st.pos / st.dur);
    g('Ring').style.setProperty('--p', (ratio * 100).toFixed(1));
    g('Num').textContent = ad(st.id);
    g('Now').textContent = `سورة ${st.q[st.id - 1].name}`;
    g('Of').textContent = `سورة ${ad(st.id)} من ${ad(114)}`;
    g('Cur').textContent = fmtT(st.pos); g('Dur').textContent = fmtT(st.dur);
    g('Spd').textContent = `\u200E${SPEEDS[spIdx]}×`;
    const w = g('Wave');
    if (Number(w.dataset.id) !== st.id) { w.innerHTML = buildWave(st.id); w.dataset.id = st.id; }
    const bars = w.children, n = Math.round(ratio * bars.length);
    for (let k = 0; k < bars.length; k++) bars[k].classList.toggle('f', k < n);
    ['Back', 'Fwd', 'Prev', 'Next'].forEach((x) => (g(x).disabled = !on));
    g('Rep').classList.toggle('act', repeatOn);
    const left = sleepAt ? Math.max(0, Math.ceil((sleepAt - Date.now()) / 60000)) : 0;
    g('SlpT').textContent = left ? `مؤقّت ${ad(left)} د` : 'مؤقّت'; g('Slp').classList.toggle('act', !!left);
    g('Lv').hidden = !(on && !liveMode);
  }
  async function paintAll() {
    if (sleepAt && Date.now() >= sleepAt) { sleepAt = 0; slpIdx = 0; stop(); toast('انتهى المؤقّت وتوقفت الإذاعة'); }
    const st = await snapshot();
    paintPlayer('rd', st); paintPlayer('rm', st);
    const nx = document.getElementById('rdUp');
    if (nx) {
      let t = Date.now() + Math.max(0, st.dur - st.pos) * 1000 / SPEEDS[spIdx], n = st.id, rows = '';
      for (let k = 0; k < 6; k++) {
        n = n >= 114 ? 1 : n + 1;
        rows += `<div class="rd-row"><span class="rd-time">${hhmm(t)}</span><span class="rd-name">سورة ${st.q[n - 1].name}</span><span class="rd-len">${fmtT(R.dur[n - 1])}</span></div>`;
        t += R.dur[n - 1] * 1000 / SPEEDS[spIdx];
      }
      nx.innerHTML = rows;
      const cyc = document.getElementById('rdCycle'); if (cyc) cyc.textContent = `يعاد المصحف كاملًا كل ${ad(Math.round(R.total / 3600))} ساعة تقريبًا`;
    }
    if (on && liveMode && R.exact && SPEEDS[spIdx] === 1 && ra.currentTime) {
      const want = livePos();
      if (want.id !== cur || Math.abs(want.off - ra.currentTime) > 20) playId(want.id, want.off);
    }
  }

  const homeBefore = pages.home;
  pages.home = async function (...a) {
    await homeBefore.apply(this, a);
    const strip = view.querySelector('.prayer-strip'); if (!strip) return;
    strip.insertAdjacentHTML('afterend', `<div class="container rd-mini-wrap">${playerHtml('rm')}</div>`);
    wirePlayer('rm'); paintAll();
    timers.push(setInterval(paintAll, 1000));
  };

  pages.radio = async () => {
    await load();
    view.innerHTML = hd('إذاعة القرآن الكريم', 'للقارئ الشيخ مختار الحاج — تلاوة متواصلة للمصحف كاملًا، ليلًا ونهارًا') + `<div class="container" style="padding:30px 0">
      ${playerHtml('rd')}
      <div class="rd-note" style="text-align:center;margin:12px 0 20px">يستمع الجميع إلى السورة نفسها في اللحظة نفسها. <span id="rdCycle"></span>.</div>
      <div class="card rd-list">
        <h3>السور القادمة</h3>
        <div id="rdUp"></div>
        ${R.exact ? '' : '<div class="rd-note" style="margin-top:8px">الأوقات تقريبية.</div>'}
      </div>
      <div class="rd-links"><a class="btn btn-green" href="#/audio">اختر سورة محددة</a></div>
    </div>`;
    wirePlayer('rd'); await paintAll();
    timers.push(setInterval(paintAll, 1000));
    pill();
  };
})();
