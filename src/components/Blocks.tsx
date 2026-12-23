import type { CSSProperties, ReactNode } from 'react';
import type { Block, Mark, Photo as Source } from '@/content/blocks';
import { Photo } from './Photo';
import { Video } from './Video';

type Picture = Source & { alt: string; caption?: string };

function Figure({ alt, caption, sizes, ...image }: Picture & { sizes: string }) {
  return (
    <figure>
      <div className="frame"><Photo image={image} alt={alt} sizes={sizes} /></div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

const style = (words: ReactNode, { type, attrs }: Mark): ReactNode => {
  switch (type) {
    case 'bold': return <strong>{words}</strong>;
    case 'italic': return <em>{words}</em>;
    case 'underline': return <u>{words}</u>;
    case 'strike': return <s>{words}</s>;
    case 'code': return <code>{words}</code>;
    case 'textStyle': return <span style={{ color: attrs?.color as string }}>{words}</span>;
    case 'link': {
      const href = attrs?.href as string;
      return href.startsWith('/') ? <a href={href}>{words}</a> : <a href={href} target="_blank" rel="noopener nofollow">{words}</a>;
    }
    default: return words;
  }
};

function One({ block, poster }: { block: Block; poster: Source | null }) {
  const { type, attrs = {}, content = [] } = block;
  const inside = <Blocks blocks={content} poster={poster} />;
  const align = attrs.textAlign ? { style: { textAlign: attrs.textAlign } as CSSProperties } : {};
  switch (type) {
    case 'text': return (block.marks ?? []).reduce(style, block.text);
    case 'hardBreak': return <br />;
    case 'heading': return attrs.level === 3 ? <h3 {...align}>{inside}</h3> : <h2 {...align}>{inside}</h2>;
    case 'paragraph': return <p {...align}>{inside}</p>;
    case 'bulletList': return <ul>{inside}</ul>;
    case 'orderedList': return <ol>{inside}</ol>;
    case 'listItem': return <li>{inside}</li>;
    case 'blockquote': return <blockquote>{inside}</blockquote>;
    case 'callout': return <div className="callout">{inside}</div>;
    case 'spoiler': return <details className="spoiler"><summary>{attrs.title as string || 'Show more'}</summary><div>{inside}</div></details>;
    case 'horizontalRule': return <hr />;
    case 'codeBlock': return <figure className="code">{attrs.name ? <figcaption>{attrs.name as string}</figcaption> : null}<pre tabIndex={0}>{inside}</pre></figure>;
    case 'picture': return <Figure {...attrs as Picture} sizes="(max-width: 960px) 92vw, 820px" />;
    case 'pictures': return <div className="shots">{content.map((one, i) => <Figure key={i} {...one.attrs as Picture} sizes="(max-width: 700px) 92vw, 400px" />)}</div>;
    case 'video': return <Video title={attrs.title as string || 'Video'} link={attrs.link as string} poster={poster} />;
    case 'table': {
      const headed = content[0]?.content?.every((cell) => cell.type === 'tableHeader');
      const rows = (some: Block[], scope: string) => some.map((row, i) => (
        <tr key={i}>
          {row.content?.map((cell, j) => {
            const spans = { colSpan: cell.attrs?.colspan as number, rowSpan: cell.attrs?.rowspan as number };
            const words = <Blocks blocks={cell.content ?? []} poster={poster} />;
            return cell.type === 'tableHeader' ? <th key={j} scope={scope} {...spans}>{words}</th> : <td key={j} {...spans}>{words}</td>;
          })}
        </tr>
      ));
      return <div className="table"><table>{headed && <thead>{rows(content.slice(0, 1), 'col')}</thead>}<tbody>{rows(headed ? content.slice(1) : content, 'row')}</tbody></table></div>;
    }
  }
}

/** A product's description, or a piece of it. */
export function Blocks({ blocks, poster }: { blocks: Block[]; poster: Source | null }) {
  return blocks.map((block, i) => <One key={i} block={block} poster={poster} />);
}
