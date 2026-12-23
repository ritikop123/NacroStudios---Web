'use client';

import { TableKit } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { type Editor, EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { type ReactNode, useRef, useState } from 'react';
import { type Block, colours } from '@/content/blocks';
import { linkTo } from '@/lib/description';
import { nodes } from './nodes';
import { upload } from './upload';

const extensions = [
  // Only what the page can show.
  StarterKit.configure({ heading: { levels: [2, 3] }, codeBlock: false, link: { openOnClick: false, defaultProtocol: 'https' } }),
  TextStyle, Color, TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right'] }),
  TableKit.configure({ table: { resizable: false } }),
  Placeholder.configure({ placeholder: 'Describe the product here. Type, paste, or drop pictures in.' }),
  ...nodes,
];

const lines = (...paths: string[]) => <svg viewBox="0 0 20 20" aria-hidden="true">{paths.map((path) => <path key={path} d={path} />)}</svg>;
const icons = {
  bullets: lines('M8 5h9M8 10h9M8 15h9', 'M3 5h1.5M3 10h1.5M3 15h1.5'),
  numbers: lines('M8 5h9M8 10h9M8 15h9', 'M3 3.5l1-.5v4M2.8 12.6c.2-1 2-.9 1.9.2 0 .8-1.9 1.4-1.9 2.7h2'),
  left: lines('M3 5h14M3 10h8M3 15h11'), center: lines('M3 5h14M6 10h8M4.5 15h11'), right: lines('M3 5h14M9 10h8M6 15h11'),
  quote: lines('M4 4v12', 'M8 6h9M8 10h9M8 14h6'),
  link: lines('M8.5 11.5l3-3', 'M9.5 6l1.7-1.7a3 3 0 0 1 4.3 4.3L13.7 10.4', 'M10.5 14l-1.7 1.7a3 3 0 0 1-4.3-4.3L6.3 9.6'),
  undo: lines('M4 8h8a4 4 0 0 1 0 8H8', 'M7 5L4 8l3 3'), redo: lines('M16 8H8a4 4 0 0 0 0 8h4', 'M13 5l3 3-3 3'),
};

function Tool({ label, on, disabled, run, children }: { label: string; on?: boolean; disabled?: boolean; run: () => void; children: ReactNode }) {
  // The text stays selected, because the press doesn't move the focus out of it.
  return <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={run}>{children}</button>;
}

function LinkForm({ editor, close }: { editor: Editor; close: () => void }) {
  const [href, setHref] = useState(editor.getAttributes('link').href as string ?? '');
  const [wrong, setWrong] = useState(false);
  const save = () => {
    const typed = href.trim();
    if (!typed) { editor.chain().focus().extendMarkRange('link').unsetLink().run(); return close(); }
    const address = linkTo(/^(\/|[a-z]+:)/i.test(typed) ? typed : typed.includes('@') && !typed.includes('/') ? `mailto:${typed}` : `https://${typed}`);
    if (!address) return setWrong(true);
    if (editor.state.selection.empty && !editor.isActive('link')) editor.chain().focus().insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href: address } }] }).run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: address }).run();
    close();
  };
  return (
    <div className="tool-row link-form">
      <input
        type="text" autoFocus aria-label="Link address" placeholder="https://" value={href} onChange={(event) => { setHref(event.target.value); setWrong(false); }}
        // This box is inside the product's form, so Enter must not save the product.
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); save(); } else if (event.key === 'Escape') { close(); editor.commands.focus(); } }}
      />
      <button type="button" className="button small" onClick={save}>{href.trim() || !editor.isActive('link') ? 'Set link' : 'Remove link'}</button>
      <button type="button" className="plain" onClick={() => { close(); editor.commands.focus(); }}>Cancel</button>
      {wrong && <p className="field-error" role="alert">This is not a web address.</p>}
    </div>
  );
}

function Toolbar({ editor, addPictures, busy }: { editor: Editor; addPictures: (files: File[]) => void; busy: boolean }) {
  const [linking, setLinking] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const now = useEditorState({
    editor,
    selector: ({ editor: it }) => ({
      kind: it.isActive('heading', { level: 2 }) ? '2' : it.isActive('heading', { level: 3 }) ? '3' : '',
      bold: it.isActive('bold'), italic: it.isActive('italic'), underline: it.isActive('underline'), strike: it.isActive('strike'), link: it.isActive('link'),
      colour: it.getAttributes('textStyle').color as string | undefined, bullets: it.isActive('bulletList'), numbers: it.isActive('orderedList'), quote: it.isActive('blockquote'),
      center: it.isActive({ textAlign: 'center' }), right: it.isActive({ textAlign: 'right' }), table: it.isActive('table'), undo: it.can().undo(), redo: it.can().redo(),
    }),
  });
  const go = () => editor.chain().focus();

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <div className="tool-row">
        <select aria-label="Text style" value={now.kind} onChange={({ target: { value } }) => (value ? go().setHeading({ level: Number(value) as 2 | 3 }).run() : go().setParagraph().run())}>
          <option value="">Text</option><option value="2">Heading</option><option value="3">Small heading</option>
        </select>
        <Tool label="Bold" on={now.bold} run={() => go().toggleBold().run()}><b>B</b></Tool>
        <Tool label="Italic" on={now.italic} run={() => go().toggleItalic().run()}><i>I</i></Tool>
        <Tool label="Underline" on={now.underline} run={() => go().toggleUnderline().run()}><u>U</u></Tool>
        <Tool label="Strikethrough" on={now.strike} run={() => go().toggleStrike().run()}><s>S</s></Tool>
        <select aria-label="Text colour" value={now.colour ?? ''} style={{ color: now.colour }} onChange={({ target: { value } }) => (value ? go().setColor(value).run() : go().unsetColor().run())}>
          <option value="">Colour</option>{colours.map(({ name, value }) => <option key={value} value={value} style={{ color: value }}>{name}</option>)}
        </select>
        <Tool label="Link" on={now.link} run={() => setLinking(!linking)}>{icons.link}</Tool>
        <hr />
        <Tool label="Bullet list" on={now.bullets} run={() => go().toggleBulletList().run()}>{icons.bullets}</Tool>
        <Tool label="Numbered list" on={now.numbers} run={() => go().toggleOrderedList().run()}>{icons.numbers}</Tool>
        <Tool label="Quote" on={now.quote} run={() => go().toggleBlockquote().run()}>{icons.quote}</Tool>
        <Tool label="Align left" on={!now.center && !now.right} run={() => go().unsetTextAlign().run()}>{icons.left}</Tool>
        <Tool label="Align centre" on={now.center} run={() => go().setTextAlign('center').run()}>{icons.center}</Tool>
        <Tool label="Align right" on={now.right} run={() => go().setTextAlign('right').run()}>{icons.right}</Tool>
        <hr />
        <Tool label="Undo" disabled={!now.undo} run={() => go().undo().run()}>{icons.undo}</Tool>
        <Tool label="Redo" disabled={!now.redo} run={() => go().redo().run()}>{icons.redo}</Tool>
      </div>
      <div className="tool-row">
        <span>Insert</span>
        <input ref={files} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={(event) => { addPictures([...event.target.files ?? []]); event.target.value = ''; }} />
        <Tool label="Insert pictures" disabled={busy} run={() => files.current?.click()}>{busy ? 'Uploading…' : 'Pictures'}</Tool>
        <Tool label="Insert YouTube video" run={() => go().insertContent({ type: 'video' }).run()}>YouTube video</Tool>
        <Tool label="Insert table" disabled={now.table} run={() => go().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()}>Table</Tool>
        <Tool label="Insert config file" run={() => go().insertContent({ type: 'codeBlock' }).run()}>Config file</Tool>
        <Tool label="Insert callout" run={() => go().insertContent({ type: 'callout', content: [{ type: 'paragraph' }] }).run()}>Callout</Tool>
        <Tool label="Insert spoiler" run={() => go().insertContent({ type: 'spoiler', content: [{ type: 'paragraph' }] }).run()}>Spoiler</Tool>
        <Tool label="Insert line" run={() => go().setHorizontalRule().run()}>Line</Tool>
      </div>
      {now.table && (
        <div className="tool-row">
          <span>Table</span>
          <Tool label="Add row" run={() => go().addRowAfter().run()}>Add row</Tool>
          <Tool label="Add column" run={() => go().addColumnAfter().run()}>Add column</Tool>
          <Tool label="Remove row" run={() => go().deleteRow().run()}>Remove row</Tool>
          <Tool label="Remove column" run={() => go().deleteColumn().run()}>Remove column</Tool>
          <Tool label="Remove table" run={() => go().deleteTable().run()}>Remove table</Tool>
        </div>
      )}
      {linking && <LinkForm editor={editor} close={() => setLinking(false)} />}
    </div>
  );
}

/** What was written, as plain data. An empty last line is only there to click in. */
const written = (editor: Editor): Block[] => {
  const blocks = (JSON.parse(JSON.stringify(editor.getJSON())) as Block).content ?? [];
  const last = blocks.at(-1);
  return last?.type === 'paragraph' && !last.content ? blocks.slice(0, -1) : blocks;
};

/** Writes a product's description the way it will look on its page. */
export function RichEditor({ blocks, onChange }: { blocks: Block[]; onChange: (blocks: Block[]) => void }) {
  const [state, setState] = useState<{ busy?: boolean; problem?: string }>({});
  const last = useRef<string>(undefined);

  // Pictures go in once they are uploaded, together when there are several.
  const add = async (editor: Editor, files: File[], at?: number) => {
    if (!files.length) return;
    setState({ busy: true });
    try {
      const done = await Promise.all(files.map(upload));
      const added = done.map((image) => ({ type: 'picture', attrs: { ...image, alt: '', caption: '' } }));
      const piece = added.length > 1 ? { type: 'pictures', content: added } : added[0];
      const place = Math.min(at ?? editor.state.selection.to, editor.state.doc.content.size);
      editor.chain().insertContentAt(place, piece).run();
      setState({});
    } catch (error) {
      setState({ problem: (error as Error).message });
    }
  };
  const images = (data: DataTransfer | null) => [...data?.files ?? []].filter(({ type }) => type.startsWith('image/'));

  const editor: Editor | null = useEditor({
    extensions,
    content: { type: 'doc', content: blocks.length ? blocks : [{ type: 'paragraph' }] },
    // The server has no page to put it on.
    immediatelyRender: false,
    onCreate: ({ editor: it }) => { last.current = JSON.stringify(written(it)); },
    onUpdate: ({ editor: it }) => {
      const next = written(it);
      const text = JSON.stringify(next);
      if (text === last.current) return;
      last.current = text;
      onChange(next);
    },
    editorProps: {
      // Keeps the line being typed clear of the toolbar and the save bar.
      scrollThreshold: { top: 230, bottom: 110, left: 0, right: 0 }, scrollMargin: { top: 240, bottom: 130, left: 0, right: 0 },
      attributes: { class: 'blocks', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Description' },
      // The page's own title is the only top heading.
      transformPastedHTML: (html) => html.replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<(\/?)h[4-6]\b/gi, '<$1h3'),
      handlePaste: (_, event) => {
        const files = images(event.clipboardData);
        // Word and others send a picture of the text along with the text.
        if (!files.length || event.clipboardData?.types.includes('text/html') || !editor) return false;
        void add(editor, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = images(event.dataTransfer);
        if (moved || !files.length || !editor) return false;
        event.preventDefault();
        void add(editor, files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
    },
  });

  return (
    <div className="rich">
      {editor && <Toolbar editor={editor} busy={Boolean(state.busy)} addPictures={(files) => void add(editor, files)} />}
      {state.problem && <p className="field-error" role="alert">{state.problem}</p>}
      <EditorContent editor={editor} />
    </div>
  );
}
