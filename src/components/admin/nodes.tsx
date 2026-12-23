'use client';

// The pieces of a description that the editor doesn't know by itself. src/components/Blocks.tsx shows the same pieces on the page.
import { CodeBlock } from '@tiptap/extension-code-block';
import { mergeAttributes, Node, NodeViewContent, type NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { Photo } from '@/components/Photo';
import type { Photo as Source } from '@/content/blocks';
import { videoId } from '@/lib/video';

/** Keeps a piece whole when it is copied and pasted inside the editor. */
const carried = (tag: string, kind: string, names: string[]) => ({
  addAttributes: () => Object.fromEntries(names.map((name) => [name, { default: '', rendered: false }])),
  parseHTML: () => [{ tag: `${tag}[data-${kind}]`, getAttrs: (element: HTMLElement) => { try { return JSON.parse(element.getAttribute(`data-${kind}`) ?? '') as Record<string, unknown>; } catch { return false as const; } } }],
});

function Words({ label, name, node, updateAttributes }: NodeViewProps & { label: string; name: string }) {
  return <input type="text" aria-label={label} placeholder={label} maxLength={name === 'link' ? 500 : 200} value={node.attrs[name] as string ?? ''} onChange={(event) => updateAttributes({ [name]: event.target.value })} />;
}

function PictureView(props: NodeViewProps) {
  const { src, width, height } = props.node.attrs as Source;
  return (
    <NodeViewWrapper as="figure" data-chosen={props.selected}>
      <div className="frame" data-drag-handle><Photo image={{ src, width, height }} alt="" sizes="820px" /></div>
      <div className="piece" contentEditable={false}>
        <Words {...props} name="caption" label="Caption (optional)" />
        <Words {...props} name="alt" label="What the picture shows, for people who can't see it" />
        <button type="button" className="plain" onClick={props.deleteNode}>Remove</button>
      </div>
    </NodeViewWrapper>
  );
}

function VideoView(props: NodeViewProps) {
  const link = props.node.attrs.link as string;
  const id = videoId(link);
  return (
    <NodeViewWrapper as="figure" data-chosen={props.selected}>
      <div className="frame video-still" data-drag-handle>
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own still, only shown to admins */}
        {id ? <><img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" /><span className="play" /></> : <p>{link ? 'This is not a YouTube video link yet.' : 'Paste a YouTube link below.'}</p>}
      </div>
      <div className="piece" contentEditable={false}>
        <Words {...props} name="link" label="YouTube link" />
        <Words {...props} name="title" label="Title" />
        <button type="button" className="plain" onClick={props.deleteNode}>Remove</button>
      </div>
    </NodeViewWrapper>
  );
}

function SpoilerView(props: NodeViewProps) {
  return (
    <NodeViewWrapper className="spoiler">
      <div className="piece" contentEditable={false}>
        <Words {...props} name="title" label="Title people click to open it" />
        <button type="button" className="plain" onClick={props.deleteNode}>Remove</button>
      </div>
      <NodeViewContent />
    </NodeViewWrapper>
  );
}

function FileView(props: NodeViewProps) {
  return (
    <NodeViewWrapper as="figure" className="code">
      <div className="piece" contentEditable={false}>
        <Words {...props} name="name" label="File name, such as config.yml" />
        <button type="button" className="plain" onClick={props.deleteNode}>Remove</button>
      </div>
      <pre><NodeViewContent<'code'> as="code" /></pre>
    </NodeViewWrapper>
  );
}

const picture = Node.create({
  name: 'picture', group: 'block', atom: true, draggable: true,
  ...carried('figure', 'picture', ['src', 'width', 'height', 'alt', 'caption']),
  renderHTML: ({ node }) => ['figure', { 'data-picture': JSON.stringify(node.attrs) }],
  addNodeView: () => ReactNodeViewRenderer(PictureView),
});
const pictures = Node.create({
  name: 'pictures', group: 'block', content: 'picture+', isolating: true,
  parseHTML: () => [{ tag: 'div[data-pictures]' }],
  renderHTML: () => ['div', { 'data-pictures': '', class: 'shots' }, 0],
});
const video = Node.create({
  name: 'video', group: 'block', atom: true, draggable: true,
  ...carried('figure', 'video', ['link', 'title']),
  renderHTML: ({ node }) => ['figure', { 'data-video': JSON.stringify(node.attrs) }],
  addNodeView: () => ReactNodeViewRenderer(VideoView),
});
const callout = Node.create({
  name: 'callout', group: 'block', content: 'block+', defining: true,
  parseHTML: () => [{ tag: 'div.callout' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { class: 'callout' }), 0],
});
const spoiler = Node.create({
  name: 'spoiler', group: 'block', content: 'block+', defining: true,
  ...carried('section', 'spoiler', ['title']),
  renderHTML: ({ node }) => ['section', { 'data-spoiler': JSON.stringify(node.attrs) }, 0],
  addNodeView: () => ReactNodeViewRenderer(SpoilerView),
});
const file = CodeBlock.extend({
  addAttributes: () => ({
    name: { default: '', parseHTML: (element: HTMLElement) => element.getAttribute('data-name') ?? '', renderHTML: ({ name }: Record<string, unknown>) => ({ 'data-name': name }) },
  }),
  addNodeView: () => ReactNodeViewRenderer(FileView),
});

export const nodes = [picture, pictures, video, callout, spoiler, file];
