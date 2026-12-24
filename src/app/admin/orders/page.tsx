import type { Metadata } from 'next';
import { Filters, Pager } from '@/components/admin/Filters';
import { OrderTable, statusNames } from '@/components/admin/OrderTable';
import { categories } from '@/content/products';
import { orders, PAGE, pageNumber, type Search, word } from '@/lib/admin';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Orders' };

export default async function Orders({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const asked = await searchParams;
  const words = {
    status: Object.keys(statusNames).find((status) => status === asked.status),
    category: categories.find(({ id }) => id === asked.category)?.id,
    search: word(asked.search),
  };
  const page = pageNumber(asked.page);
  const rows = await orders({ ...words, page });
  const filtered = Object.values(words).some(Boolean) || page > 1;
  return (
    <>
      <h1>Orders</h1>
      <Filters path="/admin/orders" words={words} search="Order number, username or email" groups={[
        { name: 'category', label: 'What was bought', choices: [{ label: 'Everything' }, ...categories.map(({ id, title }) => ({ label: title, value: id }))] },
        { name: 'status', label: 'Status', choices: [{ label: 'Any status' }, ...Object.entries(statusNames).map(([value, label]) => ({ label, value }))] },
      ]} />
      {rows.length ? <OrderTable rows={rows.slice(0, PAGE)} /> : <p className="empty">{filtered ? 'No orders match this.' : 'No orders yet. They show up here as soon as someone buys something.'}</p>}
      <Pager path="/admin/orders" words={words} page={page} more={rows.length > PAGE} />
    </>
  );
}
