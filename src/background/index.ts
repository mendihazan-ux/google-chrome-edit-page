import { isMsg, type MsgResponse } from '../contracts';

// בשלד: מענה ל-ping בלבד, כדי שהבדיקות יוודאו שה-service worker חי.
// אפיק ההודעות המלא נבנה במשימה 2.
chrome.runtime.onMessage.addListener((msg: unknown, _sender, send) => {
  if (!isMsg(msg)) return;
  if (msg.t === 'core.ping') {
    const res: MsgResponse['core.ping'] = { ok: true, version: __VERSION__ };
    send(res);
  }
});
