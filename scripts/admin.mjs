// `npm run admin -- name@example.com`, while `npm run dev` runs: makes that account an admin in the development database.
import pg from 'pg';

const email = process.argv[2];
if (!email) throw new Error('Usage: npm run admin -- name@example.com');
const port = process.env.DEV_DATABASE_PORT ?? 5439;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL ?? `postgres://postgres@127.0.0.1:${port}/postgres?sslmode=disable` });
await client.connect();
const { rows } = await client.query(`update users set role = 'admin' where lower(email) = lower($1) returning username`, [email]);
await client.end();
console.log(rows.length ? `${rows[0].username} is an admin now. Refresh the website to see the Admin button.` : `No account uses ${email}. Register first.`);
