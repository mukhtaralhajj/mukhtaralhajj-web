/* اللغات في الموقع: عربي / English / Indonesia — الترجمات من لوحة التحكم (i18n) */
(function () {
const LANGS = [['ar', 'العربية'], ['en', 'English'], ['id', 'Bahasa Indonesia']];
const cfg = () => (typeof SITE !== 'undefined' && SITE && SITE.i18n) || {};
const ok = (l) => l === 'ar' || (cfg().enabled || {})[l] !== 'off';
let lang = 'ar'; try { lang = localStorage.getItem('lang') || 'ar'; } catch {}
if (!LANGS.some((x) => x[0] === lang)) lang = 'ar';
if (/[?&]edit/.test(location.search) || (typeof isEdit !== 'undefined' && isEdit)) return;

let map = null, mapSrc = null;
const build = () => { map = { en: {}, id: {} }; (cfg().items || []).forEach((r) => { if (!r || !r.ar) return; const k = r.ar.trim(); if (r.en && r.en.trim()) map.en[k] = r.en; if (r.id && r.id.trim()) map.id[k] = r.id; }); };
let TL = [];
fetch('data/translations.json').then((r) => r.json()).then((j) => { TL = j; document.getElementById('trBar') && document.getElementById('trBar').remove(); const m = document.getElementById('langMenu'); if (m) { m.dataset.built = ''; } run(); }).catch(() => {});
let vsel = 'auto'; try { vsel = localStorage.getItem('vtr') || 'auto'; } catch {}
const hiddenT = () => String(cfg().hideTrans || '').split(',').map((x) => x.trim()).filter(Boolean);
const vlang = () => { if (cfg().verses === 'off') return 'none'; const v = vsel === 'auto' ? lang : vsel; if (v === 'ar' || v === 'none') return 'none'; return TL.some((x) => x.code === v) && !hiddenT().includes(v) ? v : 'none'; };
const tinfo = (c) => TL.find((x) => x.code === c);
const vopts = () => `<option value="auto" ${vsel === 'auto' ? 'selected' : ''}>${tr('حسب لغة الواجهة') || 'حسب لغة الواجهة'}</option><option value="none" ${vsel === 'none' ? 'selected' : ''}>${tr('بدون ترجمة') || 'بدون ترجمة'}</option>` + TL.filter((x) => !hiddenT().includes(x.code)).map((x) => `<option value="${x.code}" ${vsel === x.code ? 'selected' : ''}>${x.ar} — ${x.native}</option>`).join('');
const orig = new WeakMap();
const ATTRS = ['placeholder', 'aria-label', 'title'];
function tr(s) { if (!map || mapSrc !== cfg().items) { mapSrc = cfg().items; build(); } return (lang !== 'ar' && map[lang][s.trim()]) || null; }
function nodeText(n) {
  const cur = n.nodeValue; if (!cur || !cur.trim()) return;
  let o = orig.get(n);
  if (o === undefined || (o.out !== cur)) { o = { src: cur, out: cur }; orig.set(n, o); }
  if (lang === 'ar') { if (o.out !== o.src) { n.nodeValue = o.src; o.out = o.src; } return; }
  const t = tr(o.src);
  if (t) { const lead = o.src.match(/^\s*/)[0], tail = o.src.match(/\s*$/)[0]; n.nodeValue = lead + t + tail; o.out = n.nodeValue; }
  else if (o.out !== o.src) { n.nodeValue = o.src; o.out = o.src; }
}
function attrs(el) {
  ATTRS.forEach((a) => { if (!el.hasAttribute || !el.hasAttribute(a)) return; const k = 'data-o-' + a; if (!el.hasAttribute(k)) el.setAttribute(k, el.getAttribute(a)); const src = el.getAttribute(k); const t = lang === 'ar' ? null : tr(src); el.setAttribute(a, t || src); });
}
function walk(root) {
  if (!root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (['SCRIPT', 'STYLE', 'TEXTAREA'].includes(n.parentElement && n.parentElement.tagName) || (n.parentElement && n.parentElement.closest('.quran-font,.mq-text')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let n; const list = []; while ((n = w.nextNode())) list.push(n);
  list.forEach(nodeText);
  if (root.querySelectorAll) root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(attrs);
}
let busy = false;
function run() { if (busy) return; if (lang !== 'ar' && !ok(lang)) lang = 'ar'; busy = true; try { ['header.nav', '#view', 'footer'].forEach((s) => walk(document.querySelector(s))); verses(); } finally { busy = false; } }

/* ترجمة الآيات تحت كل آية */
const tcache = {};
async function loadTr(l) {
  if (tcache[l]) return tcache[l];
  try {
    if (l === 'en' || l === 'id') { tcache[l] = await (await fetch(`data/trans_${l}.json`)).json(); return tcache[l]; }
    const info = tinfo(l); if (!info) return null;
    let d = null;
    for (const u of [`https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${info.ed}.min.json`, `https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/${info.ed}.min.json`]) { try { const r = await fetch(u); if (r.ok) { d = await r.json(); break; } } catch {} }
    if (!d || !d.quran) { tcache[l] = null; return null; }
    const out = Array.from({ length: 114 }, () => []);
    d.quran.forEach((v) => { out[v.chapter - 1][v.verse - 1] = String(v.text || '').trim(); });
    tcache[l] = out;
  } catch { tcache[l] = null; }
  return tcache[l];
}
function trBar(ay) {
  if (!ay) return;
  let bar = document.getElementById('trBar');
  if (cfg().verses === 'off' || !TL.length) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'trBar'; bar.className = 'tr-bar'; ay.parentNode.insertBefore(bar, ay); }
  const html = `<span class="tr-ic">🌐</span><span class="tr-t">${tr('ترجمة الآيات:') || 'ترجمة الآيات:'}</span><select id="trSel" class="tr-sel">${vopts()}</select><small class="tr-src" id="trSrc"></small>`;
  if (bar.dataset.h !== html) { bar.innerHTML = html; bar.dataset.h = html; const sel = bar.querySelector('#trSel'); sel.onchange = () => { vsel = sel.value; try { localStorage.setItem('vtr', vsel); } catch {} run(); }; }
  const i = tinfo(vlang()); const src = bar.querySelector('#trSrc'); if (src) src.textContent = i ? i.author : '';
}
async function verses() {
  const ay = document.getElementById('ay');
  trBar(ay);
  const vl = vlang();
  document.querySelectorAll('.a-tr').forEach((x) => { if (vl === 'none' || x.dataset.l !== vl) x.remove(); });
  if (!ay || vl === 'none') { if (ay) ay.classList.remove('with-tr'); return; }
  const m = location.hash.match(/#\/quran\/(\d+)/); if (!m) return;
  const t = await loadTr(vl); if (!t) return;
  const arr = t[Number(m[1]) - 1] || [];
  ay.classList.add('with-tr');
  ay.querySelectorAll('.a').forEach((a) => {
    const nx = a.nextElementSibling; if (nx && nx.classList.contains('a-tr')) return;
    const i = Number(a.dataset.n); if (!arr[i - 1]) return;
    const info = tinfo(vl); const d = document.createElement('div'); d.className = 'a-tr'; d.dataset.l = vl; d.dir = info && info.dir === 'rtl' ? 'rtl' : 'ltr'; if (d.dir === 'rtl') d.style.textAlign = 'right'; d.textContent = `${i}. ${arr[i - 1]}`; a.after(d);
  });
}

/* زر اللغة */
function mount() {
  const tools = document.querySelector('.nav-tools'); if (!tools || document.getElementById('langBtn')) return;
  const avail = LANGS.filter((x) => ok(x[0])); if (avail.length < 2) return;
  const wrap = document.createElement('div'); wrap.className = 'lang-wrap';
  wrap.innerHTML = `<button class="icon-btn" id="langBtn" aria-label="Language / اللغة" aria-expanded="false" data-o-skip="1">🌐</button><div class="lang-menu" id="langMenu" hidden><div class="lm-h">لغة الواجهة • Language</div>${avail.map(([c, n]) => `<button data-l="${c}" class="${c === lang ? 'on' : ''}">${n}</button>`).join('')}${cfg().verses === 'off' ? '' : `<div class="lm-h">ترجمة الآيات تحت كل آية</div><a href="#/quran/trans" class="lm-a">اختر لغة الترجمة (٩٨ لغة) ›</a>`}</div>`;
  tools.insertBefore(wrap, tools.firstChild);
  const menu = wrap.querySelector('#langMenu');
  wrap.querySelector('#langBtn').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener('click', () => { menu.hidden = true; });
  menu.onclick = (e) => { if (e.target.closest('.lm-a')) { menu.hidden = true; return; } const b = e.target.closest('[data-l]'); if (!b) return; lang = b.dataset.l; try { localStorage.setItem('lang', lang); } catch {} menu.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.l === lang)); menu.hidden = true; document.documentElement.lang = lang; run(); };
}
const css = document.createElement('style');
css.textContent = `.lang-wrap{position:relative;display:inline-block}.lang-menu{position:absolute;top:110%;inset-inline-end:0;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15);min-width:190px;z-index:60;overflow:hidden}.lang-menu button{display:block;width:100%;padding:10px 14px;background:none;border:0;text-align:start;font:inherit;color:inherit;cursor:pointer}.tr-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 14px;padding:8px 10px;background:rgba(31,122,104,.1);border-radius:14px;font-size:14px}.tr-bar .tr-t{font-weight:700;margin-inline-end:4px}.tr-bar .tr-sel{flex:1;min-width:160px;max-width:100%;padding:6px 10px;border-radius:10px;border:1px solid rgba(31,122,104,.5);background:var(--surface,#fff);color:inherit;font:inherit}.tr-bar .tr-src{opacity:.7;flex-basis:100%}.lang-menu .lm-a{display:block;padding:10px 14px;color:inherit;text-decoration:none;font-weight:700}.tr-bar button{border:1px solid rgba(31,122,104,.5);background:transparent;color:inherit;border-radius:999px;padding:5px 14px;font:inherit;cursor:pointer}.tr-bar button.on{background:#1F7A68;color:#fff;border-color:#1F7A68}.lang-menu .lm-h{padding:8px 14px 4px;font-size:12px;opacity:.7;border-top:1px solid var(--line,#ddd)}.lang-menu .lm-h:first-child{border-top:0}.lang-menu button.on{font-weight:800;background:rgba(31,122,104,.12)}.mq-text.with-tr .a{display:block}.mq-text.with-tr .a .end{margin-inline-start:8px}.a-tr{display:block;text-align:left;font-family:system-ui,sans-serif;font-size:.62em;line-height:1.7;opacity:.85;margin:2px 0 14px;padding-bottom:10px;border-bottom:1px dashed rgba(128,128,128,.35)}`;
document.head.appendChild(css);
document.documentElement.lang = lang;
mount(); run();
const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(() => { mount(); run(); }, 80); });
['#view', 'header.nav', 'footer'].forEach((s) => { const e = document.querySelector(s); if (e) mo.observe(e, { childList: true, subtree: true, characterData: false }); });
})();
