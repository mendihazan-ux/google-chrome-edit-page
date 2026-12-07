// נקודת כניסה לסקריפט הדף. מוזרק רק לפי דרישה (activeTab), לא לכל אתר.
// מנוע הפעולות והסרגל הצף ייכנסו לכאן בהמשך שלב 1.
declare global { interface Window { __SITE_EDIT__?: boolean } }
if (!window.__SITE_EDIT__) window.__SITE_EDIT__ = true;
export {};
