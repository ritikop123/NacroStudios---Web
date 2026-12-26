-- Paying with crypto. Everyone pays to the same address, so each payment asks for an amount no other open payment has.

-- What a customer was asked to send for an order. Choosing another coin adds a row; the old one stays valid too.
create table crypto_payments (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders on delete cascade,
  -- The names in src/content/coins.ts.
  coin text not null,
  address text not null,
  -- In the coin's smallest unit, such as satoshi.
  units numeric(40, 0) not null check (units > 0),
  -- Dollars for one coin when the amount was set.
  usd_rate numeric not null check (usd_rate > 0),
  created_at timestamptz not null default now(),
  -- When the customer last picked this coin: the newest is the one they see.
  chosen_at timestamptz not null default now(),
  -- The customer has until here to send it.
  expires_at timestamptz not null,
  -- Money is still looked for until here, as it can arrive late.
  watch_until timestamptz not null,
  -- False once nobody looks for it any more, which frees its amount.
  open boolean not null default true,
  -- The transaction a customer says they sent when we did not find it ourselves.
  claimed text check (char_length(claimed) <= 200)
);
create unique index crypto_payments_amount on crypto_payments (coin, units) where open;
create index crypto_payments_order on crypto_payments (order_id, chosen_at desc);

-- Money that arrived at our addresses while payments were open.
create table crypto_transfers (
  id bigint generated always as identity primary key,
  coin text not null,
  -- The transaction and the place in it, as one transaction can pay two orders.
  ref text not null,
  txid text not null,
  address text not null,
  units numeric(40, 0) not null check (units > 0),
  sent_at timestamptz not null,
  confirmed_at timestamptz,
  seen_at timestamptz not null default now(),
  payment_id bigint references crypto_payments on delete set null,
  -- 'new' is not settled yet, 'used' paid an order, 'look' needs an admin, 'done' was put aside by one.
  state text not null default 'new' check (state in ('new', 'used', 'look', 'done')),
  unique (coin, ref)
);
create index crypto_transfers_payment on crypto_transfers (payment_id);
create index crypto_transfers_state on crypto_transfers (state) where state in ('new', 'look');

-- How far each coin has been checked, and whether that works.
create table crypto_checks (
  coin text primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  -- The last block that was read, for coins that are read block by block.
  block bigint not null default 0,
  problem text
);

grant select, insert, update, delete on crypto_payments, crypto_transfers, crypto_checks to nacro_web;
