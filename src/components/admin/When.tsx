'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};
const show = (at: Date, timeZone?: string) => at.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone });

/** A time in the reader's own time zone. The server doesn't know it, so the first picture of the page has UTC. */
export function When({ at }: { at: Date }) {
  const text = useSyncExternalStore(never, () => show(at), () => show(at, 'UTC'));
  return <time dateTime={at.toISOString()}>{text}</time>;
}
