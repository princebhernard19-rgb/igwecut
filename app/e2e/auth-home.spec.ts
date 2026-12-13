import { test, expect, signIn, a11y } from './helpers';

test.describe('F00 sign in and home (S01, S02)', () => {
  test('F00-H1 sign in shows empty home', async ({ page }) => {
    await signIn(page);
    await expect(page.getByText('No projects yet')).toBeVisible();
  });
  test('F00-N1 invalid email is refused with a message', async ({ page }) => {
    await page.goto('/signin');
    await page.getByLabel('Email').fill('not-an-email');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  });
  test('F00-N2 signed out visit to home goes to sign in', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/signin/);
  });
  test('F00-N3 signed out visit to an editor goes to sign in', async ({ page }) => {
    await page.goto('/editor/00000000-0000-0000-0000-000000000000');
    await expect(page).toHaveURL(/\/signin/);
  });
  test('F00-E1 unknown project shows a friendly message', async ({ page }) => {
    await signIn(page);
    await page.goto('/editor/00000000-0000-0000-0000-000000000000');
    await expect(page.getByText('That project could not be found.')).toBeVisible();
  });
  test('F00-E2 another browser profile sees nothing (separate user data)', async ({ browser, page }) => {
    await signIn(page, 'one@example.test');
    await page.getByRole('button', { name: 'New video' }).first().click();
    const other = await browser.newContext();
    const p2 = await other.newPage();
    await signIn(p2, 'two@example.test');
    await expect(p2.getByText('No projects yet')).toBeVisible();
    await other.close();
  });
  test('F00-A1 accessibility: sign in and empty home', async ({ page }) => {
    await page.goto('/signin');
    expect(await a11y(page), 'sign in').toEqual([]);
    await signIn(page);
    expect(await a11y(page), 'home').toEqual([]);
  });
});
