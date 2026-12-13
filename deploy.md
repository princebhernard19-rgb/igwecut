# IgweCut deployment

IgweCut is live in public beta at https://igwecut.pages.dev/welcome/.

The beta is a static, local-mode build: the editor runs entirely in the
visitor's browser, and projects and media stay on their device. Accounts and
cloud sync (Supabase and Cloudflare R2) will be integrated upon successful
beta testing; the full deployment path for that version is documented below.

## Current beta deployment

- **Host:** Cloudflare Pages (free tier), project `igwecut`.
- **Build:** `bash app/scripts/build-static.sh` produces the static site in
  `app/.next-static/`. The contents of that folder are uploaded to the Pages
  project as a new production deployment.
- **Routing:** `app/public/_redirects` serves the editor shell for every
  `/editor/<project-id>` address.
- **AI features:** auto captions, text to speech and background removal run
  in the visitor's browser and download their models from a public CDN on
  first use, then cache them.

## Verification

| Check | Result |
| --- | --- |
| Browser tests (`npx playwright test`) | 53 of 53 pass, including mobile viewports (390x844 and 360x740) |
| Database schema and access-rule tests | 27 of 27 pass |
| Production build | Passes |
| Dependency audit (`npm audit --omit=dev`) | 0 vulnerabilities |
| Open bugs | No S1 or S2 issues; see `bugs.md` |
| Privacy page | Live at `/privacy` |
| Favicon and titles | IgweCut branding throughout |

The editor is responsive: on phones it uses a preview, timeline, bottom tool
bar and sheet panels; on desktop it uses the full multi-panel layout. Chrome
on Android gives the most reliable export. iPhone Safari export can be
limited on some iOS versions, and the export dialog says so when export is
unsupported.

## Full deployment (after beta)

When accounts and cloud sync are integrated, the app deploys as a server
build with Supabase and R2 configured. The steps below are the reference for
that release.

### 1. Supabase

1. Create a project at supabase.com and store the database password in a
   password manager.
2. In the SQL editor, run the migrations in `app/supabase/migrations/` in
   order: `0001_init.sql`, `0002_clip_effects.sql`,
   `0003_captions_stickers_transitions.sql`,
   `0004_chroma_bgremove_adjust_transform.sql`.
3. Under Authentication → URL configuration, set the Site URL to the live
   address and add `<live address>/auth/callback` as a redirect URL. Add
   `http://localhost:3000/auth/callback` as well for local testing.
4. Under Project settings → API, copy the project URL, anon key and service
   role key into the host's environment variables.
5. Note the default sign-in email rate limit; a custom email sender can be
   configured if volume requires it. Free-tier projects pause after a week
   of inactivity and can be resumed from the dashboard.

### 2. Cloudflare R2

1. Create a private bucket, for example `igwecut-media`.
2. Create an API token with Object Read and Write scoped to that bucket.
   Copy the account ID, access key ID and secret into the host's environment
   variables.
3. In the bucket CORS settings, add the policy from `backend.md` with the
   live address in `AllowedOrigins`.
4. R2 includes a free storage allowance; usage beyond it is billed by
   Cloudflare.

### 3. Host

1. Deploy the `app` folder to the host (for example Vercel) and set the
   environment variables listed in `app/.env.example` for Production.
2. After the first deployment, put the live address into the Supabase URL
   configuration and the R2 CORS policy.
3. A custom domain can be attached at the host; update the Supabase and R2
   addresses to match.

### Release checks

1. Open `/welcome`, choose Start editing, sign in with the emailed link.
2. Create a project, upload a clip, refresh, and confirm the project and
   media are restored from the cloud.
3. Export and download a finished video.
4. Sign in with a second account and confirm it cannot see the first
   account's projects.
5. Delete the second account and confirm its projects and files are removed.
6. Monitor host logs, Supabase and R2 usage, and sign-in email delivery
   during the first week.

## Roadmap items

- Accounts and cloud sync integration (above).
- Social preview image (Open Graph) for shared links.
- Brand protection checks: trademark, app-store and social handle
  registration (see `brand.md`).
