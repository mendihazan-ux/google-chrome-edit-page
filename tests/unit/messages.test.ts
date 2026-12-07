import { describe, expect, it } from 'vitest';
import { isMsg } from '../../src/contracts';

describe('isMsg', () => {
  it('מזהה הודעה תקינה', () => expect(isMsg({ t: 'core.ping' })).toBe(true));
  it('דוחה קלט לא תקין', () => {
    for (const x of [null, undefined, 1, 'core.ping', {}, { t: 5 }]) expect(isMsg(x)).toBe(false);
  });
});
