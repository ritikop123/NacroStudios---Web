'use server';

import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ProblemName } from '@/content/account';
import { query } from '@/lib/db';
import { isEmail, isUsername, PASSWORD_LENGTH, PASSWORD_MOST } from '@/lib/password';
import { endSession, renewHint, startSession, type Role } from '@/lib/session';

export type Field = 'name' | 'email' | 'password';
/** Without a field, the problem is not about anything that was typed. */
export type Refusal = { field?: Field; problem: ProblemName };

const sha256 = (text: string) => createHash('sha256').update(text).digest('base64');
/** What the database hashes with bcrypt, which reads only 72 bytes. The password itself never leaves the website. */
const digest = (password: string) => sha256(password.normalize('NFKC'));
const HASH = `gen_salt('bf', 11)`;

/** Counts this try under each key, and says whether any of them had too many. */
async function tooMany(limits: { key: string; most: number; minutes: number }[]): Promise<boolean> {
  await query(`delete from attempts where created_at < now() - interval '1 day'`);
  await query('insert into attempts (key) select unnest($1::text[])', [limits.map(({ key }) => sha256(key))]);
  for (const { key, most, minutes } of limits) {
    const [{ tries }] = await query<{ tries: number }>(
      `select count(*)::int as tries from attempts where key = $1 and created_at > now() - $2 * interval '1 minute'`, [sha256(key), minutes]);
    if (tries > most) return true;
  }
  return false;
}

// Cloudflare sets this itself; a visitor can't choose it. Missing in development.
const visitor = async () => (await headers()).get('cf-connecting-ip') ?? 'local';
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export async function register(typed: { name: string; email: string; password: string }): Promise<Refusal> {
  const name = text(typed?.name).trim();
  const email = text(typed?.email).trim();
  const password = text(typed?.password);
  if (!isUsername(name)) return { field: 'name', problem: 'badName' };
  if (!isEmail(email)) return { field: 'email', problem: 'badEmail' };
  if (password.length < PASSWORD_LENGTH) return { field: 'password', problem: 'shortPassword' };
  if (password.length > PASSWORD_MOST) return { field: 'password', problem: 'longPassword' };

  let user: { id: string; role: Role; username: string };
  try {
    if (await tooMany([{ key: `register ${await visitor()}`, most: 20, minutes: 60 }])) return { problem: 'tooMany' };
    [user] = await query(`insert into users (username, email, password_hash) values ($1, $2, crypt($3, ${HASH})) returning id, role, username`, [name, email, digest(password)]);
    await startSession(user);
  } catch (error) {
    const { code, constraint } = error as { code?: string; constraint?: string };
    if (code === '23505' && constraint === 'users_username') return { field: 'name', problem: 'takenName' };
    if (code === '23505' && constraint === 'users_email') return { field: 'email', problem: 'takenEmail' };
    console.error('Register failed:', error);
    return { problem: 'failed' };
  }
  redirect('/client-area');
}

export async function login(typed: { email: string; password: string }): Promise<Refusal> {
  const email = text(typed?.email).trim().toLowerCase();
  const password = text(typed?.password);
  if (!isEmail(email)) return { field: 'email', problem: 'badEmail' };
  if (!password || password.length > PASSWORD_MOST) return { field: 'password', problem: 'wrongLogin' };

  try {
    const from = await visitor();
    const own = `login ${email} ${from}`;
    // The last limit stops guessing from many places at once, set high so that a stranger can't easily lock someone out.
    if (await tooMany([{ key: own, most: 10, minutes: 15 }, { key: `login ${from}`, most: 60, minutes: 15 }, { key: `login ${email}`, most: 200, minutes: 60 }])) return { problem: 'tooMany' };
    const [user] = await query<{ id: string; role: Role; username: string; right: boolean; closed: boolean }>(
      `select id, role, username, password_hash = crypt($2, password_hash) as right, disabled_at is not null as closed from users where lower(email) = $1`, [email, digest(password)]);
    // As slow as a real check, so the time taken doesn't tell which emails have an account.
    if (!user) await query(`select crypt($1, ${HASH})`, [digest(password)]);
    if (!user?.right) return { field: 'password', problem: 'wrongLogin' };
    if (user.closed) return { problem: 'closed' };
    await query('delete from attempts where key = $1', [sha256(own)]);
    await startSession(user);
  } catch (error) {
    console.error('Login failed:', error);
    return { problem: 'failed' };
  }
  redirect('/client-area');
}

export async function logout() {
  await endSession();
  redirect('/');
}

export async function renewMember() {
  await renewHint();
}
