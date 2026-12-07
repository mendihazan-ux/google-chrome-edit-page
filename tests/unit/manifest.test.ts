import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

const manifest = JSON.parse(fs.readFileSync('public/manifest.json', 'utf8'));
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

// רשימה סגורה: הרשאה חדשה דורשת עדכון מכוון של הבדיקה (עקרון ההרשאות המינימליות).
const ALLOWED = ['activeTab', 'scripting', 'storage', 'unlimitedStorage', 'contextMenus', 'sidePanel', 'downloads', 'offscreen'];

describe('manifest', () => {
  it('הוא Manifest V3', () => expect(manifest.manifest_version).toBe(3));
  it('משתמש רק בהרשאות מאושרות', () => {
    for (const p of manifest.permissions) expect(ALLOWED).toContain(p);
  });
  it('לא מבקש גישה קבועה לכל האתרים', () => {
    expect(manifest.host_permissions ?? []).toEqual([]);
  });
  it('גרסת החבילה תקינה', () => expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/));
  it('כל האייקונים שבמניפסט נוצרים בבנייה', async () => {
    // @ts-expect-error סקריפט JS בלי טיפוסים
    const { SIZES } = await import('../../scripts/icons.mjs');
    for (const f of Object.values(manifest.icons) as string[]) expect(SIZES.map((s: number) => `icons/${s}.png`)).toContain(f);
  });
});
