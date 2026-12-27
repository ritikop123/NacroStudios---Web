'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { clearLicenceFlags, grantLicenceByHand, setLicenceStatus } from '@/app/admin/actions';
import type { LicenceStatus } from '@/lib/admin';

type Product = { id: string; name: string; serverLimit: number };

/** Gives a registered account a licence for a product, by hand. Shows the new key when it works. */
export function GrantLicence({ products }: { products: Product[] }) {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const [madeKey, setMadeKey] = useState<string>();
  const [busy, start] = useTransition();

  if (!products.length) {
    return <p className="empty">Add a product with a server limit first — a licence can only be granted for a product that needs one.</p>;
  }

  return (
    <form
      className="grant"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const typed = { email: String(data.get('email') ?? ''), productId: String(data.get('productId') ?? ''), serverLimit: String(data.get('serverLimit') ?? '') };
        start(async () => {
          const result = await grantLicenceByHand(typed).catch(() => ({ problem: 'That didn\'t work. Check your connection and try again.' }));
          if ('ok' in result) {
            setProblem(undefined);
            setMadeKey(result.key);
            router.refresh();
          } else {
            setMadeKey(undefined);
            setProblem(result.problem);
          }
        });
      }}
    >
      <div className="grant-fields">
        <label>Customer email<input name="email" type="email" required disabled={busy} /></label>
        <label>Product<select name="productId" required disabled={busy} defaultValue="">
          <option value="" disabled>Choose a product</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <label>Servers<input name="serverLimit" type="number" min={1} max={100} placeholder="default" disabled={busy} /></label>
      </div>
      <button type="submit" className="button" disabled={busy}>{busy ? 'Granting…' : 'Grant licence'}</button>
      {madeKey && <p className="grant-done">Granted. Licence key: <code>{madeKey}</code></p>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </form>
  );
}

const next: Record<LicenceStatus, { label: string; to: LicenceStatus; warn?: string }[]> = {
  active: [{ label: 'Pause', to: 'suspended' }, { label: 'Revoke', to: 'revoked', warn: 'This permanently stops the licence on the customer\'s next restart.' }],
  suspended: [{ label: 'Resume', to: 'active' }, { label: 'Revoke', to: 'revoked', warn: 'This permanently stops the licence on the customer\'s next restart.' }],
  revoked: [{ label: 'Restore', to: 'active' }],
};

/** Pauses, resumes, clears abuse flags, or revokes one licence, with a second click for revoking. */
export function LicenceStatusSwitch({ id, status, hasFlags = false }: { id: string; status: LicenceStatus; hasFlags?: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState<LicenceStatus | null>(null);
  const [problem, setProblem] = useState<string>();
  const [busy, start] = useTransition();

  const change = (to: LicenceStatus) => start(async () => {
    const result = await setLicenceStatus(id, to).catch(() => ({ problem: 'That didn\'t work. Try again.' }));
    setProblem(result.problem);
    setAsking(null);
    if (!result.problem) router.refresh();
  });

  const dismissFlags = (resume: boolean) => start(async () => {
    const result = await clearLicenceFlags(id, resume).catch(() => ({ problem: 'That didn\'t work. Try again.' }));
    setProblem(result.problem);
    setAsking(null);
    if (!result.problem) router.refresh();
  });

  return (
    <div className="access">
      {hasFlags && status === 'suspended' && (
        <button type="button" className="button quiet small" disabled={busy} onClick={() => dismissFlags(true)}>
          Resume &amp; clear flags
        </button>
      )}
      {hasFlags && (
        <button type="button" className="button quiet small" disabled={busy} onClick={() => dismissFlags(false)}>
          Clear flags
        </button>
      )}
      {next[status].map((option) =>
        option.warn ? (
          asking === option.to ? (
            <span key={option.to}>
              <button type="button" className="button small" disabled={busy} onClick={() => change(option.to)} autoFocus>Confirm {option.label.toLowerCase()}</button>
              <button type="button" className="button quiet small" disabled={busy} onClick={() => setAsking(null)}>Cancel</button>
            </span>
          ) : (
            <button key={option.to} type="button" className="button quiet small" disabled={busy} onClick={() => setAsking(option.to)}>{option.label}</button>
          )
        ) : (
          <button key={option.to} type="button" className="button quiet small" disabled={busy} onClick={() => change(option.to)}>{option.label}</button>
        ),
      )}
      {asking && next[status].find((o) => o.to === asking)?.warn && <p className="server-help">{next[status].find((o) => o.to === asking)?.warn}</p>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </div>
  );
}
