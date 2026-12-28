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
async function loadTr(l) { if (tcache[l]) return tcache[l]; try { const r = await fetch(`data/trans_${l}.json`); tcache[l] = await r.json(); } catch { tcache[l] = null; } return tcache[l]; }
async function verses() {
  const ay = document.getElementById('ay');
  document.querySelectorAll('.a-tr').forEach((x) => { if (lang === 'ar' || cfg().verses === 'off' || x.dataset.l !== lang) x.remove(); });
  if (!ay || lang === 'ar' || cfg().verses === 'off') { if (ay) ay.classList.remove('with-tr'); return; }
  const m = location.hash.match(/#\/quran\/(\d+)/); if (!m) return;
  const t = await loadTr(lang); if (!t) return;
  const arr = t[Number(m[1]) - 1] || [];
  ay.classList.add('with-tr');
  ay.querySelectorAll('.a').forEach((a) => {
    const nx = a.nextElementSibling; if (nx && nx.classList.contains('a-tr')) return;
    const i = Number(a.dataset.n); if (!arr[i - 1]) return;
    const d = document.createElement('div'); d.className = 'a-tr'; d.dataset.l = lang; d.dir = 'ltr'; d.textContent = `${i}. ${arr[i - 1]}`; a.after(d);
  });
}

/* زر اللغة */
function mount() {
  const tools = document.querySelector('.nav-tools'); if (!tools || document.getElementById('langBtn')) return;
  const avail = LANGS.filter((x) => ok(x[0])); if (avail.length < 2) return;
  const wrap = document.createElement('div'); wrap.className = 'lang-wrap';
  wrap.innerHTML = `<button class="icon-btn" id="langBtn" aria-label="Language / اللغة" aria-expanded="false" data-o-skip="1">🌐</button><div class="lang-menu" id="langMenu" hidden>${avail.map(([c, n]) => `<button data-l="${c}" class="${c === lang ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  tools.insertBefore(wrap, tools.firstChild);
  const menu = wrap.querySelector('#langMenu');
  wrap.querySelector('#langBtn').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener('click', () => { menu.hidden = true; });
  menu.onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b) return; lang = b.dataset.l; try { localStorage.setItem('lang', lang); } catch {} menu.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.l === lang)); menu.hidden = true; document.documentElement.lang = lang; run(); };
}
const css = document.createElement('style');
css.textContent = `.lang-wrap{position:relative;display:inline-block}.lang-menu{position:absolute;top:110%;inset-inline-end:0;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15);min-width:150px;z-index:60;overflow:hidden}.lang-menu button{display:block;width:100%;padding:10px 14px;background:none;border:0;text-align:start;font:inherit;color:inherit;cursor:pointer}.lang-menu button.on{font-weight:800;background:rgba(31,122,104,.12)}.mq-text.with-tr .a{display:block}.mq-text.with-tr .a .end{margin-inline-start:8px}.a-tr{display:block;text-align:left;font-family:system-ui,sans-serif;font-size:.62em;line-height:1.7;opacity:.85;margin:2px 0 14px;padding-bottom:10px;border-bottom:1px dashed rgba(128,128,128,.35)}`;
document.head.appendChild(css);
document.documentElement.lang = lang;
mount(); run();
const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(() => { mount(); run(); }, 80); });
['#view', 'header.nav', 'footer'].forEach((s) => { const e = document.querySelector(s); if (e) mo.observe(e, { childList: true, subtree: true, characterData: false }); });
})();
