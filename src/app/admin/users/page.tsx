import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminSwitch } from '@/components/admin/AdminSwitch';
import { Filters, Pager } from '@/components/admin/Filters';
import { When } from '@/components/admin/When';
import { PAGE, pageNumber, type Search, users, word } from '@/lib/admin';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Users' };

const views = [{ label: 'Everyone' }, { label: 'Signed in now', value: 'online' }, { label: 'Admins', value: 'admins' }];

export default async function Users({ searchParams }: { searchParams: Search }) {
  const me = await requireAdmin();
  const asked = await searchParams;
  const words = { show: views.find(({ value }) => value && value === asked.show)?.value, search: word(asked.search) };
  const page = pageNumber(asked.page);
  const rows = await users({ ...words, page });
  return (
    <>
      <h1>Users</h1>
      <Filters path="/admin/users" words={words} search="Username or email" groups={[{ name: 'show', label: 'Which users', choices: views }]} />
      {rows.length ? (
        <table className="rows">
          <thead><tr><th scope="col">User</th><th scope="col">Joined</th><th scope="col">Now</th><th scope="col">Orders</th><th scope="col">Access</th></tr></thead>
          <tbody>
            {rows.slice(0, PAGE).map((user) => (
              <tr key={user.id}>
                <th scope="row">{user.username}<small>{user.email}</small></th>
                <td data-label="Joined"><When at={user.joined} /></td>
                <td data-label="Now">{user.disabled ? <span className="tag" data-tone="cancelled">Disabled</span> : user.sessions ? <span className="tag" data-tone="paid">Signed in</span> : 'Signed out'}</td>
                <td data-label="Orders">{user.orders ? <Link href={`/admin/orders?search=${encodeURIComponent(user.email)}`}>{user.orders}</Link> : 0}</td>
                <td data-label="Access">{user.id === me.id ? 'Admin (you)' : <AdminSwitch id={user.id} name={user.username} admin={user.role === 'admin'} disabled={user.disabled && user.role !== 'admin'} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="empty">No users match this.</p>}
      <Pager path="/admin/users" words={words} page={page} more={rows.length > PAGE} />
    </>
  );
}
