-- Licence check audit log, slot-change events, and abuse flags for /admin/licences.

alter table licences
  add column if not exists abuse_flags jsonb not null default '[]' check (jsonb_typeof(abuse_flags) = 'array'),
  add column if not exists flagged_at timestamptz,
  add column if not exists auto_paused_at timestamptz,
  add column if not exists flags_cleared_at timestamptz;

create index if not exists licences_flagged on licences (flagged_at desc) where flagged_at is not null;

-- Every POST /api/licence/check call, allowed or denied.
create table if not exists licence_checks (
  id bigint generated always as identity primary key,
  licence_id bigint references licences on delete cascade,
  licence_key text not null,
  ip inet not null,
  port integer not null check (port between 1 and 65535),
  country text,
  latitude double precision,
  longitude double precision,
  product text,
  version text,
  allowed boolean not null,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists licence_checks_licence_time on licence_checks (licence_id, created_at desc);
create index if not exists licence_checks_key_time on licence_checks (licence_key, created_at desc);
create index if not exists licence_checks_time on licence_checks (created_at desc);

-- Client-area server slot edits/additions/removals, used to spot rapid IP/port slot flipping.
create table if not exists licence_slot_events (
  id bigint generated always as identity primary key,
  licence_id bigint not null references licences on delete cascade,
  action text not null check (action in ('add', 'edit', 'remove')),
  ip inet,
  port integer,
  created_at timestamptz not null default now()
);

create index if not exists licence_slot_events_licence_time on licence_slot_events (licence_id, created_at desc);

grant select, insert, update, delete on licence_checks, licence_slot_events to nacro_web;
