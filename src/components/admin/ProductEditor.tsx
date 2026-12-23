'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState, useTransition } from 'react';
import { deleteProduct, saveProduct } from '@/app/admin/actions';
import type { Block, Photo } from '@/content/blocks';
import { categories } from '@/content/products';
import type { EditableProduct } from '@/lib/admin';
import { type ProductForm, toSlug } from '@/lib/product-form';
import type { Status } from '@/lib/shop';
import { BlockEditor, type Keyed } from './BlockEditor';
import { Field, Pairs } from './fields';
import { PhotoField } from './PhotoField';

const statuses: { value: Status; label: string; text: string }[] = [
  { value: 'draft', label: 'Draft', text: 'Only admins can see it.' },
  { value: 'published', label: 'In the shop', text: 'Everyone can see it.' },
  { value: 'retired', label: 'Retired', text: 'No longer in the shop. It stays in old orders.' },
];

type Values = Omit<ProductForm, 'blocks'> & { blocks: Keyed[] };
const start = (category: string, product?: EditableProduct): Values => (product ? {
  category: product.category, slug: product.slug, name: product.name, summary: product.summary, points: product.points, works: product.works,
  image: product.image, alt: product.alt, price: (product.cents / 100).toFixed(2), serverLimit: String(product.serverLimit ?? ''), facts: product.facts,
  blocks: product.blocks.map((block, key) => ({ key, block })), status: product.status,
} : {
  category, slug: '', name: '', summary: '', points: [], works: '', image: null, alt: '', price: '', serverLimit: '1',
  facts: [['Version', '1.0']], blocks: [], status: 'draft',
});

export function ProductEditor({ category, product }: { category: string; product?: EditableProduct }) {
  const router = useRouter();
  const [values, setValues] = useState(() => start(category, product));
  const [saved, setSaved] = useState(product && { id: product.id, slug: product.slug, category: product.category, stamp: product.stamp });
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ problem?: string; done?: string }>({});
  const [asking, setAsking] = useState(false);
  const [busy, run] = useTransition();
  const set = <K extends keyof Values>(name: K) => (value: Values[K]) => {
    setValues((now) => ({ ...now, [name]: value }));
    setDirty(true);
    setMessage({});
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  const failed = { problem: 'That didn\'t work. Check your connection and try again. Nothing you typed is lost.' };
  const save = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      // A picture block without a picture is dropped by the check on the server.
      const form = { ...values, blocks: values.blocks.map(({ block }) => block as Block) };
      const result = await saveProduct(saved?.id ?? null, saved?.stamp ?? null, form).catch(() => failed);
      if ('problem' in result) return setMessage(result);
      setSaved({ ...result, category: values.category });
      setValues((now) => ({ ...now, slug: result.slug }));
      setDirty(false);
      setMessage({ done: values.status === 'published' ? 'Saved. It is in the shop.' : 'Saved.' });
      // From now on this page edits what it just added.
      if (!saved) history.replaceState(null, '', `/admin/products/${result.id}`);
    });
  };
  const remove = () => saved && run(async () => {
    const { problem } = await deleteProduct(saved.id).catch(() => failed);
    setAsking(false);
    if (problem) return setMessage({ problem });
    setDirty(false);
    router.push('/admin/products');
  });

  return (
    <form className="editor" onSubmit={save} noValidate>
      <section>
        <h2>On the card</h2>
        <div className="two">
          <Field label="Name" value={values.name} onChange={set('name')} max={80} />
          <Field label="Price in US dollars" placeholder="9.99" value={values.price} onChange={set('price')} max={20} />
        </div>
        <Field label="Short description" rows={2} value={values.summary} onChange={set('summary')} max={300} />
        <Field label="Points, one per line" hint="Four short ones fill the card nicely." rows={4} value={values.points.join('\n')} onChange={(text) => set('points')(text.split('\n'))} />
        <Field label="Works on" placeholder="Paper 1.21" value={values.works} onChange={set('works')} max={100} />
        <PhotoField label="main picture" image={values.image} onChange={(image: Photo) => set('image')(image)} />
        <Field label="What the main picture shows" hint="For people who can't see it, and for search engines." value={values.alt} onChange={set('alt')} max={300} />
      </section>

      <section>
        <h2>Its own page</h2>
        <h3>Details beside the price</h3>
        <Pairs rows={values.facts} names={['Detail', 'Value']} add="Add detail" onChange={set('facts')} />
        <h3>Content</h3>
        <BlockEditor blocks={values.blocks} onChange={set('blocks')} />
      </section>

      <section>
        <h2>Shop settings</h2>
        <div className="two">
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" value={values.category} onChange={(event) => set('category')(event.target.value)}>
              {categories.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select>
          </div>
          <Field label="Servers per licence" hint="Leave empty if it needs no licence." value={values.serverLimit} onChange={set('serverLimit')} max={4} />
        </div>
        <Field label="Page address" hint={`/products/${values.category}/${toSlug(values.slug || values.name) || '…'}${saved ? '. Changing it breaks links people already have.' : ''}`} placeholder={toSlug(values.name)} value={values.slug} onChange={set('slug')} max={60} />
        {saved && (
          <div className="danger">
            {asking ? (
              <>
                <p>Delete {values.name || 'this product'} for good? This can&apos;t be undone.</p>
                <button type="button" className="button small" disabled={busy} onClick={remove}>Delete for good</button>
                <button type="button" className="button quiet small" disabled={busy} onClick={() => setAsking(false)}>Keep it</button>
              </>
            ) : <button type="button" className="button quiet small" onClick={() => setAsking(true)}>Delete product</button>}
          </div>
        )}
      </section>

      <div className="save-bar">
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" value={values.status} aria-describedby="status-text" onChange={(event) => set('status')(event.target.value as Status)}>
            {statuses.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <p id="status-text" role="status" data-problem={Boolean(message.problem)}>{message.problem ?? message.done ?? (dirty ? 'You have changes that are not saved.' : statuses.find(({ value }) => value === values.status)?.text)}</p>
        {saved && <Link className="button quiet" href={`/products/${saved.category}/${saved.slug}`} target="_blank">View page</Link>}
        <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}
