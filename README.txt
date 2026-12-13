IgweCut deploy bundle
1. Read deploy.md first. It lists every account step in order.
2. App is in the app folder. Run: cd app, npm install, then npm run build to check it.
3. Database setup files: app/supabase/migrations/0001_init.sql then 0002_clip_effects.sql then 0003_captions_stickers_transitions.sql, then 0004_chroma_bgremove_adjust_transform.sql
4. Environment variable names: app/.env.example (fill your own values, never share them)
5. R2 CORS JSON is in backend.md
Without Supabase keys the app runs in local mode, where data stays in the browser.
The editor works on phones (preview, timeline, bottom tool bar and sheets) and on desktop. Chrome on Android exports most reliably; iPhone Safari export can be limited.
