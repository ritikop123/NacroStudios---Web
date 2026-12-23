// `npm run dev`: a small PostgreSQL inside Node with the site's tables, kept in .data, and next dev on top of it.
// Set DATABASE_URL to use another database instead. Delete .data to start again with an empty one.
import { spawn } from 'node:child_process';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const env = { ...process.env };
if (!env.DATABASE_URL) {
  await mkdir('.data', { recursive: true });
  const db = await PGlite.create({ dataDir: '.data/postgres', extensions: { pgcrypto } });
  await db.exec(`
    do $$ begin
      if not exists (select from pg_roles where rolname = 'nacro_web') then create role nacro_web; end if;
    end $$;
    create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now());
  `);
  const { rows } = await db.query('select name from schema_migrations');
  const applied = new Set(rows.map((row) => row.name));
  for (const name of (await readdir('database/migrations')).sort()) {
    if (applied.has(name)) continue;
    const sql = await readFile(`database/migrations/${name}`, 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('insert into schema_migrations (name) values ($1)', [name]);
    });
    console.log(`Applied ${name}`);
  }
  const port = Number(env.DEV_DATABASE_PORT ?? 5439);
  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 50 });
  await server.start();
  env.DATABASE_URL = `postgres://postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
  console.log(`Database for development: ${env.DATABASE_URL}`);
}

const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', ...process.argv.slice(2)], { stdio: 'inherit', env });
next.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => next.kill(signal));
