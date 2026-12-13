# Known issues

Issues found by the Playwright suite in `app/e2e/`. Only reproduced issues
are listed, with the fix and the regression test that covers each one.

| ID | Severity | Title | Status |
| --- | --- | --- | --- |
| B-001 | S3 | Cancel during the first 0.4 s of an export is ignored | Fixed |
| B-002 | S3 | Editor fails accessibility scan: tool tabs have no tablist parent | Fixed |
| B-003 | S3 | Editor fails accessibility scan: track label div has aria-label but no role | Fixed |
| B-004 | S4 | Editor page has no h1 | Fixed |

Open S1: none. Open S2: none.

## B-001 Cancel during export setup is ignored (S3)
- Steps: open a project with one clip, Export, Export again, click "Cancel export" straight away.
- Expected: dialog closes and nothing downloads.
- Actual: dialog stayed open and the export carried on to the end. The abort signal fired before the listener was attached (export waits 400 ms for the first frame).
- Evidence: test F01-E2 failed with the dialog still visible after 10 s.
- Fix: `Player.exportVideo` checks `signal.aborted` after the setup wait, restores the preview and throws AbortError. Test F01-E2 kept.

## B-002 Tool tabs without a tablist (S3, axe: aria-required-parent, critical)
- Steps: open the editor, run axe.
- Actual: three `role="tab"` buttons sat directly inside a nav.
- Fix: wrapped them in `role="tablist"`. Test F01-A1 kept.

## B-003 Track label div with aria-label (S3, axe: aria-prohibited-attr, serious)
- Actual: a plain div carried `aria-label="text track"` (3 nodes).
- Fix: replaced with visually hidden text. Test F01-A1 kept.

## B-004 No h1 on the editor (S4, axe: page-has-heading-one)
- Fix: added a visually hidden h1 "Video editor".

## Coverage notes
- Export duration for clips at speeds other than 1x: the setting works, and
  exported length is covered by manual checks.
- Left-edge trim and Duplicate are covered manually; automated cases are
  planned.
- Supabase and R2 integration paths will be exercised end to end when
  accounts and cloud sync are integrated after beta testing.
- Safari and Firefox: export depends on MediaRecorder support, which varies
  by browser and version. Chromium browsers are covered by the automated
  suite; other browsers are checked manually.
