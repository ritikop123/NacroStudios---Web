'use client';

import { useEffect, useId, useRef, useState } from 'react';

type Question = { q: string; a: string };

const LETTER_MS = 16;
const LONGEST_MS = 2000;

function Item({ q, a, startOpen }: Question & { startOpen: boolean }) {
  const id = useId();
  const frame = useRef(0);
  const [open, setOpen] = useState(startOpen);
  const [typed, setTyped] = useState(a.length);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const toggle = () => {
    cancelAnimationFrame(frame.current);
    setOpen(!open);
    if (open || matchMedia('(prefers-reduced-motion: reduce)').matches) return setTyped(a.length);
    setTyped(0);
    const start = performance.now() + 160; // let the box begin to open first
    const duration = Math.min(LONGEST_MS, a.length * LETTER_MS);
    const type = (now: number) => {
      const done = Math.min(1, Math.max(0, now - start) / duration);
      setTyped(Math.round(done * a.length));
      if (done < 1) frame.current = requestAnimationFrame(type);
    };
    frame.current = requestAnimationFrame(type);
  };

  return (
    <div className="question" data-open={open}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={toggle}>{q}</button>
      </h3>
      <div className="answer" id={id}>
        {/* The untyped part keeps its space, so lines never jump. Screen readers get the whole answer at once. */}
        <p>
          <span className="for-readers">{a}</span>
          <span aria-hidden="true">
            {a.slice(0, typed)}
            {typed < a.length && <i className="caret" />}
            <span className="untyped">{a.slice(typed)}</span>
          </span>
        </p>
      </div>
    </div>
  );
}

export function Questions({ items }: { items: Question[] }) {
  return items.map((item, i) => <Item key={item.q} {...item} startOpen={i === 0} />);
}
