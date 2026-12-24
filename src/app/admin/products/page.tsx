import type { Metadata } from 'next';
import Link from 'next/link';
import { Photo } from '@/components/Photo';
import { categories } from '@/content/products';
import { products } from '@/lib/admin';
import { price } from '@/lib/money';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Products' };

const names = { draft: 'Draft', published: 'In the shop', retired: 'Retired' };

export default async function Products() {
  await requireAdmin();
  const all = await products();
  return (
    <>
      <h1>Products</h1>
      {categories.map((category) => {
        const rows = all.filter((product) => product.category === category.id);
        return (
          <section key={category.id}>
            <div className="heading"><h2>{category.title}</h2><Link className="button small" href={`/admin/products/new?category=${category.id}`}>Add {category.one}</Link></div>
            {rows.length ? (
              <table className="rows">
                <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Download</th><th scope="col" className="number">Sold</th><th scope="col" className="number">Price</th></tr></thead>
                <tbody>
                  {rows.map((product) => (
                    <tr key={product.id}>
                      <th scope="row">
                        <span className="with-photo">
                          {product.image ? <Photo image={product.image} alt="" sizes="64px" /> : <i />}
                          <Link href={`/admin/products/${product.id}`}>{product.name}</Link>
                        </span>
                      </th>
                      <td data-label="Status"><span className="tag" data-tone={product.status}>{names[product.status]}</span></td>
                      <td data-label="Download"><Link href={`/admin/products/${product.id}/updates`} aria-label={`${product.version ? 'Update' : 'Add file for'} ${product.name}`}>{product.version ? 'Update' : 'Add file'}</Link>{product.version && <small>{product.version}</small>}</td>
                      <td data-label="Sold" className="number">{product.sold}</td>
                      <td data-label="Price" className="number">{price(product.cents, product.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="empty">No {category.title.toLowerCase()} yet.</p>}
          </section>
        );
      })}
    </>
  );
}
