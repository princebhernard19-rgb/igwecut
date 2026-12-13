# IgweCut backend architecture

IgweCut is currently in public beta as a browser-based editor. In the beta,
projects and media stay in each user's own browser (local mode): project data
in localStorage, uploaded files in IndexedDB. No account is required and no
media leaves the device.

Accounts and cloud sync will be integrated upon successful beta testing. The
planned stack is Supabase (authentication and Postgres) with Cloudflare R2 for
media storage. The data layer in `app/lib/db.ts` already switches between the
local implementation and the remote one: when Supabase environment variables
are present the app uses the remote backend, and without them it runs in
local mode. This keeps the beta simple while the cloud version is prepared.

## Components

| Area | Design |
| --- | --- |
| Database | Postgres schema in `app/supabase/migrations/` (0001–0004): projects, tracks, clips, text items, assets and export records, with indexes, constraints, and `create_project` / `save_project` functions |
| Access control | Row level security on every table. Child tables also verify that their parent project belongs to the signed-in user |
| Conflict handling | `save_project` rejects a save based on an outdated revision, so editing in two tabs cannot silently overwrite newer work |
| Authentication | Email sign-in link (magic link) through Supabase, with the session held in cookies and refreshed by middleware |
| Media storage | The browser uploads directly to a private Cloudflare R2 bucket using short-lived signed URLs issued by `/api/media/upload-url`; downloads use signed URLs from `/api/media/url` |
| Account deletion | `/api/account` removes the user's R2 files and account record; database rows are removed by cascade |

Auto captions (Whisper), text to speech (SpeechT5) and background removal
(MediaPipe selfie segmentation) run entirely in the user's browser. They need
no server endpoints and no API keys; the models download once from a public
CDN and are then cached by the browser.

## Roadmap after beta

- **Accounts and cloud sync:** Supabase authentication and R2 media storage,
  integrated once beta feedback confirms the editor experience.
- **Google sign-in:** planned alongside email sign-in.
- **Background maintenance:** scheduled cleanup of orphaned uploads and old
  exports.
- **Export records:** export currently runs in the browser; recording export
  jobs server-side is planned with the cloud integration.
- **Transactional email:** sign-in links are sent by Supabase; additional
  product email will be added if the product needs it.
- **Payments:** none. IgweCut is free, with no watermark, credits or card.

## Configuration reference

These steps describe how the cloud version is configured when it is
integrated. They are not required to run the current beta.

1. **Supabase.** Create a project. Run the migrations in
   `app/supabase/migrations/` in order (0001, 0002, 0003, 0004) in the SQL
   editor. Under Authentication, enable Email, set the Site URL to the app
   address and add `<app address>/auth/callback` as a redirect URL. Copy the
   project URL, anon key and service role key into `.env.local`.
2. **Cloudflare R2.** Create a private bucket and an API token scoped to that
   bucket with Object Read and Write. Put the account ID, access key ID,
   secret and bucket name in `.env.local`.
3. **R2 CORS.** Browser uploads and downloads require a CORS policy on the
   bucket:
   ```json
   [{ "AllowedOrigins": ["http://localhost:3000", "https://your-domain.com"],
      "AllowedMethods": ["GET", "PUT"],
      "AllowedHeaders": ["Content-Type"],
      "MaxAgeSeconds": 3600 }]
   ```
4. Copy `app/.env.example` to `.env.local`, fill in the values, then run
   `npm run build` and `npm run start`.
5. Confirm database backups are enabled for the Supabase plan in use.

## Security notes

- Secrets live only in environment variables. `.env*` files are excluded from
  version control, and only the public Supabase URL and anon key reach the
  browser bundle.
- Server routes validate input with zod, backed by database constraints.
- Authorisation is enforced in the database through row level security and
  checked on server routes before any file access.
- Upload, download and account-deletion routes are rate limited. Sign-in
  email limits are managed by Supabase.
- Upload type and size limits are checked on the server request; media is
  stored in a private bucket and served only through signed URLs.
- No user data travels in URLs; file paths are sent in request bodies.
- Dependencies are audited regularly; the current build reports no known
  vulnerabilities.
- The privacy page describes what the beta stores and what will change when
  accounts are integrated.

## Known limitations

- The remote data layer (`app/lib/dbRemote.ts`) is covered by schema and
  access-rule tests and will receive a full end-to-end pass against live
  Supabase and R2 accounts as part of the cloud integration.
- Magic sign-in links must be opened in the same browser that requested them.
- Projects are saved as a whole in a single function call, which suits
  projects of this size.
