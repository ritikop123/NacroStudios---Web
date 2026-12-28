-- Extra server slots. A plugin is a one-time buy that includes one server; an owner can buy extra
-- server slots (each +1), and paying raises their existing licence's server limit instead of making
-- a new licence. The overall cap (3) lives in the code (MAX_SERVERS).

alter table order_items
  -- 'product' is an ordinary purchase (it earns a licence). 'server_slot' is an add-on that raises an
  -- existing licence's server limit by one.
  add column kind text not null default 'product' check (kind in ('product', 'server_slot')),
  -- For a 'server_slot' item: the licence whose limit it raises. Kept as the item's own record even if
  -- the licence is later removed, so set null rather than cascade.
  add column adds_server_to bigint references licences on delete set null,
  -- When the paid slot was added to the licence, so paying is only ever applied once.
  add column slot_applied_at timestamptz;

create index order_items_adds_server_to on order_items (adds_server_to);

-- New columns are covered by the table grants nacro_web already has; nothing to grant here.
