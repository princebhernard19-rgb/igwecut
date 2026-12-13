# IgweCut

**Edit like Royalty. Made for Creators. Free for everyone.**

IgweCut is a free browser video editor by Prince Bernard Igwe (Lightning
Prince). No watermark, no credits, no card.

Live beta: https://igwecut.pages.dev/welcome/

## Features

- Multitrack timeline with up to four video lanes and four audio lanes
- Auto captions, text to speech and microphone voiceover, all running in the
  browser
- Background removal and chroma key
- Templates, stickers, badges and wipe transitions
- Filters, adjust and transform controls, text animation, fades and speed
  control
- Responsive layout for phones and desktop
- Watermark-free export (MP4 or WebM, depending on the browser)

## Beta status

IgweCut is in public beta. The beta runs in local mode: projects and media
stay in each visitor's own browser, and no account is required. Accounts and
cloud sync, powered by Supabase and Cloudflare R2, will be integrated upon
successful beta testing.

Honest feedback is welcome: open the beta, edit a real video, and report what
worked, what failed and what is missing.

## Run locally

```bash
cd app
npm install
npm run dev
```

Without Supabase environment variables the app runs in local mode, exactly
like the public beta.

## Static public build

```bash
cd app
bash scripts/build-static.sh
```

This produces the static site in `app/.next-static/`, which is what is
deployed to Cloudflare Pages for the beta.

## Documentation

- `deploy.md` — beta deployment and the full deployment path after beta
- `backend.md` — backend architecture and cloud integration plan
- `features.csv` — feature matrix and status
- `brand.md` — brand, palette and voice
- `test-plan.md` and `bugs.md` — test coverage and known issues
- `beta-feedback.md` — beta testing guide and feedback log
