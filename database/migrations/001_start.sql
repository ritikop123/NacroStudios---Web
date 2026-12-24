-- Accounts, products, orders, and licences with the servers they run on.
-- Money is in cents. Times are stored with their time zone.

create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Accounts ---------------------------------------------------------------

create table users (
  id bigint generated always as identity primary key,
  username text not null check (username = btrim(username) and char_length(username) between 1 and 20),
  email text not null check (email = btrim(email) and email like '%_@_%' and char_length(email) <= 254),
  -- Only ever a salted hash, never the password.
  password_hash text not null,
  -- 'admin' is for the admin panel that comes later.
  role text not null default 'customer' check (role in ('customer', 'admin')),
  email_verified_at timestamptz,
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index users_username on users (lower(username));
create unique index users_email on users (lower(email));
create trigger users_touch before update on users for each row execute function touch_updated_at();

-- Signed-in browsers. The browser keeps the token; only its SHA-256 is stored.
create table sessions (
  token_hash bytea primary key check (octet_length(token_hash) = 32),
  user_id bigint not null references users on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);
create index sessions_expiry on sessions (expires_at);

-- One-time links sent by email.
create table email_tokens (
  token_hash bytea primary key check (octet_length(token_hash) = 32),
  user_id bigint not null references users on delete cascade,
  purpose text not null check (purpose in ('verify_email', 'reset_password')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index email_tokens_user on email_tokens (user_id);

-- Shop ---------------------------------------------------------------------

create table categories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  short text not null default '',
  intro text not null default '',
  buy_label text not null default 'Buy',
  position integer not null default 0
);

create table products (
  id bigint generated always as identity primary key,
  category_id text not null references categories,
  -- The last part of the page address, such as /products/plugins/crates.
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  summary text not null default '',
  points text[] not null default '{}',
  works text not null default '',
  image text,
  image_alt text not null default '',
  price_cents integer not null check (price_cents >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  -- The product's own page: the same facts and blocks as src/content/explore/blocks.ts.
  facts jsonb not null default '[]' check (jsonb_typeof(facts) = 'array'),
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array'),
  -- How many servers one licence covers. Null means the product needs no licence.
  server_limit integer check (server_limit > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, slug)
);
create trigger products_touch before update on products for each row execute function touch_updated_at();

-- Files customers download, one row per version.
create table releases (
  id bigint generated always as identity primary key,
  product_id bigint not null references products,
  version text not null,
  notes text not null default '',
  -- Where the file is kept, not the file itself.
  file_key text not null,
  file_size bigint check (file_size > 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (product_id, version)
);

-- Orders ---------------------------------------------------------------------

create table orders (
  id bigint generated always as identity primary key,
  user_id bigint not null references users,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled', 'refunded')),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  total_cents integer not null check (total_cents >= 0),
  payment_provider text,
  payment_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('paid', 'refunded') or paid_at is not null)
);
create index orders_user on orders (user_id, created_at desc);
-- A payment can only pay for one order, even if its notice arrives twice.
create unique index orders_payment on orders (payment_provider, payment_reference);
create trigger orders_touch before update on orders for each row execute function touch_updated_at();

-- The name and price are copied, so an old order stays right after a product changes.
create table order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders on delete cascade,
  product_id bigint not null references products,
  name text not null,
  price_cents integer not null check (price_cents >= 0),
  unique (order_id, product_id)
);
create index order_items_product on order_items (product_id);

-- Licences -------------------------------------------------------------------

create table licences (
  id bigint generated always as identity primary key,
  licence_key text not null unique check (char_length(licence_key) >= 20),
  user_id bigint not null references users,
  product_id bigint not null references products,
  -- Null when a licence is given out by hand.
  order_item_id bigint unique references order_items,
  server_limit integer not null default 1 check (server_limit > 0),
  status text not null default 'active' check (status in ('active', 'suspended', 'revoked')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index licences_user on licences (user_id);
create index licences_product on licences (product_id);
create trigger licences_touch before update on licences for each row execute function touch_updated_at();

-- The servers a licence may run on.
create table licence_servers (
  id bigint generated always as identity primary key,
  licence_id bigint not null references licences on delete cascade,
  label text not null default '',
  -- IPv4 or IPv6, one address and not a range.
  ip inet not null check (masklen(ip) = case family(ip) when 4 then 32 else 128 end),
  port integer not null default 25565 check (port between 1 and 65535),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (licence_id, ip, port)
);
create trigger licence_servers_touch before update on licence_servers for each row execute function touch_updated_at();

-- Holds the limit even when two servers are added at the same moment.
create function check_server_limit() returns trigger language plpgsql as $$
declare
  allowed integer;
begin
  select server_limit into allowed from licences where id = new.licence_id for update;
  if (select count(*) from licence_servers where licence_id = new.licence_id and id <> new.id) >= allowed then
    raise exception 'This licence already has all its servers'
      using errcode = 'check_violation', constraint = 'licence_server_limit';
  end if;
  return new;
end $$;
create trigger licence_servers_limit before insert or update of licence_id on licence_servers
  for each row execute function check_server_limit();

-- What admins and customers changed, for the admin panel.
create table activity (
  id bigint generated always as identity primary key,
  user_id bigint references users on delete set null,
  action text not null,
  subject text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_time on activity (created_at desc);
create index activity_subject on activity (subject, created_at desc);

-- Access -----------------------------------------------------------------------
-- The website signs in as nacro_web, which can use the tables but not change or drop them.

grant usage on schema public to nacro_web;
grant select, insert, update, delete on all tables in schema public to nacro_web;
revoke update, delete on activity from nacro_web;
revoke all on schema_migrations from nacro_web;
alter default privileges in schema public grant select, insert, update, delete on tables to nacro_web;
