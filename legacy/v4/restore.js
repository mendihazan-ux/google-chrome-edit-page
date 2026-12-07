// רץ בתחילת טעינת הדף: אם נשמרה לדף הזה גרסה ערוכה — מציג אותה
(async () => {
  const k = 'page:' + location.href.split('#')[0];
  const d = (await chrome.storage.local.get(k))[k];
  if (!d) return;
  const hide = document.createElement('style');
  hide.textContent = 'html{visibility:hidden!important}';
  document.documentElement.append(hide);
  const show = () => hide.remove();
  const apply = () => {
    if (!document.body) return;
    if (document.body.innerHTML !== d.html) document.body.innerHTML = d.html;
    if (d.title) document.title = d.title;
  };
  const ready = () => { apply(); show(); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ready, { once: true }) : ready();
  // אתרים שבונים את התוכן ב־JavaScript אחרי הטעינה: מחילים שוב
  addEventListener('load', () => { apply(); setTimeout(apply, 800); setTimeout(apply, 2500); }, { once: true });
  setTimeout(show, 6000);
})();
