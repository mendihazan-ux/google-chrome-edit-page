const $ = s => document.querySelector(s);
const ICONS = {
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9 9 0 0 1 12 5c5 0 9 5 9 7a12 12 0 0 1-2.4 3.2M6.5 6.6C4.4 8 3 10.3 3 12c0 2 4 7 9 7a9 9 0 0 0 4.1-1"/>',
  drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M9 14a3 3 0 0 0 3 3" opacity=".5"/>',
  bar: '<rect x="3" y="9" width="18" height="6" rx="1.5" fill="currentColor"/><path d="M5 5h10M5 19h7"/>',
  mark: '<path d="M14 5l5 5-7 7H7v-5zM4 20h9"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  eraser: '<path d="M4 16l9-9 7 7-6 6H8zM12 20h8"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  ink: '<path d="M6 18L11 5h2l5 13M8 13h8"/><path d="M4 21h16" stroke-width="3"/>',
  frame: '<rect x="4" y="5" width="16" height="14" rx="2" stroke-dasharray="3 2.5"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
  reload: '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5M20 4v4.5h-4.5"/>'
};
document.querySelectorAll('[data-i]').forEach(b =>
  b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24">${ICONS[b.dataset.i]}</svg>`));

let tab, st = {}, host = '';
const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); };

async function send(cmd, extra = {}) {
  st = await chrome.tabs.sendMessage(tab.id, { cmd, ...extra });
  render();
  return st;
}
function render() {
  $('#edit').checked = st.edit;
  $('#status').textContent = st.edit ? 'עריכה פעילה. לחצו על כל טקסט בדף' : 'כל טקסט בדף יהפוך לניתן לעריכה';
  document.querySelectorAll('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === st.mode));
  $('#undo').disabled = !st.undo && !st.edit;
  showTune(st.mode || lastTool);
}
let lastTool = null;
function showTune(tool) {
  let any = false;
  document.querySelectorAll('#tune [data-for]').forEach(r => { const on = !!tool && r.dataset.for.split(' ').includes(tool); r.classList.toggle('show', on); any ||= on; });
  $('#tune').hidden = !any;
}

// ---- כללים שמורים ----
const key = () => 'rules:' + host;
const getRules = async () => (await chrome.storage.local.get(key()))[key()] || { auto: false, list: [] };
const setRules = d => chrome.storage.local.set({ [key()]: d });
function renderRules(d) {
  $('#rulesBox').hidden = !d.list.length;
  $('#auto').checked = d.auto;
  $('#rules').innerHTML = '';
  d.list.forEach((x, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><button title="מחיקת הכלל">×</button>';
    li.firstChild.textContent = `${x.q}  ←  ${x.r || '(ריק)'}`;
    li.lastChild.onclick = async () => { d.list.splice(i, 1); await setRules(d); renderRules(d); send('rules', { rules: d.list, observe: d.auto }); };
    $('#rules').append(li);
  });
}
const pattern = () => { const u = new URL(tab.url); return `${u.protocol}//${u.hostname}/*`; };
const pageKey = () => 'page:' + tab.url.split('#')[0];

async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    host = new URL(tab.url).hostname;
  } catch { document.body.classList.add('blocked'); return; }
  await send('state');
  loadCfg();
  if (/^https?:/.test(tab.url)) { renderRules(await getRules()); renderKept(); }
  else { $('#save').disabled = $('#keep').disabled = true; }
}

$('#edit').onchange = e => send('edit', { v: e.target.checked });
document.querySelectorAll('.tool').forEach(b => b.onclick = async () => {
  const r = await send('pick', { v: b.dataset.tool });
  if (r.applied) { lastTool = b.dataset.tool; render(); return toast('הוחל על הטקסט המסומן. אפשר לכוונן כאן'); }
  if (st.mode) window.close(); // סוגרים כדי שאפשר יהיה ללחוץ על הדף
});
$('#undo').onclick = () => send('undo');
$('#clear').onclick = async () => { await send('clear'); toast('האפקטים הוסרו'); };

// הגדרות נשמרות ב־storage והדף מתעדכן מיד
const DEF = { blur: 6, color: '#fde047', ink: '#dc2626', spell: false, outline: false, links: true };
async function loadCfg() {
  const c = await chrome.storage.sync.get(DEF);
  $('#blur').value = c.blur; $('#blurV').textContent = c.blur + 'px';
  ['spell', 'outline', 'links'].forEach(k => $('#' + k).checked = c[k]);
  markColor('color', c.color); markColor('ink', c.ink);
}
const PAL = { color: ['#fde047', '#86efac', '#f9a8d4', '#93c5fd', '#fdba74'], ink: ['#dc2626', '#2563eb', '#16a34a', '#111827', '#ffffff'] };
document.querySelectorAll('.colors').forEach(box => {
  const k = box.dataset.k;
  box.innerHTML = PAL[k].map(c => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('') + '<input type="color" title="צבע אחר">';
  box.querySelectorAll('button').forEach(b => b.onclick = () => { chrome.storage.sync.set({ [k]: b.dataset.c }); markColor(k, b.dataset.c); });
  box.querySelector('input').oninput = e => { chrome.storage.sync.set({ [k]: e.target.value }); markColor(k, e.target.value); };
});
function markColor(k, c) {
  const box = document.querySelector(`.colors[data-k="${k}"]`); let found = false;
  box.querySelectorAll('button').forEach(b => { const on = b.dataset.c === c; b.classList.toggle('on', on); found ||= on; });
  const inp = box.querySelector('input'); inp.value = c; inp.classList.toggle('on', !found);
}
$('#blur').oninput = e => { $('#blurV').textContent = e.target.value + 'px'; chrome.storage.sync.set({ blur: +e.target.value }); };
['spell', 'outline', 'links'].forEach(k => $('#' + k).onchange = e => chrome.storage.sync.set({ [k]: e.target.checked }));

// גרסה קבועה של הדף
async function renderKept() {
  const d = (await chrome.storage.local.get(pageKey()))[pageKey()];
  $('#kept').hidden = !d;
  $('#keep').textContent = d ? 'עדכון הגרסה השמורה למצב הנוכחי' : 'שמירת הדף כפי שהוא עכשיו';
  if (d) $('#keptTxt').textContent = '✓ גרסה ערוכה מוצגת בדף זה מאז ' + new Date(d.at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
}
$('#keep').onclick = async () => {
  const ok = await chrome.permissions.request({ origins: [pattern()] });
  if (!ok) return toast('בלי הרשאה לאתר אי אפשר להציג את הגרסה אוטומטית');
  const s = await send('snap');
  await chrome.storage.local.set({ [pageKey()]: { html: s.html, title: s.title, at: Date.now() } });
  await chrome.runtime.sendMessage({ syncRestore: true });
  renderKept(); toast('נשמר. הדף יוצג כך בכל כניסה');
};
$('#unkeep').onclick = async () => {
  await chrome.storage.local.remove(pageKey());
  await chrome.runtime.sendMessage({ syncRestore: true });
  chrome.tabs.reload(tab.id); window.close();
};

// חיפוש: ספירה חיה
const findArgs = () => ({ q: $('#q').value, r: $('#r').value, rx: $('#rx').checked, cs: $('#cs').checked });
let ct;
async function liveCount() {
  const a = findArgs(), c = $('#count');
  if (!a.q) { c.textContent = ''; return; }
  const res = await send('count', a);
  c.classList.toggle('bad', !!res.error);
  c.textContent = res.error ? 'ביטוי לא תקין' : res.n === 0 ? 'אין תוצאות' : `${res.n} תוצאות`;
}
['#q', '#rx', '#cs'].forEach(s => $(s).addEventListener('input', () => { clearTimeout(ct); ct = setTimeout(liveCount, 200); }));
$('#replace').onclick = async () => {
  const a = findArgs(); if (!a.q) return $('#q').focus();
  const res = await send('replace', a);
  toast(res.error ? 'ביטוי לא תקין' : `הוחלפו ${res.n} מופעים`);
  liveCount();
};
$('#save').onclick = async () => {
  const a = findArgs(); if (!a.q) return $('#q').focus();
  const ok = await chrome.permissions.request({ origins: [pattern()] });
  const d = await getRules();
  d.list.push(a); if (ok) d.auto = true;
  await setRules(d); renderRules(d);
  await send('rules', { rules: d.list, observe: d.auto });
  toast(ok ? 'נשמר. יוחל בכל כניסה לאתר' : 'נשמר, אבל בלי הרשאה לא יוחל אוטומטית');
  liveCount();
};
$('#auto').onchange = async e => {
  const d = await getRules();
  d.auto = e.target.checked && await chrome.permissions.request({ origins: [pattern()] });
  e.target.checked = d.auto;
  await setRules(d);
  send('rules', { rules: d.list, observe: d.auto });
};

// צילום מסך בלי הממשק הצף
async function capture() {
  await send('ui', { v: false });
  await new Promise(r => setTimeout(r, 80));
  try { return await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }); }
  finally { await send('ui', { v: true }); }
}
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
$('#shot').onclick = async () => {
  const url = await capture();
  await chrome.downloads.download({ url, filename: `${host || 'page'}-${stamp()}.png` });
  toast('הצילום נשמר');
};
$('#copy').onclick = async () => {
  const url = await capture();
  const blob = await (await fetch(url)).blob();
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  toast('הצילום הועתק ללוח');
};
$('#html').onclick = async () => {
  const { html } = await send('html');
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  await chrome.downloads.download({ url, filename: `${host || 'page'}-${stamp()}.html` });
  toast('הקובץ נשמר');
};
$('#reload').onclick = () => { chrome.tabs.reload(tab.id); window.close(); };
$('#keys').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
$('#shotEl').onclick = async () => { await send('pick', { v: 'shot' }); window.close(); };
chrome.commands.getAll(cmds => {
  $('#kbd').innerHTML = '';
  cmds.filter(c => c.description).forEach(c => {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><kbd></kbd>';
    li.firstChild.textContent = c.description;
    li.lastChild.textContent = c.shortcut || 'לא הוגדר';
    if (!c.shortcut) li.lastChild.classList.add('none');
    $('#kbd').append(li);
  });
});

init();
