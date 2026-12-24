-- What the admin dashboard needs: pictures uploaded by admins, and the size of each product's picture.

create table pictures (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('image/webp', 'image/png', 'image/jpeg')),
  -- The browser shrinks a picture before sending it, so these stay small.
  bytes bytea not null check (octet_length(bytes) between 1 and 5000000),
  uploaded_by bigint references users on delete set null,
  created_at timestamptz not null default now()
);

-- {"src": "/media/<id>", "width": 1200, "height": 900}, the same shape as a picture inside a block.
alter table products alter column image type jsonb using null;
alter table products add check (jsonb_typeof(image) = 'object');

create index orders_time on orders (created_at desc);
create index users_time on users (created_at desc);

-- Their wording and pictures are in src/content/products.ts.
insert into categories (id, title, position) values ('plugins', 'Plugins', 0), ('server-setups', 'Server setups', 1);
