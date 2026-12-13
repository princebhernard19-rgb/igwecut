import { test, expect, signIn, newProject, addMedia, project, a11y } from './helpers';

type P = Awaited<ReturnType<typeof project>> & {
  clips: { chromaEnabled?: boolean; chromaColor?: string; bgRemove?: boolean; brightness?: number; scale?: number; filter?: string }[];
  texts: { content: string; kind?: string; anim?: string }[];
};
const proj = (page: import('@playwright/test').Page) => project(page) as Promise<P>;

test.describe('F06 chroma key, background removal, templates, adjust', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await newProject(page);
  });

  test('F06-H1 chroma key controls appear and persist', async ({ page }) => {
    await addMedia(page, ['clipA.webm']);
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await expect(page.getByLabel('Remove background (auto cutout)')).toBeVisible();
    await page.getByLabel('Chroma key (green screen)').check();
    await expect(page.getByLabel('Chroma key colour')).toBeVisible();
    await expect(page.getByLabel(/Similarity/)).toBeVisible();
    await expect(page.getByLabel(/Smoothness/)).toBeVisible();
    const p = await proj(page);
    expect(p.clips[0].chromaEnabled).toBe(true);
    expect(p.clips[0].chromaColor).toBe('#00b140');
  });

  test('F06-H2 background removal toggle is present with honest copy', async ({ page }) => {
    await addMedia(page, ['clipA.webm']);
    await page.getByRole('button', { name: /^video clipA/ }).click();
    const toggle = page.getByLabel('Remove background (auto cutout)');
    await expect(toggle).toBeVisible();
    await expect(toggle).not.toBeChecked();
    // Not switched on here: the cutout model loads from a CDN, which the test
    // browser cannot reach. Presence and default-off are what we can prove.
  });

  test('F06-H3 template applies on an empty project and undoes in one step', async ({ page }) => {
    await page.getByRole('tab', { name: 'Templates' }).click();
    await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible();
    await page.getByRole('button', { name: 'Use Reel Intro template' }).click();
    await expect(page.getByRole('status')).toContainText('Reel Intro applied');
    const p = await proj(page);
    expect(p.ratio).toBe('9:16');
    expect(p.texts.map((t) => t.content)).toContain('WAIT FOR IT…');
    expect(p.texts.some((t) => t.anim === 'pop')).toBe(true);
    await page.getByRole('button', { name: 'Undo' }).click();
    const after = await proj(page);
    expect(after.texts).toHaveLength(0);
  });

  test('F06-H4 template styles existing clips', async ({ page }) => {
    await addMedia(page, ['clipA.webm', 'clipB.webm']);
    await page.getByRole('tab', { name: 'Templates' }).click();
    await page.getByRole('button', { name: 'Use Business Ad template' }).click();
    const p = await proj(page);
    expect(p.ratio).toBe('16:9');
    expect(p.clips.every((c) => c.filter === 'warm')).toBe(true);
    expect(p.texts.map((t) => t.content)).toContain('Your Business Name');
  });

  test('F06-H5 adjust, transform and text animation controls persist', async ({ page }) => {
    await addMedia(page, ['clipA.webm']);
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await expect(page.getByLabel(/Brightness/)).toBeVisible();
    await expect(page.getByLabel(/Saturation/)).toBeVisible();
    await expect(page.getByLabel(/Scale/)).toBeVisible();
    await expect(page.getByLabel(/Opacity/)).toBeVisible();
    await expect(page.getByLabel(/Rotation/)).toBeVisible();
    await page.getByLabel(/Brightness/).fill('130');
    await page.getByLabel(/Scale/).fill('80');
    const p = await proj(page);
    expect(p.clips[0].brightness).toBe(130);
    expect(p.clips[0].scale).toBe(80);

    await page.getByRole('tab', { name: 'Text' }).click();
    await page.getByRole('button', { name: 'Add text' }).click();
    await page.getByRole('group', { name: 'Text animation' }).getByRole('button', { name: 'Pop' }).click();
    const after = await proj(page);
    expect(after.texts[0].anim).toBe('pop');
  });

  test('F06-A1 accessibility on the templates tab', async ({ page }) => {
    await page.getByRole('tab', { name: 'Templates' }).click();
    expect(await a11y(page)).toEqual([]);
  });
});
