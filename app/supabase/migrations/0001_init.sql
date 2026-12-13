-- Schema for IgweCut, a web video editor (own use).
-- Postgres on Supabase. Access rules: row level security on every table.
-- All times are timestamptz (UTC). Time on the timeline is stored in integer
-- milliseconds so there are no float rounding errors when trimming and splitting.

create extension if not exists pgcrypto;

-- Shared trigger to keep updated_at fresh
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------
-- profiles: one row per auth user (auth.users is managed by Supabase)
-- ---------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------
create table projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  name text not null default 'Untitled project',
  aspect_ratio text not null default '9:16'
    check (aspect_ratio in ('9:16','16:9','1:1','4:5')),
  width int not null default 1080 check (width > 0),
  height int not null default 1920 check (height > 0),
  fps int not null default 30 check (fps in (24,25,30,50,60)),
  duration_ms int not null default 0 check (duration_ms >= 0),
  thumbnail_path text,
  -- bumped on every save, used to stop an old tab overwriting a newer one
  revision int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on projects (user_id, updated_at desc);
create trigger projects_updated before update on projects
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- media_assets: files the user uploaded (kept in Storage, row holds metadata)
-- ---------------------------------------------------------------
create table media_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('video','image','audio')),
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  duration_ms int check (duration_ms is null or duration_ms >= 0),
  width int,
  height int,
  has_audio boolean not null default false,
  status text not null default 'ready'
    check (status in ('uploading','ready','failed')),
  -- small preview image stored inline as a data URL (a few KB)
  thumb text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- files must live under the owner's folder in the bucket
  constraint storage_path_owned check (storage_path like user_id::text || '/%')
);
create index on media_assets (user_id, created_at desc);
create trigger media_assets_updated before update on media_assets
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- tracks: layers on the timeline. Higher position draws on top.
-- ---------------------------------------------------------------
create table tracks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('video','audio','text','caption')),
  position int not null check (position >= 0),
  muted boolean not null default false,
  hidden boolean not null default false,
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, position) deferrable initially deferred
);
create index on tracks (project_id);
create index on tracks (user_id);
create trigger tracks_updated before update on tracks
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- clips: video, image and audio pieces placed on a track
-- in_ms/out_ms pick the part of the source file; start_ms is where it sits
-- on the timeline. Real length on the timeline = (out_ms - in_ms) / speed.
-- ---------------------------------------------------------------
create table clips (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references tracks(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  -- restrict: an asset that is still used in a project cannot be deleted
  asset_id uuid not null references media_assets(id) on delete restrict,
  start_ms int not null check (start_ms >= 0),
  in_ms int not null check (in_ms >= 0),
  out_ms int not null,
  speed numeric(5,2) not null default 1.00 check (speed between 0.10 and 100.00),
  volume numeric(4,2) not null default 1.00 check (volume between 0 and 4),
  fade_in_ms int not null default 0 check (fade_in_ms >= 0),
  fade_out_ms int not null default 0 check (fade_out_ms >= 0),
  -- x, y, scale, rotation, opacity
  transform jsonb not null default '{"x":0,"y":0,"scale":1,"rotation":0,"opacity":1}',
  filter_key text,
  effect_keys text[] not null default '{}',
  animation_in text,
  animation_out text,
  cutout boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clip_range_valid check (out_ms > in_ms)
);
create index on clips (track_id, start_ms);
create index on clips (project_id);
create index on clips (asset_id);
create index on clips (user_id);
create trigger clips_updated before update on clips
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- text_items: titles, text templates and stickers drawn as text
-- ---------------------------------------------------------------
create table text_items (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references tracks(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  content text not null,
  start_ms int not null check (start_ms >= 0),
  duration_ms int not null check (duration_ms > 0),
  -- font family, size, weight, colour, stroke, shadow, align, box position
  style jsonb not null default '{}',
  template_key text,
  animation_in text,
  animation_out text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on text_items (track_id, start_ms);
create index on text_items (project_id);
create index on text_items (user_id);
create trigger text_items_updated before update on text_items
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- transitions: sit between two neighbouring clips on the same track
-- ---------------------------------------------------------------
create table transitions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  from_clip_id uuid not null references clips(id) on delete cascade,
  to_clip_id uuid not null references clips(id) on delete cascade,
  kind text not null,
  duration_ms int not null default 500 check (duration_ms between 100 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint different_clips check (from_clip_id <> to_clip_id),
  unique (from_clip_id, to_clip_id)
);
create index on transitions (project_id);
create index on transitions (to_clip_id);
create index on transitions (user_id);
create trigger transitions_updated before update on transitions
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- caption_sets and captions: auto generated or hand typed subtitles
-- ---------------------------------------------------------------
create table caption_sets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  language text not null default 'en',
  source text not null default 'auto' check (source in ('auto','manual','import')),
  style jsonb not null default '{}',
  status text not null default 'ready'
    check (status in ('queued','generating','ready','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on caption_sets (project_id);
create index on caption_sets (user_id);
create trigger caption_sets_updated before update on caption_sets
  for each row execute function set_updated_at();

create table captions (
  id uuid primary key default gen_random_uuid(),
  caption_set_id uuid not null references caption_sets(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  text text not null,
  start_ms int not null check (start_ms >= 0),
  end_ms int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint caption_range_valid check (end_ms > start_ms)
);
create index on captions (caption_set_id, start_ms);
create index on captions (user_id);
create trigger captions_updated before update on captions
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- export_jobs: one row per export. Keeps a copy of the timeline used.
-- ---------------------------------------------------------------
create table export_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  file_name text not null,
  width int not null check (width > 0),
  height int not null check (height > 0),
  fps int not null check (fps > 0),
  format text not null default 'mp4' check (format in ('mp4','mov','webm')),
  codec text not null default 'h264' check (codec in ('h264','h265','vp9')),
  quality text not null default 'recommended'
    check (quality in ('low','recommended','high')),
  status text not null default 'queued'
    check (status in ('queued','rendering','done','failed','cancelled')),
  progress int not null default 0 check (progress between 0 and 100),
  output_path text,
  error text,
  -- frozen copy of the project at export time, so later edits do not change a running job
  timeline_snapshot jsonb not null,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on export_jobs (project_id, created_at desc);
create index on export_jobs (user_id, created_at desc);
create index on export_jobs (status) where status in ('queued','rendering');
create trigger export_jobs_updated before update on export_jobs
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- New users get a profile row automatically
-- ---------------------------------------------------------------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------
-- Row level security.
-- Every table: you can only touch your own rows. Child tables also check that the
-- parents they point at are yours, so nobody can attach a clip to someone else's track.
-- ---------------------------------------------------------------
alter table profiles enable row level security;
create policy profiles_select on profiles for select using (id = auth.uid());
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

alter table projects enable row level security;
create policy projects_own on projects for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table media_assets enable row level security;
create policy media_assets_own on media_assets for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table tracks enable row level security;
create policy tracks_own on tracks for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid()));

alter table clips enable row level security;
create policy clips_own on clips for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from tracks t where t.id = track_id and t.user_id = auth.uid())
    and exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid())
    and exists (select 1 from media_assets a where a.id = asset_id and a.user_id = auth.uid()));

alter table text_items enable row level security;
create policy text_items_own on text_items for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from tracks t where t.id = track_id and t.user_id = auth.uid())
    and exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid()));

alter table transitions enable row level security;
create policy transitions_own on transitions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from clips c where c.id = from_clip_id and c.user_id = auth.uid())
    and exists (select 1 from clips c where c.id = to_clip_id and c.user_id = auth.uid()));

alter table caption_sets enable row level security;
create policy caption_sets_own on caption_sets for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid()));

alter table captions enable row level security;
create policy captions_own on captions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from caption_sets s where s.id = caption_set_id and s.user_id = auth.uid()));

alter table export_jobs enable row level security;
create policy export_jobs_own on export_jobs for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid()));

-- ---------------------------------------------------------------
-- create_project: a project with its three tracks, in one step
-- ---------------------------------------------------------------
create or replace function create_project(project_name text default 'Untitled project') returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  pid uuid;
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  insert into projects (user_id, name)
    values (uid, left(coalesce(nullif(project_name, ''), 'Untitled project'), 200))
    returning id into pid;
  insert into tracks (project_id, user_id, kind, position)
    values (pid, uid, 'audio', 0), (pid, uid, 'video', 1), (pid, uid, 'text', 2);
  return pid;
end;
$$;

-- ---------------------------------------------------------------
-- save_project: replaces the whole timeline in one transaction.
-- `expected` is the revision the browser last saw. If another tab saved in between,
-- this raises stale_revision (SQLSTATE 40001) instead of overwriting newer work.
-- Returns the new revision.
-- ---------------------------------------------------------------
create or replace function save_project(p jsonb, expected int) returns int
language plpgsql security invoker set search_path = public as $$
declare
  pid uuid := (p->>'id')::uuid;
  uid uuid := auth.uid();
  cur int;
  ratio text := p->>'ratio';
  w int;
  h int;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;

  select revision into cur from projects where id = pid and user_id = uid for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if cur <> expected then raise exception 'stale_revision' using errcode = '40001'; end if;

  select v.width, v.height into w, h
  from (values ('9:16', 1080, 1920), ('16:9', 1920, 1080), ('1:1', 1080, 1080), ('4:5', 1080, 1350)) as v(r, width, height)
  where v.r = ratio;

  update projects set
    name = left(coalesce(nullif(p->>'name', ''), 'Untitled project'), 200),
    aspect_ratio = ratio,
    width = w,
    height = h,
    fps = coalesce((p->>'fps')::int, 30),
    duration_ms = coalesce((p->>'durationMs')::int, 0),
    revision = cur + 1
  where id = pid;

  delete from tracks where project_id = pid; -- cascades to clips, text_items, transitions

  insert into tracks (id, project_id, user_id, kind, position)
  select t.id, pid, uid, t.kind, t.position
  from jsonb_to_recordset(p->'tracks') as t(id uuid, kind text, position int);

  insert into clips (id, track_id, project_id, user_id, asset_id, start_ms, in_ms, out_ms, speed, volume)
  select c.id, c."trackId", pid, uid, c."assetId", c."startMs", c."inMs", c."outMs", c.speed, c.volume
  from jsonb_to_recordset(p->'clips') as c(
    id uuid, "trackId" uuid, "assetId" uuid, "startMs" int, "inMs" int, "outMs" int, speed numeric, volume numeric);

  insert into text_items (id, track_id, project_id, user_id, content, start_ms, duration_ms, style)
  select x.id, x."trackId", pid, uid, x.content, x."startMs", x."durationMs",
         jsonb_build_object('size', x.size, 'color', x.color, 'weight', x.weight, 'y', x.y)
  from jsonb_to_recordset(p->'texts') as x(
    id uuid, "trackId" uuid, content text, "startMs" int, "durationMs" int, size numeric, color text, weight int, y numeric);

  return cur + 1;
end;
$$;

revoke execute on function create_project(text), save_project(jsonb, int) from public, anon;
grant execute on function create_project(text), save_project(jsonb, int) to authenticated;
