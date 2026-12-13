import { test, expect, signIn, newProject, fixture } from './helpers';

// Regression: iOS Safari can stall forever on the thumbnail seek for HEVC
// clips. Upload must still complete (without a thumbnail) via the timeout.
test('F08 upload completes even when video seek never fires', async ({ page }) => {
  await signIn(page);
  await newProject(page);
  await page.evaluate(() => {
    // Simulate a browser where seeking never completes and no frame loads.
    const proto = HTMLMediaElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, 'currentTime')!;
    Object.defineProperty(proto, 'currentTime', {
      configurable: true,
      get: desc.get,
      set() { /* seek swallowed, seeked never fires */ },
    });
    // The probe element is detached, so block the loadeddata shortcut by
    // reporting no frame data; only the thumbnail timeout can resolve.
    Object.defineProperty(proto, 'readyState', { configurable: true, get: () => 1 });
  });
  await page.getByLabel('Upload files').setInputFiles(fixture('clipA.webm'));
  await expect(page.getByRole('button', { name: 'Add clipA.webm to timeline' })).toBeAttached({ timeout: 8000 });
});
