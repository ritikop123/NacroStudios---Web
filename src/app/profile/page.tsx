import type { Metadata } from 'next';
import { logout } from '@/app/actions';
import { ChangeLogin } from '@/components/ChangeLogin';
import { profile } from '@/content/account';
import { query } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: profile.title, robots: { index: false } };

const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

export default async function Profile() {
  const user = await requireUser();
  const [{ created_at: since }] = await query<{ created_at: Date }>('select created_at from users where id = $1', [user.id]);

  return (
    <section className="area">
      <div className="wrap">
        <h1>{profile.hello(user.username)}</h1>
        <p>{profile.text}</p>
        <div className="area-parts">
          <section aria-labelledby="details">
            <h2 id="details">{profile.details}</h2>
            <dl className="area-list">
              <div><dt>{profile.name}</dt><dd>{user.username}</dd></div>
              <div><dt>{profile.email}</dt><dd>{user.email}</dd></div>
              <div><dt>{profile.since}</dt><dd>{day.format(since)}</dd></div>
            </dl>
            <form action={logout}><button className="button quiet" type="submit">{profile.logout}</button></form>
          </section>
          <section aria-labelledby="security">
            <h2 id="security">{profile.security}</h2>
            <ChangeLogin kind="email" name={user.username} email={user.email} />
            <ChangeLogin kind="password" name={user.username} email={user.email} />
          </section>
        </div>
      </div>
    </section>
  );
}
