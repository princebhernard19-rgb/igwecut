import { test as base, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import path from 'path';

export const fixture = (name: string) => path.join(__dirname, 'fixtures', name);

/** Every test fails on a console error or a 5xx response. */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (m) => m.type() === 'error' && problems.push(`console error: ${m.text()}`));
      page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
      page.on('response', (r) => r.status() >= 500 && problems.push(`${r.status()} on ${r.url()}`));
      await use();
      expect(problems, 'console errors or 5xx responses').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function signIn(page: Page, email = 'tester@example.test') {
  await page.goto('/signin');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Your projects' })).toBeVisible();
}

export async function newProject(page: Page) {
  await page.getByRole('button', { name: 'New video' }).first().click();
  await expect(page.getByLabel(/Video preview/)).toBeVisible();
}

/** Upload fixtures and put them on the timeline in the order given. */
export async function addMedia(page: Page, names: string[]) {
  await page.getByLabel('Upload files').setInputFiles(names.map(fixture));
  for (const n of names) await expect(page.getByRole('button', { name: `Add ${n} to timeline` })).toBeAttached();
  for (const n of names) await page.getByRole('button', { name: `Add ${n} to timeline` }).click({ force: true });
}

export async function project(page: Page) {
  await page.waitForTimeout(900); // autosave is debounced by 600ms
  return page.evaluate(() => JSON.parse(localStorage.getItem('igwecut.projects')!)[0] as {
    ratio: string; clips: { startMs: number; inMs: number; outMs: number; speed: number; volume: number }[];
    texts: { content: string; startMs: number; durationMs: number }[];
  });
}

export async function a11y(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s), e.g. ${v.nodes[0].html.slice(0, 120)}`);
}
