-- Spec 108 (#202): readers can save news articles as well as their own newsletters.
-- News items are shared catalogue rows, so a saved mark on one stores only the reader's own mark.
-- Bluesky posts and other readers' newsletters still cannot be saved. Select and delete policies,
-- grants, views and the after-delete trigger (which only deletes newsletters) are unchanged.

drop policy reader_saved_items_insert on public.reader_saved_items;
create policy reader_saved_items_insert on public.reader_saved_items for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.items i
      where i.id = item_id
        and (
          i.platform = 'news'
          or (i.platform = 'newsletter' and i.owner_id = (select auth.uid()))
        )
    )
  );

comment on table public.reader_saved_items is
  'News articles and newsletters a reader saved for later (specs 100 and 108). No row means not saved; read and hidden state are separate.';
