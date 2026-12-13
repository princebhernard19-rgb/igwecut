# Deploy checklist: IgweCut

Status on 13 Dec 2026: **ready for you to start the account steps. Not live yet.**

## Preflight (run today)
| check | result |
| --- | --- |
| Browser tests (`npx playwright test`) | 53 of 53 pass (incl. mobile 390x844 + 360x740) |
| Database test (PGlite, both migrations) | 27 of 27 pass |
| Production build | passes |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Rebrand sweep | clean |
| Parity | 68.9. Must-haves 17 of 19. Remaining partials: sign in against live Supabase, export dialog format choice |
| Open bugs | no S1 or S2. Four S3 and S4 found, all fixed |
| Privacy page | live at /privacy, lists Supabase, Cloudflare R2 and the host |
| Account deletion | built, tested only in local mode. Needs a live test after deploy |
| Cookie banner | not needed, only the sign in session cookie is used |
| Favicon and titles | IgweCut, own icon. No OG image (links to the site show plain text) |
| Store listing | skipped, web only |
| Stripe, OAuth, email provider | not used |

Caveat: sign in, upload, download and account deletion have never run against real Supabase or R2. Expect one round of fixing after the first live try.

## Your steps (you create accounts, paste the keys, I never see them)

**1. Supabase (free)**
1. supabase.com, create a project. Pick a region near you and your friend. Save the database password in a password manager.
2. SQL editor: paste and run `app/supabase/migrations/0001_init.sql`, then `0002_clip_effects.sql`, then `0003_captions_stickers_transitions.sql, then 0004_chroma_bgremove_adjust_transform.sql`.
3. Authentication, URL configuration: set Site URL to your live address (fill in after step 3) and add `<live address>/auth/callback` as a redirect URL. Add `http://localhost:3000/auth/callback` too if you want to test locally.
4. Project settings, API: copy the project URL, the anon key and the service role key.
5. The default sign in email has a low hourly send limit. Fine for two people. If links stop arriving, wait an hour or set up your own email sender later.
6. Free projects pause after a week of no use. Un-pause from the dashboard.

**2. Cloudflare R2**
1. Create a bucket, for example `igwecut-media`. Keep it private.
2. Create an API token with Object Read and Write on that bucket only. Copy the account ID, access key ID and secret.
3. Bucket settings, CORS: paste the JSON from backend.md with your live address in AllowedOrigins.
4. Cloudflare may ask for a card to enable R2. Enter it yourself. Storage beyond 10 GB is billed.

**3. Host (Vercel, free tier)**
1. Sign in at vercel.com. Install the CLI: `npm i -g vercel`, then `vercel login`.
2. In the `app` folder run `vercel`. Answer the prompts. It is not in git, and that is fine for the CLI.
3. In the Vercel project settings, Environment Variables, add the seven names from `.env.example` with your own values, for Production.
4. Run `vercel --prod`. Vercel gives you a `.vercel.app` address. Put that address into Supabase (step 1.3) and R2 CORS (step 2.3).
5. Optional: a custom domain you buy yourself. In Vercel add the domain, then at your registrar set `A @` to the IP Vercel shows and `CNAME www` to `cname.vercel-dns.com`. Update the Supabase and R2 addresses.

## Check it live (we do this together)
1. Open `/welcome`, then Start editing, enter your email, click the link.
2. Make a project, upload a clip, add it, refresh, check it is still there.
3. Export and download.
4. Sign in as a second email: it must see none of the first account's projects.
5. Delete the second account and confirm it works.

## Watch in week one
Vercel logs for errors, Supabase and R2 usage pages (storage first), and whether magic links arrive. Add Sentry only if problems show up.

## Not done yet
Trademark checks (brand.md), an OG image. Phone layout is built in: below lg the editor stacks preview, timeline, bottom tool sheet and tab bar, with properties as a sheet; Chrome on Android is the reliable export path, iPhone Safari export is limited on some iOS versions (the export dialog says so when unsupported). Auto captions, text to speech and background removal (MediaPipe selfie segmentation) run in the visitor's browser and download their models from a public CDN on first use; background removal works best for people and degrades gracefully if the CDN is blocked. Chroma key, templates, adjust/transform and text animation are built in.
