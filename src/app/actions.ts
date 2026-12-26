'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ProblemName } from '@/content/account';
import { query } from '@/lib/db';
import { isEmail, isUsername, PASSWORD_LENGTH, PASSWORD_MOST } from '@/lib/password';
import { endSession, renewHint, requireUser, sessionHash, startSession, type Role } from '@/lib/session';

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
/** Where to go after logging in: the checkout someone came from, and never another website. */
const onward = (next: unknown) => (/^\/checkout\/[a-z0-9-]+\/[a-z0-9-]+$/.test(text(next)) ? text(next) : '/client-area');
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export async function register(typed: { name: string; email: string; password: string; next?: string }): Promise<Refusal> {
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
  redirect(onward(typed?.next));
}

export async function login(typed: { email: string; password: string; next?: string }): Promise<Refusal> {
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
  redirect(onward(typed?.next));
}

/** The boxes for changing how someone logs in: the new email address or password, and the password they have now. */
export type ChangeField = 'fresh' | 'current';
export type ChangeRefusal = { field?: ChangeField; problem: ProblemName } | undefined;

/** Asks for the current password again, so that an unlocked computer is not enough to take over an account. */
async function changing(typed: { current: string }, save: (user: { id: string; current: string }) => Promise<boolean>): Promise<ChangeRefusal> {
  const user = await requireUser();
  const current = text(typed?.current);
  if (!current) return { field: 'current', problem: 'noCurrent' };
  if (current.length > PASSWORD_MOST) return { field: 'current', problem: 'wrongPassword' };
  try {
    const key = `change ${user.id}`;
    if (await tooMany([{ key, most: 10, minutes: 15 }])) return { problem: 'tooMany' };
    if (!(await save({ id: user.id, current: digest(current) }))) return { field: 'current', problem: 'wrongPassword' };
    await query('delete from attempts where key = $1', [sha256(key)]);
  } catch (error) {
    const { code, constraint } = error as { code?: string; constraint?: string };
    if (code === '23505' && constraint === 'users_email') return { field: 'fresh', problem: 'usedEmail' };
    console.error('Changing a login failed:', error);
    return { problem: 'failed' };
  }
  revalidatePath('/profile');
}

export async function changeEmail(typed: { fresh: string; current: string }): Promise<ChangeRefusal> {
  const email = text(typed?.fresh).trim();
  if (!isEmail(email)) return { field: 'fresh', problem: 'badEmail' };
  return changing(typed, async ({ id, current }) => (await query(
    `update users set email = $3, email_verified_at = null where id = $1 and password_hash = crypt($2, password_hash) returning id`, [id, current, email])).length > 0);
}

export async function changePassword(typed: { fresh: string; current: string }): Promise<ChangeRefusal> {
  const password = text(typed?.fresh);
  if (password.length < PASSWORD_LENGTH) return { field: 'fresh', problem: 'shortPassword' };
  if (password.length > PASSWORD_MOST) return { field: 'fresh', problem: 'longPassword' };
  if (password === typed.current) return { field: 'fresh', problem: 'samePassword' };
  // Whoever knew the old password is logged out everywhere; this browser stays.
  return changing(typed, async ({ id, current }) => (await query(
    `with changed as (update users set password_hash = crypt($3, ${HASH}) where id = $1 and password_hash = crypt($2, password_hash) returning id),
     ended as (delete from sessions using changed where user_id = changed.id and token_hash <> $4)
     select id from changed`, [id, current, digest(password), await sessionHash()])).length > 0);
}

export async function logout() {
  await endSession();
  redirect('/');
}

export async function renewMember() {
  await renewHint();
}
