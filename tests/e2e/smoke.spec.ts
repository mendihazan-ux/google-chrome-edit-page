import { test, expect } from './fixtures';

test('ה-popup נפתח ומקבל תשובה מהרקע', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.locator('#status')).toHaveText('Core פעיל');
  await expect(page.locator('#version')).toContainText('גרסה');
});
