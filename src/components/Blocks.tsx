import type { Block, Photo as Source, Picture } from '@/content/blocks';
import { Photo } from './Photo';
import { Video } from './Video';

function Shot({ image, alt, caption, sizes = '(max-width: 960px) 92vw, 820px' }: Picture & { sizes?: string }) {
  return (
    <figure>
      <div className="frame"><Photo image={image} alt={alt} sizes={sizes} /></div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

function One({ block, poster }: { block: Block; poster: Source | null }) {
  switch (block.type) {
    case 'heading': return <h2>{block.text}</h2>;
    case 'text': return <p>{block.text}</p>;
    case 'list': return <ul>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>;
    case 'steps': return <ol>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ol>;
    case 'picture': return <Shot {...block} />;
    case 'pictures': return <div className="shots">{block.items.map((item, i) => <Shot key={i} {...item} sizes="(max-width: 700px) 92vw, 400px" />)}</div>;
    case 'video': return <Video title={block.title} link={block.link} poster={poster} />;
    case 'table': return (
      <table>
        <thead><tr>{block.head.map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr></thead>
        <tbody>{block.rows.map(([name, text], i) => <tr key={i}><th scope="row">{name}</th><td>{text}</td></tr>)}</tbody>
      </table>
    );
    case 'code': return <figure className="code"><figcaption>{block.name}</figcaption><pre tabIndex={0}>{block.text}</pre></figure>;
  }
}

/** The content of a product's page, from its list of blocks. */
export function Blocks({ blocks, poster }: { blocks: Block[]; poster: Source | null }) {
  return blocks.map((block, i) => <One key={i} block={block} poster={poster} />);
}
