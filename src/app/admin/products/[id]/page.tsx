import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductEditor } from '@/components/admin/ProductEditor';
import { product, rowId } from '@/lib/admin';
import { releasesOf } from '@/lib/releases';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Edit a product' };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = rowId((await params).id);
  const found = (id && await product(id)) || notFound();
  const [latest] = await releasesOf(found.id);
  return (
    <>
      <Link className="back" href="/admin/products">All products</Link>
      <h1>{found.name}</h1>
      <ProductEditor key={found.id} category={found.category} product={found} version={latest?.version} />
    </>
  );
}
