# Backend

Code is in `replica/app`. Data layer switch is `lib/db.ts`: with Supabase keys in `.env.local` the app uses the real backend, without them it runs in local mode (everything stays in the browser).

## What was built

| area | what | how it was checked |
| --- | --- | --- |
| Database | `supabase/migrations/0001_init.sql then 0002_clip_effects.sql`: 10 tables, indexes, constraints, `create_project` and `save_project` functions | Run on a real Postgres engine (PGlite) |
| Access rules | Row level security on every table. Child tables also check that their parents belong to you | 26 checks pass, including a second user who gets nothing back |
| Stale saves | `save_project` refuses a save made from an old revision (another tab) | Tested in SQL. The editor shows a banner |
| Sign in | Email link (magic link) through Supabase, session in cookies, middleware refreshes it | Signed out routes and redirects tested. Real link flow not tried |
| Files | Browser uploads straight to Cloudflare R2 with a signed link from `/api/media/upload-url`. Downloads use signed links from `/api/media/url` | Signed out requests refused. Real upload not tried |
| Account deletion | `/api/account` removes R2 files, then the user, which removes every row by cascade | Row cascade tested in SQL. Route not tried live |

## Not built

- Payments and Stripe: not needed for own use.
- Transactional email beyond the sign in link: Supabase sends that one.
- Background jobs (clean up orphan files, old exports): not built. An upload that fails after the file lands in R2 can leave an orphan file.
- Whisper captions and text to speech: the editor screens do not exist yet, so no API calls.
- Google sign in: needs your own Google developer app.
- Export job records: export still runs in the browser and is not logged in `export_jobs`.

## What you need to do (I cannot create accounts or keys)

1. **Supabase.** Create a project. Run `supabase/migrations/0001_init.sql then 0002_clip_effects.sql` in the SQL editor. Under Authentication, turn on Email, set the Site URL to your app address and add `<your address>/auth/callback` as a redirect URL. Copy the project URL, anon key and service role key into `.env.local`.
2. **Cloudflare R2.** Create a private bucket. Create an API token limited to that bucket with Object Read and Write. Put the account id, key id, secret and bucket name in `.env.local`.
3. **R2 CORS.** Without this uploads and downloads fail in the browser. In the bucket settings add:
   ```json
   [{ "AllowedOrigins": ["http://localhost:3000", "https://your-domain.com"],
      "AllowedMethods": ["GET", "PUT"],
      "AllowedHeaders": ["Content-Type"],
      "MaxAgeSeconds": 3600 }]
   ```
4. Copy `.env.example` to `.env.local`, fill it, then `npm run build` and `npm run start`.
5. Check backups are on in the Supabase dashboard for your plan.

## Security checklist

- [x] Secrets only in env vars, `.env*` ignored by git, nothing secret in the browser bundle (only the public URL and anon key)
- [x] Input validated on the server with zod on all 4 routes, plus database constraints
- [~] Authorisation checked on every read and write: done in the database and tested with a second user. The server routes' folder check (`ownsKey`) is written but not tried with a signed in user
- [~] Rate limits: upload, download and account deletion are limited in memory (fine for one person, not shared across servers). Sign in email limits are Supabase's own, check them in the dashboard
- [x] Webhooks: none exist
- [~] Uploads: type and size limits checked on the server request, files live in a separate R2 bucket. The size is checked on the declared size, R2 does not enforce it
- [x] No user data in URLs: file paths travel in request bodies, not URLs
- [x] Dependencies audited: 0 vulnerabilities after upgrading to Next.js 16.5.1 and React 19
- [ ] Privacy policy listing Supabase, Cloudflare and the host: not written. Needed before any public launch

## Known gaps

- `lib/dbRemote.ts` has never run against a live Supabase project. Expect a small fix or two on first contact, mainly in the select queries.
- The sign in link must be opened in the same browser that asked for it.
- Whole projects are saved at once (one function call). Fine for edits of this size.
