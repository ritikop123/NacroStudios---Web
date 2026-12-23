import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductEditor } from '@/components/admin/ProductEditor';
import { categories } from '@/content/products';
import type { Search } from '@/lib/admin';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Add a product' };

export default async function NewProduct({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const asked = (await searchParams).category;
  const category = categories.find(({ id }) => id === asked) ?? categories[0];
  return (
    <>
      <Link className="back" href="/admin/products">All products</Link>
      <h1>Add a {category.one}</h1>
      <ProductEditor key={category.id} category={category.id} />
    </>
  );
}
