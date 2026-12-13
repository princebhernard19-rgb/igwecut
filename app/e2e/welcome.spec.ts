import { test, expect, a11y } from './helpers';

test.describe('F11 landing page', () => {
  test('F11-H1 shows the pitch and leads to sign in', async ({ page }) => {
    await page.goto('/welcome');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/edit like royalty/i);
    await expect(page.getByRole('img', { name: /IgweCut editor/ })).toBeVisible();
    expect(await page.evaluate(() => (document.querySelector('img') as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.getByRole('link', { name: 'Start editing' }).first().click();
    await expect(page).toHaveURL(/\/signin/);
  });
  test('F11-E1 works at phone width without sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/welcome');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
  test('F11-A1 accessibility', async ({ page }) => {
    await page.goto('/welcome');
    expect(await a11y(page)).toEqual([]);
  });
});
