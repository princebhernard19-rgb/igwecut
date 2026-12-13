# Test plan

Suite: `cd app && npm run build && npx playwright test` (runs against the production build in local mode, port 3100, no accounts needed). Every test fails on any console error or 5xx response. Axe scans run on sign in, home and the editor.

Flows in the recon map that need a real service (F04 cloud save, F05 account deletion, F06 magic link) are in the manual list at the bottom.

| Case | Flow | Type | What it checks | Auto | Result |
| --- | --- | --- | --- | --- | --- |
| F00-H1 | Sign in | happy | Sign in shows empty home | yes | pass |
| F00-N1 | Sign in | negative | Bad email refused with a message | yes | pass |
| F00-N2 | Sign in | negative | Signed out home redirects to sign in | yes | pass |
| F00-N3 | Sign in | negative | Signed out editor redirects to sign in | yes | pass |
| F00-E1 | Sign in | edge | Unknown project id shows a friendly message | yes | pass |
| F00-E2 | Sign in | edge | Second user sees none of the first user's projects | yes | pass |
| F00-A1 | Sign in | a11y | Axe clean on sign in and home | yes | pass |
| F01-H1 | Make a video | happy | Upload, timeline, text, music, export, download | yes | pass |
| F01-E1 | Make a video | edge | Export disabled on empty project | yes | pass |
| F01-E2 | Make a video | edge | Cancel export returns to editor | yes | pass after B-001 fix |
| F01-N1 | Make a video | negative | Text file refused | yes | pass |
| F01-N2 | Make a video | negative | Broken video refused | yes | pass |
| F01-A1 | Make a video | a11y | Axe clean on editor | yes | pass after B-002 to B-004 fixes |
| F02-H1 | Timeline | happy | Split with S | yes | pass |
| F02-H2 | Timeline | happy | Delete closes the gap | yes | pass |
| F02-H3 | Timeline | happy | Undo and redo | yes | pass |
| F02-H4 | Timeline | happy | Speed 2x shortens the clip | yes | pass |
| F02-H5 | Timeline | happy | Trim right edge | yes | pass |
| F02-E1 | Timeline | edge | Split at clip edge does nothing | yes | pass |
| F02-E2 | Timeline | edge | Drag never overlaps clips | yes | pass |
| F02-E3 | Timeline | edge | Keyboard Enter selects a clip | yes | pass |
| F02-E4 | Timeline | edge | Refresh keeps the edit | yes | pass |
| F03-H1 | Text and settings | happy | Add and edit text | yes | pass |
| F03-H2 | Text and settings | happy | Change aspect ratio | yes | pass |
| F03-H3 | Text and settings | happy | Volume slider | yes | pass |
| F03-E1 | Text and settings | edge | Long text with emoji and accents | yes | pass |

Database rules are covered separately by `app/../pgtest/rls.mjs` (26 checks, all pass). Remote smoke checks for API 401s and the open redirect passed earlier.

## Manual list (needs the user's keys or a second browser)
- Magic link email arrives and signs in (Supabase).
- Upload, reload and play a clip from R2.
- Delete account removes rows and files.
- Two tabs on one project show the stale save banner.
- Export in Edge and Firefox.
- Offline: editing continues, save banner appears.
