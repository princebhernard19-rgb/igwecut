import { test, expect, signIn, newProject, addMedia, project, a11y } from './helpers';

type P = Awaited<ReturnType<typeof project>> & { tracks: { id: string; kind: string; position: number }[]; clips: { trackId: string; filter?: string; fadeInMs?: number; fadeOutMs?: number; inMs: number; startMs: number }[] };
const proj = (page: import('@playwright/test').Page) => project(page) as Promise<P>;

test.describe('F04 effects, lanes, zoom', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm', 'clipB.webm']);
  });

  test('F04-H1 filter is stored and can be cleared', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.getByRole('group', { name: 'Filter' }).getByRole('button', { name: 'Mono' }).click();
    expect((await proj(page)).clips.find((c) => c.filter === 'mono')).toBeTruthy();
    await page.getByRole('group', { name: 'Filter' }).getByRole('button', { name: 'None' }).click();
    expect((await proj(page)).clips.some((c) => c.filter === 'mono')).toBe(false);
  });

  test('F04-H2 fade in and fade out sliders', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    const fi = page.getByRole('slider', { name: /Fade in/ });
    await fi.focus();
    for (let i = 0; i < 2; i++) await fi.press('ArrowRight');
    const fo = page.getByRole('slider', { name: /Fade out/ });
    await fo.focus();
    await fo.press('ArrowRight');
    const c = (await proj(page)).clips.find((x) => x.fadeInMs)!;
    expect(c.fadeInMs).toBe(500);
    expect(c.fadeOutMs).toBe(250);
  });

  test('F04-H3 a filter shows on the preview canvas', async ({ page }) => {
    const canvas = page.getByLabel(/Video preview/);
    const lum = () => canvas.evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let sat = 0;
      for (let i = 0; i < d.length; i += 400) sat += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
      return sat;
    });
    await page.getByRole('button', { name: 'Back to start' }).click();
    await page.waitForTimeout(600);
    const before = await lum();
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.getByRole('group', { name: 'Filter' }).getByRole('button', { name: 'Mono' }).click();
    await page.waitForTimeout(600);
    expect(await lum()).toBeLessThan(before * 0.3);
  });

  test('F04-H4 add a video layer and move a clip onto it', async ({ page }) => {
    await page.getByRole('button', { name: 'Add video layer' }).click();
    const p0 = await proj(page);
    expect(p0.tracks.filter((t) => t.kind === 'video')).toHaveLength(2);
    const newLane = page.locator('[data-track-kind="video"]').first(); // higher position shows first
    const lane = (await newLane.boundingBox())!;
    const clip = page.getByRole('button', { name: /^video clipB/ });
    const box = (await clip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10, lane.y + lane.height / 2, { steps: 8 });
    await page.mouse.up();
    const p = await proj(page);
    const topId = p.tracks.filter((t) => t.kind === 'video').sort((a, b) => b.position - a.position)[0].id;
    expect(p.clips.some((c) => c.trackId === topId)).toBe(true);
  });

  test('F04-E1 a video clip cannot be dropped on an audio lane', async ({ page }) => {
    const audio = (await page.locator('[data-track-kind="audio"]').first().boundingBox())!;
    const clip = page.getByRole('button', { name: /^video clipB/ });
    const box = (await clip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, audio.y + audio.height / 2, { steps: 8 });
    await page.mouse.up();
    const p = await proj(page);
    const audioIds = p.tracks.filter((t) => t.kind === 'audio').map((t) => t.id);
    expect(p.clips.some((c) => audioIds.includes(c.trackId))).toBe(false);
  });

  test('F04-E2 at most four lanes of a kind', async ({ page }) => {
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Add video layer' }).click();
    expect((await proj(page)).tracks.filter((t) => t.kind === 'video')).toHaveLength(4);
  });

  test('F04-H5 zoom in widens the timeline, zoom out narrows it', async ({ page }) => {
    const w = async () => (await page.getByRole('button', { name: /^video clipA/ }).boundingBox())!.width;
    const base = await w();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    expect(await w()).toBeGreaterThan(base * 1.3);
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    expect(await w()).toBeLessThan(base);
  });

  test('F04-H6 trim the left edge moves the in point', async ({ page }) => {
    const clip = page.getByRole('button', { name: /^video clipA/ });
    const box = (await clip.boundingBox())!;
    await page.mouse.move(box.x + 3, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 43, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    const c = (await proj(page)).clips.sort((a, b) => a.startMs - b.startMs)[0];
    expect(c.inMs).toBeGreaterThan(200);
  });

  test('F04-H7 duplicate adds a copy after the clip', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.getByRole('button', { name: 'Duplicate' }).click();
    expect((await proj(page)).clips).toHaveLength(3);
  });

  test('F04-A1 accessibility with a selected clip', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    expect(await a11y(page)).toEqual([]);
  });
});
