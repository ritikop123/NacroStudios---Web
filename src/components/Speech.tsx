'use client';

import { useEffect, useState } from 'react';

const LETTER_MS = 18;

/** A message box that types its text. When the text changes, the part that stays the same is not typed again. */
export function Speech({ text }: { text: string }) {
  const [said, setSaid] = useState({ text, typed: text.length });
  if (said.text !== text) {
    let same = 0;
    while (same < said.typed && text[same] === said.text[same]) same++;
    setSaid({ text, typed: same });
  }
  const typing = said.typed < text.length;

  useEffect(() => {
    if (!typing) return;
    const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 1;
    const timer = setInterval(() => setSaid((now) => ({ ...now, typed: Math.min(now.text.length, now.typed + step) })), LETTER_MS);
    return () => clearInterval(timer);
  }, [typing, text]);

  return (
    <p className="speech" aria-hidden="true">
      {text.slice(0, said.typed)}
      <span className="untyped">{text.slice(said.typed)}</span>
    </p>
  );
}
