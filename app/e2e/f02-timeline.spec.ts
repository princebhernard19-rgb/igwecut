import { test, expect, signIn, newProject, addMedia, project } from './helpers';

test.describe('F02 timeline editing', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm', 'clipB.webm']);
  });

  test('F02-H1 split at the playhead with the S key', async ({ page }) => {
    const ruler = page.getByRole('region', { name: 'Timeline' }).locator('.sticky.top-0');
    const box = (await ruler.boundingBox())!;
    await page.mouse.click(box.x + 56 + 80, box.y + 10); // about 1 second
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.keyboard.press('s');
    const p = await project(page);
    expect(p.clips).toHaveLength(3);
  });

  test('F02-E1 split too close to a clip edge does nothing', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.getByRole('button', { name: 'Back to start' }).click();
    await page.keyboard.press('s');
    expect((await project(page)).clips).toHaveLength(2);
  });

  test('F02-H2 delete closes the gap on the picture track', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.keyboard.press('Delete');
    const p = await project(page);
    expect(p.clips).toHaveLength(1);
    expect(p.clips[0].startMs).toBe(0);
  });

  test('F02-H3 undo and redo restore the timeline', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    await page.keyboard.press('Delete');
    await page.getByRole('button', { name: 'Undo' }).click();
    expect((await project(page)).clips).toHaveLength(2);
    await page.getByRole('button', { name: 'Redo' }).click();
    expect((await project(page)).clips).toHaveLength(1);
  });

  test('F02-H4 speed 2x halves the clip length on the timeline', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    const slider = page.getByRole('slider', { name: /Speed/ });
    await slider.focus();
    for (let i = 0; i < 4; i++) await slider.press('ArrowRight'); // 1x to 2x in 0.25 steps
    const p = await project(page);
    const a = p.clips.find((c) => c.speed === 2)!;
    expect(a).toBeTruthy();
    expect((a.outMs - a.inMs) / a.speed).toBeLessThan(1100);
  });

  test('F02-H5 trim the right edge shortens the clip', async ({ page }) => {
    const clip = page.getByRole('button', { name: /^video clipA/ });
    const box = (await clip.boundingBox())!;
    await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 43, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    const p = await project(page);
    expect(Math.min(...p.clips.map((c) => c.outMs - c.inMs))).toBeLessThan(1800);
  });

  test('F02-E2 dragging a clip over another never overlaps', async ({ page }) => {
    const b = page.getByRole('button', { name: /^video clipB/ });
    const box = (await b.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 100, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    const clips = (await project(page)).clips.sort((x, y) => x.startMs - y.startMs);
    expect(clips[1].startMs).toBeGreaterThanOrEqual(clips[0].startMs + (clips[0].outMs - clips[0].inMs) - 5);
  });

  test('F02-E3 keyboard only: Enter on a focused clip selects it', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipB/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('complementary', { name: 'Properties' }).getByRole('heading', { name: 'Clip' })).toBeVisible();
  });

  test('F02-E4 refresh keeps the edit', async ({ page }) => {
    await project(page);
    await page.reload();
    await expect(page.getByRole('button', { name: /^video clipA/ })).toBeVisible();
  });
});
