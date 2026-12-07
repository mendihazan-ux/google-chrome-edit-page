/** כל ההודעות בין חלקי התוסף. הודעה שלא מוגדרת כאן לא נשלחת. */
export type Msg =
  | { t: 'core.ping' };

export interface MsgResponse {
  'core.ping': { ok: true; version: string };
}

export function isMsg(x: unknown): x is Msg {
  return typeof x === 'object' && x !== null && typeof (x as { t?: unknown }).t === 'string';
}
