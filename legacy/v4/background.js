const ACTIONS = {
  'toggle-edit':    { cmd: 'edit',  title: 'הפעלה / כיבוי עריכת טקסט' },
  'pick-blur':      { cmd: 'pick', v: 'blur',      title: 'טשטוש רכיבים' },
  'pick-redact':    { cmd: 'pick', v: 'redact',    title: 'השחרת רכיבים' },
  'pick-highlight': { cmd: 'pick', v: 'highlight', title: 'סימון במרקר' },
  'pick-color':     { cmd: 'pick', v: 'color',     title: 'צבע טקסט' },
  'pick-frame':     { cmd: 'pick', v: 'frame',     title: 'מסגרת סביב רכיב' },
  'pick-shot':      { cmd: 'pick', v: 'shot',      title: 'צילום רכיב' },
  'pick-hide':      { cmd: 'pick', v: 'hide',      title: 'הסתרת רכיבים' },
  'pick-delete':    { cmd: 'pick', v: 'delete',    title: 'מחיקת רכיבים' },
  'pick-image':     { cmd: 'pick', v: 'image',     title: 'החלפת תמונה' },
  'undo':           { cmd: 'undo',  title: 'ביטול הפעולה האחרונה' }
};

async function run(tab, msg) {
  if (!tab?.id) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    await chrome.tabs.sendMessage(tab.id, msg);
  } catch {
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#B3261E' });
    chrome.action.setBadgeText({ tabId: tab.id, text: '✕' });
    setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: '' }), 1500);
  }
}

chrome.commands.onCommand.addListener((name, tab) => {
  const a = ACTIONS[name];
  if (a) run(tab, { cmd: a.cmd, v: a.v });
});

chrome.runtime.onInstalled.addListener(() => {
  syncRestore();
  chrome.contextMenus.removeAll(() => {
    for (const [id, a] of Object.entries(ACTIONS)) {
      chrome.contextMenus.create({ id, title: a.title, contexts: ['page', 'selection', 'image', 'link'] });
    }
  });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  const a = ACTIONS[info.menuItemId];
  if (a) run(tab, { cmd: a.cmd, v: a.v });
});

// תג על הסמל לפי מצב הדף
chrome.runtime.onMessage.addListener((m, sender) => {
  if (m.badge === undefined || !sender.tab) return;
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#2563EB' });
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: m.badge });
});

// כללי החלפה שמורים: מוחלים בכל טעינה של אתר שיש לו הרשאה
chrome.tabs.onUpdated.addListener(async (tabId, ch, tab) => {
  if (ch.status === 'loading') chrome.action.setBadgeText({ tabId, text: '' });
  if (ch.status !== 'complete' || !/^https?:/.test(tab.url || '')) return;
  const u = new URL(tab.url), key = 'rules:' + u.hostname;
  const d = (await chrome.storage.local.get(key))[key];
  if (!d?.auto || !d.list?.length) return;
  if (!(await chrome.permissions.contains({ origins: [`${u.protocol}//${u.hostname}/*`] }))) return;
  run(tab, { cmd: 'rules', rules: d.list, observe: true });
});

// רישום סקריפט שמציג את הגרסה השמורה של דפים, בלי צורך לפתוח את התוסף
async function syncRestore() {
  const all = await chrome.storage.local.get(null);
  const pats = [...new Set(Object.keys(all).filter(k => k.startsWith('page:'))
    .map(k => { const u = new URL(k.slice(5)); return `${u.protocol}//${u.hostname}/*`; }))];
  try { await chrome.scripting.unregisterContentScripts({ ids: ['ep-restore'] }); } catch {}
  if (pats.length) try {
    await chrome.scripting.registerContentScripts([{ id: 'ep-restore', js: ['restore.js'], matches: pats, runAt: 'document_start' }]);
  } catch (e) { console.warn(e); }
}
chrome.runtime.onMessage.addListener((m, _s, send) => {
  if (m.syncRestore) { syncRestore().then(() => send(true)); return true; }
  if (m.capture && _s.tab) {
    chrome.tabs.captureVisibleTab(_s.tab.windowId, { format: 'png' })
      .then(url => send({ url }), e => send({ error: e.message }));
    return true;
  }
});
