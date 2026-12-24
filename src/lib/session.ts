import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { MEMBER_COOKIE } from './member';
import { query } from './db';

export type Role = 'customer' | 'admin';
export type User = { id: string; username: string; email: string; role: Role };

const secure = process.env.NODE_ENV === 'production';
// The __Host- prefix makes browsers refuse the cookie from any other domain or without HTTPS.
const SESSION_COOKIE = secure ? '__Host-session' : 'session';
const DAYS = 30;

const shared = { path: '/', secure, sameSite: 'lax', maxAge: DAYS * 24 * 60 * 60 } as const;
const hint = (user: Pick<User, 'role' | 'username'>) => `${user.role}.${user.username}`;

const hash = (token: string) => createHash('sha256').update(token).digest();

/** Who is logged in. Read from the database once per page, so a new role or a closed account counts at once. */
export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [user] = await query<User>(
    `select users.id, username, email, role from sessions join users on users.id = sessions.user_id
     where token_hash = $1 and expires_at > now() and disabled_at is null`,
    [hash(token)],
  );
  return user ?? null;
});

export async function requireUser(): Promise<User> {
  return (await getUser()) ?? redirect('/login');
}

/** For every admin page, and again inside every admin action: actions can be called without opening the page. */
export async function requireAdmin(): Promise<User> {
  const user = await getUser();
  return user?.role === 'admin' ? user : notFound();
}

/** How this browser's own session is stored, to keep it when the others end. */
export const sessionHash = async () => hash((await cookies()).get(SESSION_COOKIE)?.value ?? '');

/** Logs this browser in. Only in actions and route handlers, where cookies can be set. */
export async function startSession(user: Pick<User, 'id' | 'role' | 'username'>) {
  const token = randomBytes(32).toString('base64url');
  await query('delete from sessions where user_id = $1 and expires_at < now()', [user.id]);
  await query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + $3 * interval '1 day')`, [hash(token), user.id, DAYS]);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { ...shared, httpOnly: true });
  jar.set(MEMBER_COOKIE, hint(user), shared);
}

/** Tells the navbar again who is logged in, such as after someone became an admin. */
export async function renewHint() {
  const user = await getUser();
  const jar = await cookies();
  // Setting a cookie makes the browser load the page's contents again, so only when something changed.
  if (jar.get(MEMBER_COOKIE)?.value === (user ? hint(user) : undefined)) return;
  jar.set(MEMBER_COOKIE, user ? hint(user) : '', user ? shared : { path: '/', maxAge: 0 });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query('delete from sessions where token_hash = $1', [hash(token)]);
  jar.set(SESSION_COOKIE, '', { path: '/', secure, httpOnly: true, maxAge: 0 });
  jar.set(MEMBER_COOKIE, '', { path: '/', maxAge: 0 });
}
