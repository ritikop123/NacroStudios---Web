'use client';

import type { Block, Photo, Picture } from '@/content/blocks';
import { videoId } from '@/lib/video';
import { Field, Pairs } from './fields';
import { PhotoField } from './PhotoField';

/** A picture block before its picture is chosen. Saving drops the ones left empty. */
type Loose<T> = T extends { type: 'picture' } ? { type: 'picture' } & LoosePicture : T extends { type: 'pictures' } ? { type: 'pictures'; items: LoosePicture[] } : T;
type LoosePicture = Omit<Picture, 'image'> & { image: Photo | null };
export type Draft = Loose<Block>;
/** `key` keeps each block's boxes in place while blocks move around. */
export type Keyed = { key: number; block: Draft };

const kinds: { [K in Block['type']]: { name: string; fresh: () => Extract<Draft, { type: K }> } } = {
  heading: { name: 'Heading', fresh: () => ({ type: 'heading', text: '' }) },
  text: { name: 'Text', fresh: () => ({ type: 'text', text: '' }) },
  list: { name: 'Bullet list', fresh: () => ({ type: 'list', items: [] }) },
  steps: { name: 'Numbered steps', fresh: () => ({ type: 'steps', items: [] }) },
  picture: { name: 'Picture', fresh: () => ({ type: 'picture', image: null, alt: '' }) },
  pictures: { name: 'Pictures side by side', fresh: () => ({ type: 'pictures', items: [{ image: null, alt: '' }, { image: null, alt: '' }] }) },
  video: { name: 'YouTube video', fresh: () => ({ type: 'video', title: '', link: '' }) },
  table: { name: 'Table', fresh: () => ({ type: 'table', head: ['Command', 'What it does'], rows: [['', '']] }) },
  code: { name: 'Config file', fresh: () => ({ type: 'code', name: '', text: '' }) },
};

function PictureFields({ picture, onChange }: { picture: LoosePicture; onChange: (picture: LoosePicture) => void }) {
  return (
    <>
      <PhotoField label="picture" image={picture.image} onChange={(image) => onChange({ ...picture, image })} />
      <Field label="What the picture shows" hint="For people who can't see it, and for search engines." value={picture.alt} onChange={(alt) => onChange({ ...picture, alt })} max={300} />
      <Field label="Caption (optional)" value={picture.caption ?? ''} onChange={(caption) => onChange({ ...picture, caption })} max={300} />
    </>
  );
}

function Fields({ block, onChange }: { block: Draft; onChange: (block: Draft) => void }) {
  switch (block.type) {
    case 'heading': return <Field label="Heading" value={block.text} onChange={(text) => onChange({ ...block, text })} max={200} />;
    case 'text': return <Field label="Text" rows={4} value={block.text} onChange={(text) => onChange({ ...block, text })} max={5000} />;
    case 'list': case 'steps': return <Field label={block.type === 'list' ? 'Points, one per line' : 'Steps, one per line'} rows={5} value={block.items.join('\n')} onChange={(text) => onChange({ ...block, items: text.split('\n') })} />;
    case 'picture': return <PictureFields picture={block} onChange={(picture) => onChange({ ...picture, type: 'picture' })} />;
    case 'pictures': return (
      <>
        {block.items.map((item, i) => (
          <fieldset key={i}>
            <legend>Picture {i + 1}</legend>
            <PictureFields picture={item} onChange={(picture) => onChange({ ...block, items: block.items.map((old, other) => (other === i ? picture : old)) })} />
            <button type="button" className="plain" onClick={() => onChange({ ...block, items: block.items.filter((_, other) => other !== i) })}>Remove picture {i + 1}</button>
          </fieldset>
        ))}
        <button type="button" className="button quiet small" onClick={() => onChange({ ...block, items: [...block.items, { image: null, alt: '' }] })}>Add picture</button>
      </>
    );
    case 'video': {
      const wrong = Boolean(block.link?.trim()) && !videoId(block.link);
      return (
        <>
          <Field label="YouTube link" placeholder="https://www.youtube.com/watch?v=" value={block.link ?? ''} onChange={(link) => onChange({ ...block, link })} max={500} />
          {wrong && <p className="field-error">This doesn&apos;t look like a YouTube video link yet.</p>}
          <Field label="Title" value={block.title} onChange={(title) => onChange({ ...block, title })} max={200} />
        </>
      );
    }
    case 'table': return (
      <>
        <div className="two">
          <Field label="First column" value={block.head[0]} onChange={(name) => onChange({ ...block, head: [name, block.head[1]] })} max={300} />
          <Field label="Second column" value={block.head[1]} onChange={(name) => onChange({ ...block, head: [block.head[0], name] })} max={300} />
        </div>
        <Pairs rows={block.rows} names={[block.head[0] || 'First column', block.head[1] || 'Second column']} add="Add row" onChange={(rows) => onChange({ ...block, rows })} />
      </>
    );
    case 'code': return (
      <>
        <Field label="File name" placeholder="config.yml" mono value={block.name} onChange={(name) => onChange({ ...block, name })} max={200} />
        <Field label="Contents" rows={8} mono value={block.text} onChange={(text) => onChange({ ...block, text })} max={20000} />
      </>
    );
  }
}

/** The product's own page as a list of blocks: add, fill in, move and remove. */
export function BlockEditor({ blocks, onChange }: { blocks: Keyed[]; onChange: (blocks: Keyed[]) => void }) {
  const move = (from: number, to: number) => {
    const next = [...blocks];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const add = (type: Block['type']) => onChange([...blocks, { key: Math.max(0, ...blocks.map(({ key }) => key)) + 1, block: kinds[type].fresh() }]);

  return (
    <div className="block-editor">
      <ol>
        {blocks.map(({ key, block }, i) => {
          const { name } = kinds[block.type];
          return (
            <li key={key}>
              <header>
                <strong>{name}</strong>
                <button type="button" className="plain" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${name} up`}>Up</button>
                <button type="button" className="plain" disabled={i === blocks.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${name} down`}>Down</button>
                <button type="button" className="plain" onClick={() => onChange(blocks.filter((other) => other.key !== key))} aria-label={`Remove ${name}`}>Remove</button>
              </header>
              <Fields block={block} onChange={(changed) => onChange(blocks.map((other) => (other.key === key ? { key, block: changed } : other)))} />
            </li>
          );
        })}
      </ol>
      <div className="add" role="group" aria-label="Add to the page">
        <span>Add</span>
        {Object.entries(kinds).map(([type, { name }]) => <button key={type} type="button" className="button quiet small" onClick={() => add(type as Block['type'])}>{name}</button>)}
      </div>
    </div>
  );
}
