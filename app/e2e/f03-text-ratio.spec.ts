import { test, expect, signIn, newProject, addMedia, project } from './helpers';

test.describe('F03 text and project settings', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await newProject(page);
    await addMedia(page, ['clipA.webm']);
  });

  test('F03-H1 add text and edit its words', async ({ page }) => {
    await page.getByRole('tab', { name: 'Text' }).click();
    await page.getByRole('button', { name: 'Add text' }).click();
    await page.getByLabel('Words').fill('Hello');
    expect((await project(page)).texts[0].content).toBe('Hello');
  });

  test('F03-E1 very long text and emoji are stored intact', async ({ page }) => {
    await page.getByRole('tab', { name: 'Text' }).click();
    await page.getByRole('button', { name: 'Add text' }).click();
    const long = 'Café 🎬 ' + 'long words '.repeat(60);
    await page.getByLabel('Words').fill(long);
    expect((await project(page)).texts[0].content).toBe(long);
  });

  test('F03-H2 changing the shape updates the preview', async ({ page }) => {
    const b = (await page.getByRole('button', { name: /^video clipA/ }).boundingBox())!;
    await page.mouse.click(b.x + b.width + 120, b.y + b.height / 2); // empty lane space clears the selection
    await page.getByRole('group', { name: 'Aspect ratio' }).getByRole('button', { name: '16:9' }).click();
    expect((await project(page)).ratio).toBe('16:9');
    const size = await page.getByLabel(/Video preview/).evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
    expect(size[0]).toBeGreaterThan(size[1]);
  });

  test('F03-H3 volume slider changes the clip volume', async ({ page }) => {
    await page.getByRole('button', { name: /^video clipA/ }).click();
    const v = page.getByRole('slider', { name: /Volume/ });
    await v.focus();
    await v.press('ArrowLeft');
    expect((await project(page)).clips[0].volume).toBeLessThan(1);
  });
});
