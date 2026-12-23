'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { setAdmin } from '@/app/admin/actions';

/** Makes someone an admin or a customer again, after a second click. */
export function AdminSwitch({ id, name, admin, disabled }: { id: string; name: string; admin: boolean; disabled: boolean }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [busy, start] = useTransition();
  const router = useRouter();
  const go = () => start(async () => {
    const result = await setAdmin(id, !admin).catch(() => ({ problem: 'That didn\'t work. Check your connection and try again.' }));
    setProblem(result.problem);
    setAsking(false);
    router.refresh();
  });

  return (
    <div className="access">
      {asking ? (
        <>
          <p>{admin ? `${name} will no longer see this dashboard.` : `${name} will see every order and user, and can change products and admins.`}</p>
          <button type="button" className="button small" disabled={busy} onClick={go} autoFocus>{admin ? 'Remove admin' : 'Make admin'}</button>
          <button type="button" className="button quiet small" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
        </>
      ) : (
        <>
          <span>{admin ? 'Admin' : 'Customer'}</span>
          <button type="button" className="button quiet small" disabled={disabled} onClick={() => setAsking(true)} aria-label={admin ? `Remove ${name} as admin` : `Make ${name} an admin`}>{admin ? 'Remove admin' : 'Make admin'}</button>
        </>
      )}
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </div>
  );
}
