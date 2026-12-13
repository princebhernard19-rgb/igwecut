import { test, expect, signIn, newProject, fixture, project } from './helpers';
import fs from 'fs';

// Music & sounds library with stubbed Freesound responses (no real keys).
test('F09 library search, preview and add to timeline', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('igwecut.libraryKeys', JSON.stringify({ freesound: 'test-token' }));
  });
  await page.route('**freesound.org/apiv2/search/text/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        results: [
          {
            id: 1,
            name: 'Afrobeats Groove Loop.wav',
            duration: 32.5,
            license: 'https://creativecommons.org/publicdomain/zero/1.0/',
            username: 'tester',
            previews: { 'preview-hq-mp3': 'https://cdn.freesound.org/previews/test-track.mp3' },
            url: 'https://freesound.org/s/1/',
          },
        ],
      }),
    }),
  );
  await page.route('**cdn.freesound.org/**', (route) =>
    route.fulfill({ contentType: 'audio/ogg', body: fs.readFileSync(fixture('music.ogg')) }),
  );

  await signIn(page);
  await newProject(page);
  await page.getByRole('tab', { name: 'Audio' }).click();
  await expect(page.getByRole('heading', { name: /Music & sounds library/ })).toBeVisible();

  await page.getByLabel('Search the library').fill('afrobeats');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('Afrobeats Groove Loop')).toBeVisible();
  await expect(page.getByText(/CC0/)).toBeVisible();

  await page.getByRole('button', { name: 'Preview Afrobeats Groove Loop' }).click();
  await expect(page.getByRole('button', { name: 'Pause Afrobeats Groove Loop' })).toBeVisible();

  await page.getByRole('button', { name: 'Add Afrobeats Groove Loop to timeline' }).click();
  await expect(page.getByText(/added at the playhead/)).toBeVisible();
  const saved = await project(page);
  expect(saved.clips.length).toBe(1);
});

test('F09 library shows friendly state without keys', async ({ page }) => {
  await signIn(page);
  await newProject(page);
  await page.getByRole('tab', { name: 'Audio' }).click();
  await expect(page.getByText(/library keys are not configured yet/)).toBeVisible();
});
