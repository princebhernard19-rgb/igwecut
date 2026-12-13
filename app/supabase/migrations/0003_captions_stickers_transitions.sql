-- Save wipe transitions on clips, and caption/sticker details in text style.
alter table clips add column if not exists transition_in text;
alter table clips add column if not exists transition_ms int not null default 0 check (transition_ms >= 0);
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

  insert into clips (id, track_id, project_id, user_id, asset_id, start_ms, in_ms, out_ms, speed, volume, fade_in_ms, fade_out_ms, filter_key, transition_in, transition_ms)
  select c.id, c."trackId", pid, uid, c."assetId", c."startMs", c."inMs", c."outMs", c.speed, c.volume, coalesce(c."fadeInMs", 0), coalesce(c."fadeOutMs", 0), nullif(c.filter, 'none'), nullif(c."transitionIn", 'none'), coalesce(c."transitionMs", 0)
  from jsonb_to_recordset(p->'clips') as c(
    id uuid, "trackId" uuid, "assetId" uuid, "startMs" int, "inMs" int, "outMs" int, speed numeric, volume numeric, "fadeInMs" int, "fadeOutMs" int, filter text, "transitionIn" text, "transitionMs" int);

  insert into text_items (id, track_id, project_id, user_id, content, start_ms, duration_ms, style)
  select x.id, x."trackId", pid, uid, x.content, x."startMs", x."durationMs",
         jsonb_build_object('size', x.size, 'color', x.color, 'weight', x.weight, 'y', x.y, 'x', coalesce(x.x, 50), 'kind', coalesce(x.kind, 'text'), 'sourceClipId', x."sourceClipId")
  from jsonb_to_recordset(p->'texts') as x(
    id uuid, "trackId" uuid, content text, "startMs" int, "durationMs" int, size numeric, color text, weight int, y numeric, x numeric, kind text, "sourceClipId" text);

  return cur + 1;
end;
$$;


revoke execute on function save_project(jsonb, int) from public, anon;
grant execute on function save_project(jsonb, int) to authenticated;
