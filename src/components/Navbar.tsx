'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { nav } from '@/content/site';
import { Logo } from './Logo';

export function Navbar() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="navbar" data-open={open}>
      <div className="wrap">
        <Logo />
        <button ref={toggle} type="button" className="menu-button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="menu" aria-label="Main">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} onClick={close}>{item.label}</Link>
          ))}
          <span className="account">
            <Link href="/login" prefetch={false} onClick={close}>Log in</Link>
            <Link className="button" href="/register" prefetch={false} onClick={close}>Create account</Link>
          </span>
        </nav>
      </div>
    </header>
  );
}
