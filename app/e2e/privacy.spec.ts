import { test, expect, a11y } from './helpers';
test('F12-H1 privacy page lists the processors and passes axe', async ({ page }) => {
  await page.goto('/welcome');
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  await expect(page.getByText('Cloudflare R2')).toBeVisible();
  await expect(page.getByText('Supabase')).toBeVisible();
  expect(await a11y(page)).toEqual([]);
});
