-- Spec 057 (#107): a reader can share one of their own stored newsletters through a public link.
-- Schema: packages/contracts/schemas/newsletter-share.schema.json.
-- Rules: specs/057-item-menu-public-sharing/data-model.md, contracts/database.md, research.md R2.
-- The link reads the stored newsletter live and cleans it here, on the server, every time it is served,
-- so the original mail never reaches a visitor. No copy is stored. Deleting the row turns the link off;
-- the row goes with its newsletter (stop following, Gmail disconnect, account deletion) by cascade.

create table public.newsletter_shares (
  token text primary key
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
    check (token ~ '^[0-9a-f]{64}$'),
  item_id uuid not null unique references public.items (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index newsletter_shares_owner_idx on public.newsletter_shares (owner_id);
alter table public.newsletter_shares enable row level security;
revoke all on table public.newsletter_shares from anon, authenticated;
grant select, delete on public.newsletter_shares to authenticated;
create policy newsletter_shares_select on public.newsletter_shares for select to authenticated
  using (owner_id = (select auth.uid()));
create policy newsletter_shares_delete on public.newsletter_shares for delete to authenticated
  using (owner_id = (select auth.uid()));

comment on table public.newsletter_shares is
  'Public links to single stored newsletters (spec 057). No row means not shared; delete the row to turn the link off.';

-- Make (or return) the live link for one of the caller's newsletters.
create function public.share_newsletter(p_item_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := (select auth.uid());
  v_token text;
begin
  if v_owner is null or not exists (
    select 1 from public.items i
    where i.id = p_item_id and i.platform = 'newsletter' and i.owner_id = v_owner
  ) then
    raise exception 'not your newsletter' using errcode = '42501';
  end if;
  insert into public.newsletter_shares (item_id, owner_id) values (p_item_id, v_owner)
    on conflict (item_id) do nothing;
  select s.token into v_token from public.newsletter_shares s where s.item_id = p_item_id;
  return v_token;
end;
$$;
revoke execute on function public.share_newsletter(uuid) from public, anon, authenticated;
grant execute on function public.share_newsletter(uuid) to authenticated;

-- Clean a newsletter for the public page (research.md R2). Order: footer cut (it needs the personal
-- links to find the footer), anchors carrying one of the reader's addresses, personal anchors,
-- tracking pixels, then every remaining address replaced with "a reader".
create function public.clean_shared_newsletter(p_html text, p_addresses text[])
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  anchor_re constant text := '<a\s[^>]*?>.*?</a>';
  personal_re constant text :=
    '(unsubscribe|opt[-_ ]?out|manage[-_ ]?(your[-_ ]?)?(subscription|preferences|email|account|newsletters?)'
    '|email[-_ ]?(preferences|settings)|update[-_ ]?(your[-_ ]?)?(profile|preferences)'
    '|view[-_ ]?(it[-_ ]?|this[-_ ]?(email[-_ ]?)?)?(in[-_ ]?(your[-_ ]?|a[-_ ]?)?browser|online)'
    '|web[-_ ]?version|forward[-_ ]?(this[-_ ]?(email[-_ ]?)?)?to[-_ ]?a[-_ ]?friend|refer[-_ ]?a[-_ ]?friend)';
  footer_re constant text :=
    '(unsubscribe|opt[-_ ]?out|manage[-_ ]?(your[-_ ]?)?(subscription|preferences|email|account|newsletters?)'
    '|email[-_ ]?(preferences|settings))';
  h text := coalesce(p_html, '');
  addrs text[];
  a text;
  pos int;
  hit int;
  hit_end int;
  piece text;
  start_at int;
  seg text;
  rev_end int;
  cut int;
  out text;
begin
  select coalesce(array_agg(distinct lower(trim(x))), '{}') into addrs
  from unnest(coalesce(p_addresses, '{}')) x
  where x is not null and trim(x) <> '';

  -- 1. footer: the first unsubscribe or manage link in the last 60% marks it.
  start_at := greatest(1, floor(length(h) * 0.4)::int);
  pos := start_at;
  cut := 0;
  loop
    hit := regexp_instr(h, anchor_re, pos, 1, 0, 'i');
    exit when hit = 0;
    hit_end := regexp_instr(h, anchor_re, pos, 1, 1, 'i');
    piece := substr(h, hit, hit_end - hit);
    if piece ~* footer_re then
      cut := hit;
      exit;
    end if;
    pos := hit_end;
  end loop;
  if cut > 0 then
    seg := lower(substr(h, start_at, cut - start_at));
    -- the last table row that opens after the 40% mark, else the nearest block that opens before the link
    rev_end := regexp_instr(reverse(seg), '[\s>]rt<', 1, 1, 1);
    if rev_end = 0 then
      rev_end := regexp_instr(reverse(seg), '[\s>](elbat|vid|dt|p)<', 1, 1, 1);
    end if;
    if rev_end > 0 then
      cut := start_at + length(seg) - rev_end + 1;
    end if;
    h := substr(h, 1, cut - 1);
  end if;

  -- 2 and 3. anchors that carry an address or mark a personal link go, with their content.
  out := '';
  pos := 1;
  loop
    hit := regexp_instr(h, anchor_re, pos, 1, 0, 'i');
    if hit = 0 then
      out := out || substr(h, pos);
      exit;
    end if;
    hit_end := regexp_instr(h, anchor_re, pos, 1, 1, 'i');
    piece := substr(h, hit, hit_end - hit);
    out := out || substr(h, pos, hit - pos);
    if not (
      piece ~* personal_re
      or exists (
        select 1 from unnest(addrs) ad
        where position(ad in lower(piece)) > 0 or position(replace(ad, '@', '%40') in lower(piece)) > 0
      )
    ) then
      out := out || piece;
    end if;
    pos := hit_end;
  end loop;
  h := out;

  -- 4. tracking pixels: images 0 to 2 px wide or high, or hidden.
  out := '';
  pos := 1;
  loop
    hit := regexp_instr(h, '<img\s[^>]*>', pos, 1, 0, 'i');
    if hit = 0 then
      out := out || substr(h, pos);
      exit;
    end if;
    hit_end := regexp_instr(h, '<img\s[^>]*>', pos, 1, 1, 'i');
    piece := substr(h, hit, hit_end - hit);
    out := out || substr(h, pos, hit - pos);
    if not (
      piece ~* '\s(width|height)\s*=\s*["'']?\s*[0-2](px)?\s*(["''\s/>])'
      or piece ~* '(^|[\s;"''])(width|height)\s*:\s*[0-2](px)?\s*(;|"|''|$)'
      or piece ~* 'display\s*:\s*none'
      or piece ~* 'visibility\s*:\s*hidden'
    ) then
      out := out || piece;
    end if;
    pos := hit_end;
  end loop;
  h := out;

  -- 5. every remaining address, plain or URL-encoded, becomes "a reader".
  foreach a in array addrs loop
    h := regexp_replace(h, regexp_replace(a, '([^a-z0-9])', '\\\1', 'g'), 'a reader', 'gi');
    h := regexp_replace(h, regexp_replace(replace(a, '@', '%40'), '([^a-z0-9])', '\\\1', 'g'), 'a reader', 'gi');
  end loop;
  return h;
end;
$$;
revoke execute on function public.clean_shared_newsletter(text, text[]) from public, anon, authenticated;

-- The public read path: one cleaned newsletter for one valid token, nothing else.
create function public.shared_newsletter(p_token text)
returns table (sender_name text, subject text, sent_at timestamptz, html text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item uuid;
  v_owner uuid;
  v_addrs text[];
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  select s.item_id, s.owner_id into v_item, v_owner from public.newsletter_shares s where s.token = p_token;
  if v_item is null then
    return;
  end if;
  select array_remove(array[(select u.email::text from auth.users u where u.id = v_owner)]
    || coalesce((select array_agg(g.email::text) from public.gmail_accounts g where g.owner_id = v_owner), '{}'), null)
    into v_addrs;
  return query
  select
    coalesce(nullif(ns.display_name, ''), ns.address)::text,
    public.clean_shared_newsletter(i.title, v_addrs),
    i.published_at,
    public.clean_shared_newsletter(b.html, v_addrs)
  from public.items i
  join public.newsletter_bodies b on b.item_id = i.id
  left join public.newsletter_senders ns on ns.id = i.sender_id
  where i.id = v_item and i.owner_id = v_owner and i.platform = 'newsletter';
end;
$$;
revoke execute on function public.shared_newsletter(text) from public, anon, authenticated;
grant execute on function public.shared_newsletter(text) to anon, authenticated;
