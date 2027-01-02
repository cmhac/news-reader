-- Spec 150: the numbers of each trend at each check, so that how fast trends grow can be studied.
-- Numbers only: no post, handle or account ID. Rows are added and never changed.

create table public.trend_snapshot_names (
  id integer generated always as identity primary key,
  -- Bluesky's trending account and its feed, and one name it had.
  key text not null check (length(key) between 1 and 300),
  name text not null check (length(name) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (key, name)
);

create table public.trend_snapshots (
  name_id integer not null references public.trend_snapshot_names (id) on delete cascade,
  taken_at timestamptz not null,
  post_count integer check (post_count >= 0),
  likes integer check (likes >= 0),
  reposts integer check (reposts >= 0),
  replies integer check (replies >= 0),
  quotes integer check (quotes >= 0),
  posts integer check (posts >= 0),
  -- Of the posts read, those from the last 15, 30 and 60 minutes. Only about 150 are served.
  posts_15 integer check (posts_15 >= 0),
  posts_30 integer check (posts_30 >= 0),
  posts_60 integer check (posts_60 >= 0),
  breaking_outlets integer check (breaking_outlets >= 0),
  primary key (name_id, taken_at),
  -- The totals are all there, or the trend's posts could not be read and none is.
  check (num_nulls(likes, reposts, replies, quotes, posts, posts_15, posts_30, posts_60, breaking_outlets) in (0, 9))
);

alter table public.trend_snapshot_names enable row level security;
alter table public.trend_snapshots enable row level security;
revoke all on table public.trend_snapshot_names, public.trend_snapshots from anon, authenticated;

-- Whether a headline or post says "breaking" as an alert does: not "record-breaking", "breaking
-- down" and the like.
create function public.says_breaking(p_words text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_words, '') ~*
    '(?<![-\w])breaking\y(?! (down|up|point|out|bad|into|free|the|a|his|her|their|records?|ground)\y)';
$$;

-- p_rows: [{key, name, post_count, likes, reposts, replies, quotes, posts, posts_15, posts_30,
-- posts_60, outlet_words: [{source_id, words}]}]. outlet_words is only looked through, never kept.
-- Answers how many snapshots were added.
create function public.record_trend_snapshots(p_rows jsonb, p_at timestamptz default now())
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  r record;
  v_name integer;
  v_added integer := 0;
  v_one integer;
  v_breaking integer;
begin
  for r in
    select x.* from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as x(
      key text, name text, post_count integer, likes integer, reposts integer, replies integer,
      quotes integer, posts integer, posts_15 integer, posts_30 integer, posts_60 integer,
      outlet_words jsonb)
  loop
    select n.id into v_name from public.trend_snapshot_names n where n.key = r.key and n.name = r.name;
    if v_name is null then
      insert into public.trend_snapshot_names (key, name) values (r.key, r.name)
      on conflict (key, name) do update set name = excluded.name
      returning id into v_name;
    end if;
    v_breaking := null;
    if r.posts is not null then
      with articles as (
        select i.id, i.source_id, i.title from public.trends t
        join public.trend_items ti on ti.trend_id = t.id and ti.matches is not false
        join public.items i on i.id = ti.item_id
        where t.key = r.key and t.name = r.name
      )
      select count(*) into v_breaking from (
        select a.source_id from articles a
        where public.says_breaking(a.title)
          or exists (select 1 from public.item_posts p where p.item_id = a.id and public.says_breaking(p.text))
        union
        select w.source_id from jsonb_to_recordset(coalesce(r.outlet_words, '[]'::jsonb))
          as w(source_id uuid, words text)
        where public.says_breaking(w.words)
      ) s;
    end if;
    insert into public.trend_snapshots (name_id, taken_at, post_count, likes, reposts, replies, quotes, posts,
      posts_15, posts_30, posts_60, breaking_outlets)
    values (v_name, p_at, r.post_count, r.likes, r.reposts, r.replies, r.quotes, r.posts,
      r.posts_15, r.posts_30, r.posts_60, v_breaking)
    on conflict do nothing;
    get diagnostics v_one = row_count;
    v_added := v_added + v_one;
  end loop;
  return v_added;
end;
$$;

revoke all on function public.record_trend_snapshots(jsonb, timestamptz), public.says_breaking(text)
  from public, anon, authenticated;
grant execute on function public.record_trend_snapshots(jsonb, timestamptz), public.says_breaking(text)
  to service_role;
