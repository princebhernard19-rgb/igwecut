import { test, expect, signIn, newProject, addMedia, project, a11y } from './helpers';

type P = Awaited<ReturnType<typeof project>> & {
  clips: { startMs: number; transitionIn?: string; transitionMs?: number }[];
  texts: { content: string; kind?: string }[];
};
const proj = (page: import('@playwright/test').Page) => project(page) as Promise<P>;

test.describe('F05 captions, voice, stickers, wipes', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm', 'clipB.webm']);
  });

  test('F05-H1 wipe transition overlaps the previous clip', async ({ page }) => {
    const before = await proj(page);
    const secondStart = [...before.clips].sort((a, b) => a.startMs - b.startMs)[1].startMs;
    await page.getByRole('button', { name: /^video clipB/ }).click();
    await page.getByRole('group', { name: 'Transition' }).getByRole('button', { name: 'Wipe →' }).click();
    const after = await proj(page);
    const wiped = after.clips.find((c) => c.transitionIn === 'wipe-right')!;
    expect(wiped.transitionMs).toBe(600);
    expect(wiped.startMs).toBe(secondStart - 600);
  });

  test('F05-H2 sticker lands on the text track', async ({ page }) => {
    await page.getByRole('tab', { name: 'Stickers' }).click();
    await page.getByRole('button', { name: 'Add ⭐ sticker' }).click();
    await page.getByRole('button', { name: 'TOP TIP' }).click();
    const p = await proj(page);
    expect(p.texts.filter((t) => t.kind === 'sticker').map((t) => t.content)).toEqual(['⭐', 'TOP TIP']);
    await expect(page.getByRole('heading', { name: 'Sticker', exact: true })).toBeVisible();
  });

  test('F05-H3 auto captions panel offers timeline clips', async ({ page }) => {
    await page.getByRole('tab', { name: 'Text' }).click();
    await expect(page.getByRole('heading', { name: 'Auto captions' })).toBeVisible();
    await expect(page.getByLabel('Clip to caption')).toContainText('clipA.webm');
    await expect(page.getByRole('button', { name: 'Make captions' })).toBeEnabled();
  });

  test('F05-H4 voiceover and text to speech controls are present', async ({ page }) => {
    await page.getByRole('tab', { name: 'Audio' }).click();
    await expect(page.getByRole('heading', { name: 'Voiceover' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Record voiceover' })).toBeEnabled();
    await page.getByLabel('Words to speak').fill('Hello from IgweCut.');
    await expect(page.getByRole('button', { name: 'Speak and add at playhead' })).toBeEnabled();
  });

  test('F05-A1 accessibility on the stickers tab', async ({ page }) => {
    await page.getByRole('tab', { name: 'Stickers' }).click();
    expect(await a11y(page)).toEqual([]);
  });
});
