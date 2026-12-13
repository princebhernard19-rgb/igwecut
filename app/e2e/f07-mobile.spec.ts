import { test, expect, signIn, newProject, fixture } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function expectNoSidewaysScroll(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('F07 mobile editor', () => {
  test('F07-H1 phone layout: tabs, media, properties sheet, timeline', async ({ page }) => {
    await signIn(page);
    await expectNoSidewaysScroll(page);
    await newProject(page);
    await expectNoSidewaysScroll(page);

    // Export stays on screen and tappable
    const exportBtn = page.getByRole('button', { name: 'Export' });
    await expect(exportBtn).toBeVisible();
    const eb = await exportBtn.boundingBox();
    expect(eb!.x + eb!.width).toBeLessThanOrEqual(390);
    expect(eb!.height).toBeGreaterThanOrEqual(40);

    // Bottom tab bar: all five tools, large targets
    for (const name of ['Media', 'Audio', 'Text', 'Stickers', 'Templates']) {
      const tab = page.getByRole('tab', { name });
      await expect(tab).toBeVisible();
      const box = await tab.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(48);
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    }

    // Timeline visible under the preview
    await expect(page.getByLabel('Timeline')).toBeVisible();
    await expect(page.getByLabel(/Video preview/)).toBeVisible();

    // Open the Media sheet and add a clip
    await page.getByRole('tab', { name: 'Media' }).tap();
    await page.getByLabel('Upload files').setInputFiles(fixture('clipA.webm'));
    const add = page.getByRole('button', { name: 'Add clipA.webm to timeline' });
    await expect(add).toBeVisible();
    await add.tap();

    // Adding selects the clip and opens the properties sheet
    await expect(page.getByRole('heading', { name: 'Clip' })).toBeVisible();
    await page.getByRole('button', { name: 'Close properties' }).tap();
    await expect(page.getByRole('heading', { name: 'Clip' })).toBeHidden();

    // Tapping the clip on the timeline opens its sheet; closing it leaves
    // an Edit button to reopen it without reselecting.
    await page.getByRole('button', { name: /clipA\.webm, starts/ }).tap();
    await expect(page.getByRole('heading', { name: 'Clip' })).toBeVisible();
    await page.getByRole('button', { name: 'Close properties' }).tap();
    await page.getByRole('button', { name: 'Edit', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Clip' })).toBeVisible();
    await expect(page.getByText('Remove background (auto cutout)')).toBeVisible();
    await page.getByRole('button', { name: 'Close properties' }).tap();

    // Tool sheets open and close without squeezing the editor off-screen
    await page.getByRole('tab', { name: 'Templates' }).tap();
    await expect(page.getByRole('button', { name: /Use .* template/ }).first()).toBeVisible();
    await page.getByRole('tab', { name: 'Templates' }).tap();
    await expect(page.getByRole('button', { name: /Use .* template/ }).first()).toBeHidden();
    await expectNoSidewaysScroll(page);
  });

  test('F07-E1 welcome and editor fit a small phone (360x740)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/welcome');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/edit like royalty/i);
    await expect(page.getByText(/built for phones too/)).toBeAttached();
    await expectNoSidewaysScroll(page);
    await signIn(page);
    await newProject(page);
    await expect(page.getByRole('tab', { name: 'Templates' })).toBeVisible();
    await expect(page.getByLabel('Timeline')).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
