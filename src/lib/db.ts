import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { Client } from 'pg';

/** Runs one statement and returns its rows. Values always go in `params`, never into the text. Ids come back as strings. */
export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

/** On Cloudflare the database is behind Hyperdrive; anywhere else DATABASE_URL says where it is. */
async function address(): Promise<string> {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const { env } = await getCloudflareContext({ async: true });
  return (env as { HYPERDRIVE: { connectionString: string } }).HYPERDRIVE.connectionString;
}

// Workers can't share a connection between requests. A new one is cheap: Hyperdrive keeps the real ones open.
async function connected<T>(work: (query: Query) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: await address(), connectionTimeoutMillis: 10_000 });
  // Without a listener, a connection that drops between statements would end the whole process.
  let open = true;
  client.on('error', (error) => open && console.error('Database connection lost:', error.message));
  await client.connect();
  try {
    return await work(async (sql, params) => (await client.query(sql, params)).rows);
  } finally {
    open = false;
    await client.end().catch(() => {});
  }
}

export const query: Query = (sql, params) => connected((run) => run(sql, params));

/** Everything done with the given `query` is kept, or nothing if `work` throws. */
export const transaction = <T>(work: (query: Query) => Promise<T>): Promise<T> =>
  connected(async (run) => {
    await run('begin');
    try {
      const result = await work(run);
      await run('commit');
      return result;
    } catch (error) {
      await run('rollback').catch(() => {});
      throw error;
    }
  });
