IgweCut
Edit like Royalty. Made for Creators. Free for everyone.

Live beta: https://igwecut.pages.dev/welcome/

Getting started
- The application lives in the app folder.
- Run it locally: cd app, npm install, npm run dev.
- Build the static public version: cd app, bash scripts/build-static.sh.

Beta behaviour
- The beta runs in local mode. Projects and media stay in each visitor's
  browser and no account is required.
- Accounts and cloud sync (Supabase and Cloudflare R2) will be integrated
  upon successful beta testing. See deploy.md and backend.md for the plan.
- Database migrations for the cloud version are in app/supabase/migrations/
  and run in order: 0001, 0002, 0003, 0004.
- Environment variable names are listed in app/.env.example. Values are
  never committed to the repository.

Platform notes
- The editor works on phones (preview, timeline, bottom tool bar and sheet
  panels) and on desktop.
- Chrome on Android exports most reliably. iPhone Safari export can be
  limited on some iOS versions; the export dialog reports when export is
  unsupported.
- Auto captions, text to speech and background removal run in the browser
  and download their models once on first use.
