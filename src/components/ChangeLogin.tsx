'use client';

import { unstable_rethrow } from 'next/navigation';
import { type FormEvent, type InputHTMLAttributes, useRef, useState, useTransition } from 'react';
import { changeEmail, changePassword, type ChangeField } from '@/app/actions';
import { change, problems, type ProblemName, strengthSays } from '@/content/account';
import { isEmail, judge, PASSWORD_LENGTH } from '@/lib/password';

type Kind = 'email' | 'password';
type Errors = Partial<Record<ChangeField, ProblemName>>;

/** One row that opens into a form, for a new email address or a new password. */
export function ChangeLogin({ kind, name, email }: { kind: Kind; name: string; email: string }) {
  const words = change[kind];
  const row = useRef<HTMLDetailsElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [refused, setRefused] = useState<ProblemName>(); // by the server, and not about one of the boxes
  const [fresh, setFresh] = useState(''); // the new password, to judge it while typing
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, startSending] = useTransition();

  const check = (typed: { fresh: string; current: string }): Errors => {
    const found: Errors = {};
    if (kind === 'email') {
      if (!typed.fresh.trim()) found.fresh = 'noEmail';
      else if (!isEmail(typed.fresh)) found.fresh = 'badEmail';
      else if (typed.fresh.trim() === email) found.fresh = 'sameEmail';
    } else if (!typed.fresh) found.fresh = 'noNewPassword';
    else if (typed.fresh.length < PASSWORD_LENGTH) found.fresh = 'shortPassword';
    else if (typed.fresh === typed.current) found.fresh = 'samePassword';
    if (!typed.current) found.current = 'noCurrent';
    return found;
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed = { fresh: String(data.get('fresh') ?? ''), current: String(data.get('current') ?? '') };
    const show = (found: Errors) => {
      setErrors(found);
      const first = (['current', 'fresh'] as const).find((field) => found[field]);
      if (first) (form.elements.namedItem(first) as HTMLInputElement).focus();
      return Boolean(first);
    };
    setRefused(undefined);
    if (show(check(typed))) return;
    startSending(async () => {
      try {
        const refusal = await (kind === 'email' ? changeEmail(typed) : changePassword(typed));
        if (refusal?.field) show({ [refusal.field]: refusal.problem });
        else if (refusal) setRefused(refusal.problem);
        else {
          form.reset();
          setFresh('');
          setShown(false);
          setDone(true);
          if (row.current) {
            row.current.open = false;
            row.current.querySelector('summary')?.focus();
          }
        }
      } catch (error) {
        unstable_rethrow(error);
        setRefused('failed'); // no answer, such as without internet
      }
    });
  };

  const box = (field: ChangeField, label: string, props: InputHTMLAttributes<HTMLInputElement>, hint?: string) => {
    const id = `${kind}-${field}`;
    const problem = errors[field];
    const secret = field === 'current' || kind === 'password';
    const input = (
      <input
        id={id} name={field} type={secret && !shown ? 'password' : secret ? 'text' : 'email'} autoCapitalize="none" spellCheck={false}
        aria-invalid={Boolean(problem)} aria-describedby={problem ? `${id}-note` : undefined}
        onChange={(event) => {
          if (field === 'fresh') setFresh(event.target.value);
          if (problem) setErrors({ ...errors, [field]: undefined });
        }}
        {...props}
      />
    );
    return (
      <div className="field">
        <label htmlFor={id}>{label}{hint && <small>{hint}</small>}</label>
        {secret ? (
          <div className="secret">
            {input}
            <button type="button" aria-label={shown ? 'Hide passwords' : 'Show passwords'} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
          </div>
        ) : input}
        {problem && <p className="field-error" id={`${id}-note`}>{problems[problem].note}</p>}
      </div>
    );
  };

  return (
    <>
      <details ref={row} className="change" name="change" onToggle={(event) => { if (event.currentTarget.open) setDone(false); }}>
        <summary>{words.title}</summary>
        <form method="post" noValidate onSubmit={submit}>
          {/* Tells password managers which account this is. */}
          {kind === 'password' && <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />}
          {box('current', change.current, { autoComplete: 'current-password' })}
          {box('fresh', words.fresh, { autoComplete: kind === 'email' ? 'email' : 'new-password' }, kind === 'password' ? `At least ${PASSWORD_LENGTH} characters` : undefined)}
          {kind === 'password' && fresh && !errors.fresh && <p>{strengthSays[judge(fresh, name, email)]}</p>}
          {kind === 'password' && <p>{change.password.others}</p>}
          <button className="button" type="submit" aria-disabled={busy}>{busy ? change.busy : words.button}</button>
          <p className="field-error" role="alert">{refused && problems[refused].note}</p>
        </form>
      </details>
      <p className="change-done" role="status">{done && words.done}</p>
    </>
  );
}
