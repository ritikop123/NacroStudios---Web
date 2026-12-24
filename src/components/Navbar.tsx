'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { renewMember } from '@/app/actions';
import { nav } from '@/content/site';
import { readMember } from '@/lib/member';
import { Logo } from './Logo';

const never = () => () => {};

export function Navbar() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  // Looked up again on every render, so also after logging in or out, which moves to another page.
  const member = useSyncExternalStore(never, readMember, () => undefined);
  const [, role, name] = member?.match(/^([a-z]+)\.?(.*)$/) ?? [];
  const known = Boolean(role);
  const [, look] = useState(0);
  const close = () => setOpen(false);

  // Once per visit, as someone may have become an admin, or stopped being one, since they logged in.
  useEffect(() => {
    if (known) renewMember().then(() => look((times) => times + 1), () => {});
  }, [known]);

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
            <Link key={item.href} href={item.href} aria-current={path.startsWith(item.href) ? 'page' : undefined} onClick={close}>{item.label}</Link>
          ))}
          <span className="account">
            {role ? (
              <>
                <Link href="/client-area" aria-current={path === '/client-area' ? 'page' : undefined} onClick={close}>Client area</Link>
                {role === 'admin' && <Link className="button quiet" href="/admin" aria-current={path.startsWith('/admin') ? 'page' : undefined} onClick={close}>Admin</Link>}
                <Link className="button" href="/profile" aria-label={name && `${name}, your profile`} aria-current={path === '/profile' ? 'page' : undefined} onClick={close}>{name || 'Profile'}</Link>
              </>
            ) : (
              <>
                <Link href="/login" onClick={close}>Log in</Link>
                <Link className="button" href="/register" onClick={close}>Create account</Link>
              </>
            )}
          </span>
        </nav>
      </div>
    </header>
  );
}
