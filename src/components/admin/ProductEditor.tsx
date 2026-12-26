'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState, useTransition } from 'react';
import { deleteProduct, saveProduct } from '@/app/admin/actions';
import { Blocks } from '@/components/Blocks';
import { Showcase } from '@/components/Showcase';
import type { Photo } from '@/content/blocks';
import { categories } from '@/content/products';
import type { EditableProduct } from '@/lib/admin';
import { type ProductForm, toCents, toSlug } from '@/lib/product-form';
import type { Status } from '@/lib/shop';
import { videoId } from '@/lib/video';
import { Field, Pairs } from './fields';
import { ReleaseFields, useRelease } from './NewRelease';
import { Gallery } from './Gallery';
import { PhotoField } from './PhotoField';
import { RichEditor } from './RichEditor';

const statuses: { value: Status; label: string; text: string }[] = [
  { value: 'draft', label: 'Draft', text: 'Only admins can see it.' },
  { value: 'published', label: 'In the shop', text: 'Everyone can see it.' },
  { value: 'retired', label: 'Retired', text: 'No longer in the shop. It stays in old orders.' },
];

const start = (category: string, product?: EditableProduct): ProductForm => (product ? {
  category: product.category, slug: product.slug, name: product.name, summary: product.summary, points: product.points, works: product.works,
  image: product.image, alt: product.alt, price: (product.cents / 100).toFixed(2), serverLimit: String(product.serverLimit ?? ''), facts: product.facts,
  gallery: product.gallery, video: product.video, blocks: product.blocks, status: product.status,
} : {
  category, slug: '', name: '', summary: '', points: [], works: '', image: null, alt: '', price: '', serverLimit: '1',
  facts: [], gallery: [], video: '', blocks: [], status: 'draft',
});

/** `version` is the latest one customers can download. */
export function ProductEditor({ category, product, version }: { category: string; product?: EditableProduct; version?: string }) {
  const router = useRouter();
  const [values, setValues] = useState(() => start(category, product));
  const [saved, setSaved] = useState(product && { id: product.id, slug: product.slug, category: product.category, stamp: product.stamp });
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ problem?: string; done?: string }>({});
  const [asking, setAsking] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, run] = useTransition();
  const [latest, setLatest] = useState(version);
  const release = useRelease(latest);
  const set = <K extends keyof ProductForm>(name: K) => (value: ProductForm[K] | ((now: ProductForm[K]) => ProductForm[K])) => {
    setValues((now) => ({ ...now, [name]: typeof value === 'function' ? value(now[name]) : value }));
    setDirty(true);
    setMessage({});
  };

  useEffect(() => {
    if (!dirty && !release.file) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty, release.file]);

  const failed = { problem: 'That didn\'t work. Check your connection and try again. Nothing you typed is lost.' };
  const save = (event: FormEvent) => {
    event.preventDefault();
    // Checked first, so a product is never saved with half of its file filled in.
    const missing = release.file && release.missing();
    if (missing) return setMessage({ problem: missing });
    run(async () => {
      const result = await saveProduct(saved?.id ?? null, saved?.stamp ?? null, values).catch(() => failed);
      if ('problem' in result) return setMessage(result);
      setSaved({ ...result, category: values.category });
      setValues((now) => ({ ...now, slug: result.slug }));
      setDirty(false);
      // From now on this page edits what it just added.
      if (!saved) history.replaceState(null, '', `/admin/products/${result.id}`);
      if (release.file) {
        const typed = release.words.version.trim().replace(/^v(?=\d)/i, '');
        const problem = await release.send(result.id);
        if (problem) return setMessage({ problem: `The product is saved, but its file is not online yet. ${problem}` });
        setLatest(typed);
      }
      setMessage({ done: `Saved${release.file ? ', and the file is online' : ''}.${values.status === 'published' ? ' It is in the shop.' : ''}` });
    });
  };
  const remove = () => saved && run(async () => {
    const { problem } = await deleteProduct(saved.id).catch(() => failed);
    setAsking(false);
    if (problem) return setMessage({ problem });
    setDirty(false);
    router.push('/admin/products');
  });

  const poster = values.gallery[0]?.image ?? values.image;

  return (
    <form className="editor" onSubmit={save} noValidate>
      <section>
        <h2>Listing</h2>
        <Field label="Title" value={values.name} onChange={set('name')} max={80} />
        <Field label="Summary" hint="One or two sentences, shown under the title and on the card." rows={2} value={values.summary} onChange={set('summary')} max={300} />
        <div className="three">
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" value={values.category} onChange={(event) => set('category')(event.target.value)}>
              {categories.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select>
          </div>
          <div>
            <Field label="Price in US dollars" placeholder="9.99" value={values.price} onChange={set('price')} max={20} />
            <label className="tick"><input type="checkbox" checked={toCents(values.price) === 0} onChange={(event) => set('price')(event.target.checked ? '0' : '')} />Free for everyone with an account</label>
          </div>
          <Field label="Works on" placeholder="Paper 1.21" value={values.works} onChange={set('works')} max={100} />
        </div>
        <Field label="Points on the card, one per line" hint="Four short ones fill the card nicely." rows={4} value={values.points.join('\n')} onChange={(text) => set('points')(text.split('\n'))} />
      </section>

      <section id="file">
        <div className="heading">
          <h2>{latest ? 'File: publish an update' : 'File to download'}</h2>
          {saved && latest && <Link href={`/admin/products/${saved.id}/updates`}>All versions</Link>}
        </div>
        <p>{latest ? `Customers download version ${latest} now. Choose a newer file here to replace it.` : 'The jar or zip customers get. It goes online when you save. You can also add it later.'}</p>
        <ReleaseFields release={release} onChange={() => setMessage({})} />
      </section>

      <section>
        <h2>Pictures and video</h2>
        <h3>Cover</h3>
        <p>Shown on the card and beside the title.</p>
        <PhotoField label="cover" image={values.image} onChange={(image: Photo) => set('image')(image)} />
        <Field label="What the cover shows" hint="For people who can't see it, and for search engines." value={values.alt} onChange={set('alt')} max={300} />
        <h3>More pictures</h3>
        <p>Shown one at a time above the description.</p>
        <Gallery shots={values.gallery} onChange={set('gallery')} />
        <Field label="YouTube video" hint="Shown after the pictures. Leave it empty if there is none." placeholder="https://www.youtube.com/watch?v=" value={values.video} onChange={set('video')} max={500} />
        {values.video.trim() && !videoId(values.video) && <p className="field-error">This doesn&apos;t look like a YouTube video link yet.</p>}
      </section>

      <section>
        <div className="heading">
          <h2>Description</h2>
          <div className="modes" role="group" aria-label="Write or preview">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>Write</button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>Preview</button>
          </div>
        </div>
        {/* The editor stays in place behind the preview, so undo still works after it. */}
        <div hidden={preview}><RichEditor blocks={values.blocks} onChange={set('blocks')} /></div>
        {preview && (
          <div className="blocks preview">
            <Showcase name={values.name} shots={values.gallery} video={videoId(values.video) ? values.video : ''} poster={poster} />
            {values.blocks.length ? <Blocks blocks={values.blocks} poster={poster} /> : <p>Nothing written yet.</p>}
          </div>
        )}
      </section>

      <section>
        <h2>Details</h2>
        <p>Shown beside the price.</p>
        <Pairs rows={values.facts} names={['Detail', 'Value']} add="Add detail" onChange={set('facts')} />
        <Field label="Servers per licence" hint="Leave empty if it needs no licence." value={values.serverLimit} onChange={set('serverLimit')} max={4} />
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
        <p id="status-text" role="status" data-problem={Boolean(message.problem)}>{message.problem ?? message.done ?? (dirty || release.file ? 'You have changes that are not saved.' : statuses.find(({ value }) => value === values.status)?.text)}</p>
        {saved && <Link className="button quiet" href={`/admin/products/${saved.id}/updates`}>Files and updates</Link>}
        {saved && <Link className="button quiet" href={`/products/${saved.category}/${saved.slug}`} target="_blank">View page</Link>}
        <button className="button" type="submit" disabled={busy}>{release.busy ? `Uploading ${release.percent}%` : busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}
