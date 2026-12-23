-- A product's page is now written in one text editor, and has pictures and a video of its own above the text.

alter table products
  -- [{"image": {"src", "width", "height"}, "alt"}], shown one at a time.
  add column gallery jsonb not null default '[]' check (jsonb_typeof(gallery) = 'array'),
  -- A YouTube link, or empty.
  add column video text not null default '';

-- The pages written so far, turned from the old blocks into the editor's own format (src/content/blocks.ts).
create function pg_temp.words(words text) returns jsonb language sql as $$
  select case when coalesce(words, '') = '' then '[]' else jsonb_build_array(jsonb_build_object('type', 'text', 'text', words)) end
$$;
create function pg_temp.box(kind text, words text) returns jsonb language sql as $$
  select jsonb_build_object('type', kind, 'content', jsonb_build_array(jsonb_build_object('type', 'paragraph', 'content', pg_temp.words(words))))
$$;
create function pg_temp.picture(old jsonb) returns jsonb language sql as $$
  select jsonb_build_object('type', 'picture', 'attrs', (old -> 'image') || jsonb_build_object('alt', coalesce(old ->> 'alt', ''), 'caption', coalesce(old ->> 'caption', '')))
$$;
create function pg_temp.node(old jsonb) returns jsonb language sql as $$
  select case old ->> 'type'
    when 'heading' then jsonb_build_object('type', 'heading', 'attrs', '{"level": 2}'::jsonb, 'content', pg_temp.words(old ->> 'text'))
    when 'text' then jsonb_build_object('type', 'paragraph', 'content', pg_temp.words(old ->> 'text'))
    when 'list' then jsonb_build_object('type', 'bulletList', 'content', (select jsonb_agg(pg_temp.box('listItem', item) order by at) from jsonb_array_elements_text(old -> 'items') with ordinality as list (item, at)))
    when 'steps' then jsonb_build_object('type', 'orderedList', 'content', (select jsonb_agg(pg_temp.box('listItem', item) order by at) from jsonb_array_elements_text(old -> 'items') with ordinality as list (item, at)))
    when 'picture' then pg_temp.picture(old)
    when 'pictures' then jsonb_build_object('type', 'pictures', 'content', (select jsonb_agg(pg_temp.picture(item) order by at) from jsonb_array_elements(old -> 'items') with ordinality as list (item, at)))
    when 'video' then jsonb_build_object('type', 'video', 'attrs', jsonb_build_object('link', coalesce(old ->> 'link', ''), 'title', old ->> 'title'))
    when 'code' then jsonb_build_object('type', 'codeBlock', 'attrs', jsonb_build_object('name', old ->> 'name'), 'content', pg_temp.words(old ->> 'text'))
    when 'table' then jsonb_build_object('type', 'table', 'content',
      jsonb_build_array(jsonb_build_object('type', 'tableRow', 'content', jsonb_build_array(pg_temp.box('tableHeader', old -> 'head' ->> 0), pg_temp.box('tableHeader', old -> 'head' ->> 1))))
      || (select jsonb_agg(jsonb_build_object('type', 'tableRow', 'content', jsonb_build_array(pg_temp.box('tableHeader', cells ->> 0), pg_temp.box('tableCell', cells ->> 1))) order by at)
          from jsonb_array_elements(old -> 'rows') with ordinality as list (cells, at)))
  end
$$;
update products set blocks = (select jsonb_agg(pg_temp.node(old) order by at) from jsonb_array_elements(blocks) with ordinality as list (old, at))
  where jsonb_array_length(blocks) > 0;
