import { test, expect, signIn, newProject, addMedia, project, a11y } from './helpers';

test.describe('F01 make and export a short video', () => {
  test('F01-H1 upload, cut, title, music, export, download', async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm', 'clipB.webm', 'music.ogg']);
    await page.getByRole('button', { name: /^audio .*music\.ogg/ }).click();
    await page.keyboard.press('Home').catch(() => {});
    await page.getByRole('button', { name: 'Back to start' }).click();
    await page.getByRole('tab', { name: 'Text' }).click();
    await page.getByRole('button', { name: 'Add text' }).click();
    await page.getByLabel('Words').fill('Hello there');
    await page.getByRole('button', { name: 'Export' }).first().click();
    await page.getByLabel('Quality').selectOption('480');
    await page.getByRole('dialog').getByRole('button', { name: 'Export' }).click();
    await expect(page.getByRole('link', { name: 'Download' })).toBeVisible({ timeout: 40_000 });
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download' }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
    const p = await project(page);
    expect(p.clips).toHaveLength(3);
    expect(p.texts[0].content).toBe('Hello there');
  });

  test('F01-E1 export is disabled on an empty project', async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await expect(page.getByRole('button', { name: 'Export' }).first()).toBeDisabled();
    await expect(page.getByText('Add a clip to see it here')).toBeVisible();
  });

  test('F01-E2 cancel during export returns to the editor', async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm']);
    await page.getByRole('button', { name: 'Export' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Export' }).click();
    await page.getByRole('button', { name: 'Cancel export' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('F01-N1 a text file is refused with a clear message', async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await page.getByLabel('Upload files').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
    await expect(page.getByRole('alert').filter({ hasText: 'is not a video, audio or image file' })).toBeVisible();
  });

  test('F01-N2 a broken video file is refused', async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await page.getByLabel('Upload files').setInputFiles({ name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
    await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible();
  });

  test('F01-A1 accessibility: editor with media', async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm', 'music.ogg']);
    expect(await a11y(page), 'editor').toEqual([]);
  });
});
