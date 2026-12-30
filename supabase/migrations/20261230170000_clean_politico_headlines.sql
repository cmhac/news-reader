-- Spec 144: Politico's link previews end in a short link on a line of its own, which became the end
-- of each headline. The job leaves it out from now on; this cleans the headlines it stored before.
update public.items set title = regexp_replace(title, '\s+politi\.co/\S+$', '')
where platform = 'news' and title ~ '\S\s+politi\.co/\S+$';
