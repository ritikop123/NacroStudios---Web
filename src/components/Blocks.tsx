import Image, { type StaticImageData } from 'next/image';
import type { Block, Picture } from '@/content/explore/blocks';
import { Video } from './Video';

export const topicId = (product: string, heading: string) => `${product}-${heading.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-')}`;

function Shot({ image, alt, caption, sizes = '(max-width: 960px) 92vw, 820px' }: Picture & { sizes?: string }) {
  return (
    <figure>
      <div className="frame"><Image src={image} alt={alt} sizes={sizes} /></div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

function One({ block, product, poster }: { block: Block; product: string; poster: StaticImageData }) {
  switch (block.type) {
    case 'heading': return <h2 id={topicId(product, block.text)}>{block.text}</h2>;
    case 'text': return <p>{block.text}</p>;
    case 'list': return <ul>{block.items.map((item) => <li key={item}>{item}</li>)}</ul>;
    case 'steps': return <ol>{block.items.map((item) => <li key={item}>{item}</li>)}</ol>;
    case 'picture': return <Shot {...block} />;
    case 'pictures': return <div className="shots">{block.items.map((item) => <Shot key={item.alt} {...item} sizes="(max-width: 700px) 92vw, 400px" />)}</div>;
    case 'video': return <Video title={block.title} link={block.link} poster={poster} />;
    case 'table': return (
      <table>
        <thead><tr>{block.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
        <tbody>{block.rows.map(([name, text]) => <tr key={name}><th scope="row">{name}</th><td>{text}</td></tr>)}</tbody>
      </table>
    );
    case 'code': return <figure className="code"><figcaption>{block.name}</figcaption><pre tabIndex={0}>{block.text}</pre></figure>;
  }
}

/** The content of a product's page, from its list of blocks. */
export function Blocks({ blocks, product, poster }: { blocks: Block[]; product: string; poster: StaticImageData }) {
  return blocks.map((block, i) => <One key={i} block={block} product={product} poster={poster} />);
}
