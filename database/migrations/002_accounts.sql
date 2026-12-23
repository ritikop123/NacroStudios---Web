-- What register and login need.

-- Password hashing (bcrypt) happens in the database: Cloudflare's free plan gives the website too little time for it.
create extension if not exists pgcrypto;

-- Recent tries to log in or register, to stop password guessing. `key` is a hash of what is counted, such as an address.
create table attempts (
  key text not null,
  created_at timestamptz not null default now()
);
create index attempts_key on attempts (key, created_at);
create index attempts_time on attempts (created_at);
