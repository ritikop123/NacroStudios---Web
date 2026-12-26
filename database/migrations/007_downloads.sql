-- The files customers download, one per version of a product, and who downloaded what.

create table files (
  id uuid primary key default gen_random_uuid(),
  product_id bigint not null references products on delete cascade,
  -- As customers save it, such as Crates-1.2.jar.
  name text not null check (char_length(name) between 5 and 120),
  size bigint not null check (size between 1 and 500000000),
  uploaded_by bigint references users on delete set null,
  created_at timestamptz not null default now()
);
create index files_product on files (product_id);

-- In pieces, so that no single request to the website has to carry a whole file.
create table file_parts (
  file_id uuid not null references files on delete cascade,
  part integer not null check (part >= 0),
  bytes bytea not null check (octet_length(bytes) between 1 and 500000),
  primary key (file_id, part)
);
-- A jar or zip is compressed already, so trying again only costs time.
alter table file_parts alter column bytes set storage external;

-- Nothing has written to releases before this.
alter table releases drop column file_key, drop column file_size, add column file_id uuid not null unique references files;
alter table releases drop constraint releases_product_id_fkey, add foreign key (product_id) references products on delete cascade;

-- Tells a customer whether a newer version came out since their last download.
create table downloads (
  user_id bigint not null references users on delete cascade,
  release_id bigint not null references releases on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, release_id)
);
create index downloads_release on downloads (release_id);

grant select, insert, update, delete on files, file_parts, downloads to nacro_web;
