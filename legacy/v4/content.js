(() => {
if (window.__EP) return;
window.__EP = true;

const undo = [], orig = new Map();
let mode = null, rules = [], observer = null, pendingImg = null, skipClick = false, ed = null;
let lastFx = { type: null, els: [] };
const cfg = { blur: 6, color: '#fde047', ink: '#dc2626', spell: false, outline: false, links: true };
const LABELS = { delete: 'מחיקה', hide: 'הסתרה', blur: 'טשטוש', redact: 'השחרה', highlight: 'מרקר',
  color: 'צבע טקסט', frame: 'מסגרת', image: 'החלפת תמונה', shot: 'צילום רכיב' };
const FX = {
  delete: () => 'display:none!important',
  hide: () => 'visibility:hidden!important',
  blur: () => `filter:blur(${cfg.blur}px)!important`,
  redact: () => 'background:#000!important;color:#000!important;filter:brightness(0)!important',
  highlight: () => `background:${cfg.color}!important;box-decoration-break:clone;-webkit-box-decoration-break:clone`,
  color: () => `color:${cfg.ink}!important;-webkit-text-fill-color:${cfg.ink}!important`,
  frame: () => `outline:3px solid ${cfg.ink}!important;outline-offset:2px!important;border-radius:4px`
};
const MARKER = ['#fde047', '#86efac', '#f9a8d4', '#93c5fd', '#fdba74'];
const INK = ['#dc2626', '#2563eb', '#16a34a', '#111827', '#ffffff'];

// ---- ממשק צף (Shadow DOM) ----
const host = document.createElement('ep-ui');
host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
const root = host.attachShadow({ mode: 'open' });
root.innerHTML = `<style>
*{box-sizing:border-box;font:13px/1.4 system-ui,"Segoe UI",Arial,sans-serif}
.box{position:fixed;display:none;border:2px solid #2563eb;background:rgba(37,99,235,.10);border-radius:4px;pointer-events:none}
.box.err{border-color:#dc2626;background:rgba(220,38,38,.12)}
.bar,.pan{position:fixed;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:6px;direction:rtl;
 background:#18181b;color:#fafafa;border-radius:999px;box-shadow:0 8px 28px rgba(0,0,0,.28);pointer-events:auto;white-space:nowrap}
.bar{bottom:16px;padding:6px 14px 6px 6px}
.pan{bottom:64px;padding:6px;border-radius:14px}
.dot{width:8px;height:8px;border-radius:50%;background:#22c55e;margin-inline-end:2px;flex:none}
button{all:unset;cursor:pointer;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.12)}
button:hover{background:rgba(255,255,255,.22)}
button:focus-visible{outline:2px solid #60a5fa}
.pan input{all:unset;width:230px;padding:5px 10px;border-radius:999px;background:#27272a;direction:ltr}
.cfg{display:flex;align-items:center;gap:6px}
.cfg:empty{display:none}
.cfg input[type=range]{width:100px;accent-color:#60a5fa}
.cfg output{min-width:34px;color:#a1a1aa;font-size:12px}
.sw{width:18px;height:18px;padding:0;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}
.sw.on{outline:2px solid #60a5fa;outline-offset:2px}
input[type=color]{width:20px;height:20px;padding:0;border:0;border-radius:50%;cursor:pointer;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)}
input[type=color]::-webkit-color-swatch-wrapper{padding:0}
input[type=color]::-webkit-color-swatch{opacity:0}
.ed{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55);pointer-events:auto;direction:rtl}
.card{background:#18181b;color:#fafafa;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.4);max-width:94vw}
.hd{display:flex;justify-content:space-between;align-items:baseline;gap:16px}
.hd b{font-size:15px;font-weight:650}
.note{color:#a1a1aa;font-size:12px}
.stage{align-self:center;border-radius:6px;overflow:hidden;
 background:conic-gradient(#3f3f46 25%,#27272a 0 50%,#3f3f46 0 75%,#27272a 0) 0 0/16px 16px}
.stage canvas{display:block;cursor:grab;touch-action:none}
.stage canvas:active{cursor:grabbing}
.ctl{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.seg{display:flex;background:#27272a;border-radius:999px;padding:2px}
.seg button{background:none}
.seg button.on{background:#3f3f46}
.ctl label{display:flex;align-items:center;gap:6px;color:#d4d4d8}
.ctl input[type=range]{width:110px;accent-color:#60a5fa}
.ft{display:flex;gap:8px;justify-content:flex-start}
.tr.on{background:#3f3f46;outline:1px solid #60a5fa}
.pri{background:#2563eb;font-weight:600}
.pri:hover{background:#1d4ed8}
</style>
<div class="box"></div>
<div class="pan" contenteditable="false"><input placeholder="קישור לתמונה, או הדבקת תמונה (Ctrl+V)"><button data-a="url">המשך</button><button data-a="file">קובץ מהמחשב</button><button data-a="x">✕</button></div>
<div class="bar" contenteditable="false"><span class="dot"></span><span class="txt"></span><span class="cfg"></span><button data-a="undo">ביטול</button><button data-a="exit">סיום</button></div>
<div class="ed" contenteditable="false"><div class="card">
  <div class="hd"><b>התאמת התמונה לאזור</b><span class="note">גררו כדי למקם · גלגלת לזום</span></div>
  <div class="stage"><canvas></canvas></div>
  <div class="ctl">
    <div class="seg"><button data-fit="cover" class="on">חיתוך</button><button data-fit="contain">התאמה</button><button data-fit="fill">מתיחה</button></div>
    <label>זום <input type="range" class="zoom" min="1" max="5" step="0.01" value="1"></label>
    <button data-a="rot">סיבוב ↻</button>
    <label class="bgl">רקע <input type="color" class="bg" value="#ffffff"><button data-a="clear-bg" class="tr on">שקוף</button></label>
  </div>
  <div class="ft"><button data-a="edok" class="pri">החלפה</button><button data-a="edx">ביטול</button></div>
</div></div>`;
const $ = s => root.querySelector(s);
const box = $('.box'), bar = $('.bar'), txt = $('.txt'), cfgBox = $('.cfg'), pan = $('.pan'), urlIn = $('.pan input');
const edEl = $('.ed'), cv = $('.stage canvas'), zoomIn = $('.zoom');

const style = document.createElement('style');
style.textContent = `html[data-ep-outline] body :hover:not(:has(:hover)){outline:1px dashed #2563eb!important;outline-offset:1px}
html[data-ep-nodrag] a, html[data-ep-nodrag] img{-webkit-user-drag:none!important}`;

function mount() {
  if (!host.isConnected) document.documentElement.appendChild(host);
  if (!style.isConnected) (document.head || document.documentElement).appendChild(style);
}
function applyCfg() {
  const b = document.body, h = document.documentElement, edit = document.designMode === 'on';
  if (b) cfg.spell ? b.setAttribute('spellcheck', 'false') : b.removeAttribute('spellcheck');
  h.toggleAttribute('data-ep-outline', !!cfg.outline);
  h.toggleAttribute('data-ep-nodrag', !!mode || (edit && cfg.links));
}
// הגדרת הכלי מופיעה בפס רק כשהכלי הרלוונטי פעיל
function buildCfg() {
  cfgBox.innerHTML = '';
  if (mode === 'blur') {
    cfgBox.innerHTML = `<input type="range" min="1" max="20" value="${cfg.blur}" data-k="blur"><output>${cfg.blur}px</output>`;
  } else if (['highlight', 'color', 'frame'].includes(mode)) {
    const k = mode === 'highlight' ? 'color' : 'ink', list = mode === 'highlight' ? MARKER : INK;
    cfgBox.innerHTML = list.map(c => `<button class="sw${c === cfg[k] ? ' on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')
      + `<input type="color" data-k="${k}" value="${cfg[k]}">`;
  }
}
function refresh() {
  mount(); applyCfg();
  const edit = document.designMode === 'on';
  bar.style.display = edit || mode ? 'flex' : 'none';
  txt.textContent = !mode ? 'עריכת טקסט פעילה'
    : mode === 'image' ? 'לחצו על תמונה להחלפה'
    : mode === 'shot' ? 'לחצו על רכיב כדי לצלם אותו'
    : `${LABELS[mode]}: לחצו על רכיב או סמנו טקסט`;
  buildCfg();
  if (!mode) { box.style.display = 'none'; pan.style.display = 'none'; }
  chrome.runtime.sendMessage({ badge: edit ? 'ON' : mode ? '•' : '' }).catch(() => {});
}
const setEdit = v => { document.designMode = v ? 'on' : 'off'; refresh(); };
const setPick = m => { mode = m; pendingImg = null; refresh(); };
const flash = () => { box.classList.add('err'); setTimeout(() => box.classList.remove('err'), 400); };
function say(t) {
  bar.style.display = 'flex'; const prev = txt.textContent; txt.textContent = t;
  setTimeout(() => { if (txt.textContent === t) refresh(); }, 2200);
}

function liveUpdate(k) {
  const L = lastFx; if (!L.els.length) return;
  const set = (p, v) => L.els.forEach(e => e.style.setProperty(p, v, 'important'));
  if (k === 'blur' && L.type === 'blur') set('filter', `blur(${cfg.blur}px)`);
  if (k === 'color' && L.type === 'highlight') set('background', cfg.color);
  if (k === 'ink' && L.type === 'color') { set('color', cfg.ink); set('-webkit-text-fill-color', cfg.ink); }
  if (k === 'ink' && L.type === 'frame') set('outline-color', cfg.ink);
}
chrome.storage.sync.get(cfg).then(v => { Object.assign(cfg, v); applyCfg(); });
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'sync') return;
  for (const k in ch) if (k in cfg) { cfg[k] = ch[k].newValue; liveUpdate(k); }
  applyCfg();
  if (mode && !root.activeElement) buildCfg();
});
cfgBox.addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  const v = k === 'blur' ? +e.target.value : e.target.value;
  if (k === 'blur') e.target.nextElementSibling.textContent = v + 'px';
  chrome.storage.sync.set({ [k]: v });
});

// ---- אפקטים על רכיב שלם ----
function fx(type, el) {
  if (!orig.has(el)) orig.set(el, el.getAttribute('style'));
  undo.push({ t: 'style', el, old: el.getAttribute('style') });
  el.style.cssText += ';' + FX[type]();
  lastFx = { type, els: [el] };
}
function applyTool(m, el) {
  if (m === 'delete') { undo.push({ t: 'remove', el, parent: el.parentNode, next: el.nextSibling }); el.remove(); box.style.display = 'none'; return; }
  if (m === 'shot') return shotEl(el);
  if (m === 'image') {
    const img = el.tagName === 'IMG' ? el : el.querySelector('img');
    if (!img) return flash();
    pendingImg = img; pan.style.display = 'flex'; urlIn.value = ''; urlIn.focus();
    return;
  }
  fx(m, el);
}

// ---- אפקטים על טקסט מסומן ----
function selRange() {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) return null;
  const r = s.getRangeAt(0);
  return host.contains(r.commonAncestorContainer) ? null : r;
}
function wrapRange(range, css) {
  const rootN = range.commonAncestorContainer, nodes = [];
  if (rootN.nodeType === 3) nodes.push(rootN);
  else {
    const w = document.createTreeWalker(rootN, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode;
      if (range.intersectsNode(n) && n.nodeValue.trim() && !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.parentNode.nodeName)) nodes.push(n);
    }
  }
  const { startContainer: sc, startOffset: so, endContainer: ec, endOffset: eo } = range;
  const spans = [];
  for (let n of nodes) {
    const s = n === sc ? so : 0, e = n === ec ? eo : n.nodeValue.length;
    if (s >= e) continue;
    if (e < n.nodeValue.length) n.splitText(e);
    if (s > 0) n = n.splitText(s);
    const sp = document.createElement('span');
    sp.setAttribute('data-ep', ''); sp.style.cssText = css;
    n.replaceWith(sp); sp.append(n); spans.push(sp);
  }
  getSelection().removeAllRanges();
  return spans;
}
function applySelection(m) {
  const r = selRange();
  if (!r || !FX[m]) return false;
  const spans = wrapRange(r, FX[m]());
  if (!spans.length) return false;
  undo.push({ t: 'unwrap', spans });
  lastFx = { type: m, els: spans };
  return true;
}
function unwrap(sp) {
  if (!sp.isConnected) return;
  const p = sp.parentNode; sp.replaceWith(...sp.childNodes); p.normalize();
}
function clearFx() {
  for (const [el, s] of orig) s == null ? el.removeAttribute('style') : el.setAttribute('style', s);
  orig.clear();
  document.querySelectorAll('span[data-ep]').forEach(unwrap);
  for (let i = undo.length - 1; i >= 0; i--) if (/^(style|unwrap)$/.test(undo[i].t)) undo.splice(i, 1);
  lastFx = { type: null, els: [] };
}
function doUndo() {
  const u = undo.pop();
  if (!u) { document.execCommand('undo'); return; }
  if (u.t === 'remove') u.parent.insertBefore(u.el, u.next?.parentNode === u.parent ? u.next : null);
  if (u.t === 'style') u.old == null ? u.el.removeAttribute('style') : u.el.setAttribute('style', u.old);
  if (u.t === 'attrs') u.list.forEach(([el, a, v]) => v == null ? el.removeAttribute(a) : el.setAttribute(a, v));
  if (u.t === 'text') u.list.forEach(([n, v]) => n.nodeValue = v);
  if (u.t === 'unwrap') u.spans.forEach(unwrap);
}

// ---- צילום רכיב ----
async function shotEl(el) {
  const r = el.getBoundingClientRect();
  box.style.display = 'none'; host.style.display = 'none';
  await new Promise(res => setTimeout(res, 60));
  const res = await chrome.runtime.sendMessage({ capture: true }).catch(e => ({ error: e.message }));
  host.style.display = '';
  if (!res?.url) return say('הצילום נכשל. פתחו את התוסף ונסו שוב');
  const im = new Image();
  im.onload = async () => {
    const k = im.width / innerWidth;
    const x = Math.max(0, r.left), y = Math.max(0, r.top);
    const w = Math.min(innerWidth, r.right) - x, h = Math.min(innerHeight, r.bottom) - y;
    if (w <= 0 || h <= 0) return say('הרכיב מחוץ לתצוגה');
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(im, x * k, y * k, w * k, h * k, 0, 0, c.width, c.height);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png'); a.download = `${location.hostname}-${Date.now()}.png`; a.click();
    let copied = false;
    try { const b = await new Promise(ok => c.toBlob(ok)); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); copied = true; } catch {}
    setPick(null);
    say(copied ? 'הצילום נשמר והועתק ללוח' : 'הצילום נשמר');
  };
  im.src = res.url;
}

// ---- החלפת תמונה עם חלון התאמה ----
function loadSrc(src) {
  const isData = src.startsWith('data:') || src.startsWith('blob:');
  const im = new Image();
  if (!isData) im.crossOrigin = 'anonymous';
  im.onload = () => openEd(im, src, false);
  im.onerror = () => {
    if (isData) return say('לא ניתן לטעון את התמונה');
    const j = new Image();   // שרת בלי CORS: עדיין אפשר להציג, אבל בלי חיתוך לקובץ
    j.onload = () => openEd(j, src, true);
    j.onerror = () => say('לא ניתן לטעון את התמונה מהקישור');
    j.src = src;
  };
  im.src = src;
}
function readFile(f) { const r = new FileReader(); r.onload = () => loadSrc(r.result); r.readAsDataURL(f); }

function openEd(img, src, tainted) {
  const t = pendingImg; if (!t) return;
  const rect = t.getBoundingClientRect();
  const tw = rect.width || t.naturalWidth || 300, th = rect.height || t.naturalHeight || 200;
  const f = Math.min(460 / tw, 300 / th, innerWidth * .85 / tw);
  const W = Math.max(40, Math.round(tw * f)), H = Math.max(40, Math.round(th * f));
  ed = { img, src, tainted, tw, th, W, H, fit: 'cover', zoom: 1, ox: 0, oy: 0, rot: 0, bg: null };
  const d = devicePixelRatio || 1;
  cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  zoomIn.value = 1;
  root.querySelectorAll('[data-fit]').forEach(b => b.classList.toggle('on', b.dataset.fit === 'cover'));
  $('.tr').classList.add('on');
  $('.note').textContent = tainted ? 'תמונה מאתר שחוסם עיבוד: ההתאמה תהיה בסיסית' : 'גררו כדי למקם · גלגלת לזום';
  pan.style.display = 'none'; box.style.display = 'none';
  edEl.style.display = 'flex';
  draw();
}
function geom() {
  const { img, W, H, fit, zoom, rot } = ed;
  const sw = rot % 180 ? img.naturalHeight : img.naturalWidth, sh = rot % 180 ? img.naturalWidth : img.naturalHeight;
  const base = fit === 'contain' ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh);
  const s = base * zoom;
  return { s, dw: sw * s, dh: sh * s };
}
function clampPan() {
  if (ed.fit === 'fill') { ed.ox = ed.oy = 0; return; }
  const { dw, dh } = geom();
  const mx = Math.abs(dw - ed.W) / 2, my = Math.abs(dh - ed.H) / 2;
  ed.ox = Math.max(-mx, Math.min(mx, ed.ox)); ed.oy = Math.max(-my, Math.min(my, ed.oy));
}
function paint(ctx, W, H) {
  const { img, fit, rot, bg } = ed;
  ctx.clearRect(0, 0, W, H);
  if (bg && fit === 'contain') { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
  ctx.save();
  ctx.translate(W / 2 + ed.ox, H / 2 + ed.oy);
  ctx.rotate(rot * Math.PI / 180);
  if (fit === 'fill') {
    const [w, h] = rot % 180 ? [H, W] : [W, H];
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else {
    const { s } = geom();
    ctx.drawImage(img, -img.naturalWidth * s / 2, -img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
  }
  ctx.restore();
}
function draw() {
  const ctx = cv.getContext('2d'), d = devicePixelRatio || 1;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  paint(ctx, ed.W, ed.H);
}
function applyEd() {
  const t = pendingImg; if (!t || !ed) return;
  const list = [[t, 'src', t.getAttribute('src')], [t, 'srcset', t.getAttribute('srcset')], [t, 'style', t.getAttribute('style')]];
  t.closest('picture')?.querySelectorAll('source').forEach(s => list.push([s, 'srcset', s.getAttribute('srcset')]));
  undo.push({ t: 'attrs', list });
  list.forEach(([e, a]) => a !== 'style' && a !== 'src' && e.removeAttribute(a));
  if (!ed.tainted) {
    const k = Math.max(.5, Math.min((devicePixelRatio || 1) * 2, 2400 / Math.max(ed.tw, ed.th)));
    const out = document.createElement('canvas');
    out.width = Math.round(ed.tw * k); out.height = Math.round(ed.th * k);
    const ctx = out.getContext('2d');
    ctx.scale(out.width / ed.W, out.height / ed.H);
    paint(ctx, ed.W, ed.H);
    t.setAttribute('src', out.toDataURL('image/png'));
  } else {
    const px = ed.fit === 'fill' ? 50 : 50 - (ed.ox / Math.max(1, Math.abs(geom().dw - ed.W))) * 100;
    const py = ed.fit === 'fill' ? 50 : 50 - (ed.oy / Math.max(1, Math.abs(geom().dh - ed.H))) * 100;
    t.setAttribute('src', ed.src);
    t.style.setProperty('object-fit', ed.fit, 'important');
    t.style.setProperty('object-position', `${px}% ${py}%`, 'important');
  }
  closeEd();
}
function closeEd() { edEl.style.display = 'none'; ed = null; pendingImg = null; }

let drag = null;
cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!drag || !ed) return;
  ed.ox += e.clientX - drag.x; ed.oy += e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
  clampPan(); draw();
});
cv.addEventListener('pointerup', () => drag = null);
cv.addEventListener('wheel', e => {
  if (!ed) return; e.preventDefault();
  ed.zoom = Math.max(1, Math.min(5, ed.zoom * (1 - e.deltaY * .0015)));
  zoomIn.value = ed.zoom; clampPan(); draw();
}, { passive: false });
zoomIn.addEventListener('input', () => { ed.zoom = +zoomIn.value; clampPan(); draw(); });
$('.bg').addEventListener('input', e => { ed.bg = e.target.value; $('.tr').classList.remove('on'); draw(); });

root.addEventListener('click', e => {
  const b = e.target.closest?.('button'); if (!b) return;
  const a = b.dataset.a;
  if (b.dataset.c) { chrome.storage.sync.set({ [mode === 'highlight' ? 'color' : 'ink']: b.dataset.c }); cfgBox.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b)); }
  if (b.dataset.fit && ed) { ed.fit = b.dataset.fit; root.querySelectorAll('[data-fit]').forEach(x => x.classList.toggle('on', x === b)); clampPan(); draw(); }
  if (a === 'rot' && ed) { ed.rot = (ed.rot + 90) % 360; clampPan(); draw(); }
  if (a === 'clear-bg' && ed) { ed.bg = null; b.classList.add('on'); draw(); }
  if (a === 'edok') applyEd();
  if (a === 'edx') closeEd();
  if (a === 'undo') doUndo();
  if (a === 'exit') mode ? setPick(null) : setEdit(false);
  if (a === 'x') { pan.style.display = 'none'; pendingImg = null; }
  if (a === 'url' && urlIn.value.trim()) loadSrc(urlIn.value.trim());
  if (a === 'file') {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => inp.files[0] && readFile(inp.files[0]);
    inp.click();
  }
});
urlIn.addEventListener('keydown', e => { if (e.key === 'Enter' && urlIn.value.trim()) loadSrc(urlIn.value.trim()); e.stopPropagation(); });
urlIn.addEventListener('paste', e => {
  const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/'));
  if (f) { e.preventDefault(); readFile(f); }
});

const ours = e => e.target === host;
document.addEventListener('mousemove', e => {
  if (!mode || ours(e) || pan.style.display === 'flex' || ed || e.buttons) { if (e.buttons) box.style.display = 'none'; return; }
  const r = e.target.getBoundingClientRect();
  Object.assign(box.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
}, true);

// טיפול אחד בלחיצות: כלים, וחסימת קישורים וקליקים של האתר בזמן עריכה
const guard = e => {
  if (ours(e)) return;
  if (mode) {
    if (e.type === 'mouseup' && applySelection(mode)) skipClick = true;
    if (e.type === 'click') { if (skipClick) skipClick = false; else applyTool(mode, e.target); }
  } else if (!(document.designMode === 'on' && cfg.links)) return;
  if (/click/.test(e.type)) e.preventDefault();
  e.stopImmediatePropagation();
};
['mousedown', 'pointerdown', 'mouseup', 'pointerup', 'auxclick', 'click'].forEach(t => window.addEventListener(t, guard, true));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ed) { e.preventDefault(); closeEd(); return; }
  if (e.key === 'Escape' && mode) { e.preventDefault(); setPick(null); }
  if (mode && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
}, true);

// ---- חיפוש והחלפה ----
const mkRe = (q, rx, cs) => new RegExp(rx ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), cs ? 'g' : 'gi');
function textNodes() {
  if (!document.body) return [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(n.parentNode.nodeName) ? 2 : 1
  });
  const a = []; while (w.nextNode()) a.push(w.currentNode); return a;
}
const count = re => textNodes().reduce((c, n) => c + (n.nodeValue.match(re) || []).length, 0);
function doReplace(rs, record) {
  const list = []; let c = 0;
  const rep = v => { for (const { re, r, rx } of rs) { const k = (v.match(re) || []).length; if (k) { c += k; v = v.replace(re, rx ? r : () => r); } } return v; };
  for (const n of textNodes()) {
    const o = n.nodeValue, v = rep(o);
    if (v !== o) { if (record) list.push([n, o]); n.nodeValue = v; }
  }
  const t = rep(document.title); if (t !== document.title) document.title = t;
  if (record && list.length) undo.push({ t: 'text', list });
  return c;
}
function watch(on) {
  observer?.disconnect(); observer = null;
  if (!rules.length) return;
  doReplace(rules, false);
  if (!on || !document.body) return;
  let timer;
  const opts = { childList: true, subtree: true, characterData: true };
  observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { observer.disconnect(); doReplace(rules, false); observer.observe(document.body, opts); }, 250);
  });
  observer.observe(document.body, opts);
}

function snapshot() {
  const b = document.body.cloneNode(true);
  b.querySelectorAll('script, noscript').forEach(n => n.remove());
  return { html: b.innerHTML, title: document.title };
}
function pageHtml() {
  const c = document.documentElement.cloneNode(true);
  c.querySelectorAll('ep-ui, script').forEach(n => n.remove());
  c.removeAttribute('data-ep-outline'); c.removeAttribute('data-ep-nodrag');
  const h = c.querySelector('head');
  if (h && !h.querySelector('base')) { const b = document.createElement('base'); b.href = location.href; h.prepend(b); }
  return '<!DOCTYPE html>\n' + c.outerHTML;
}

const state = () => ({ edit: document.designMode === 'on', mode, undo: undo.length, last: lastFx.type });

chrome.runtime.onMessage.addListener((m, _s, send) => {
  if (!m.cmd) return;
  const R = {
    state: () => {},
    edit: () => setEdit(m.v ?? document.designMode !== 'on'),
    pick: () => {
      if (applySelection(m.v)) return { applied: true };
      setPick(mode === m.v ? null : m.v);
    },
    undo: doUndo,
    clear: clearFx,
    count: () => ({ n: count(mkRe(m.q, m.rx, m.cs)) }),
    replace: () => ({ n: doReplace([{ re: mkRe(m.q, m.rx, m.cs), r: m.r, rx: m.rx }], true) }),
    rules: () => { rules = m.rules.map(x => ({ re: mkRe(x.q, x.rx, x.cs), r: x.r, rx: x.rx })); watch(m.observe); },
    snap: snapshot,
    html: () => ({ html: pageHtml() }),
    ui: () => { host.style.display = m.v ? '' : 'none'; }
  };
  let out;
  try { out = R[m.cmd]?.(); } catch (e) { out = { error: e.message }; }
  send({ ...state(), ...(out && typeof out === 'object' ? out : {}) });
});

mount();
})();
