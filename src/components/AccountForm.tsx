'use client';

import Image from 'next/image';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { type FormEvent, useState, useTransition } from 'react';
import cheer from '../../public/pictures/keeper-cheer.webp';
import hide from '../../public/pictures/keeper-hide.webp';
import peek from '../../public/pictures/keeper-peek.webp';
import point from '../../public/pictures/keeper-point.webp';
import wave from '../../public/pictures/keeper-wave.webp';
import { login, register, type Field } from '@/app/actions';
import { pages, type Page, type Problem, problems, says, strengthSays } from '@/content/account';
import { isEmail, isUsername, judge, NAME_LENGTH, PASSWORD_LENGTH } from '@/lib/password';
import { Speech } from './Speech';

const poses = { wave, point, hide, peek, cheer };

type Values = Record<Field, string>;

function check(page: Page, field: Field, value: string): Problem | undefined {
  if (field === 'name') {
    if (!value.trim()) return problems.noName;
    return isUsername(value) ? undefined : problems.badName;
  }
  if (field === 'email') {
    if (!value.trim()) return problems.noEmail;
    return isEmail(value) ? undefined : problems.badEmail;
  }
  if (!value) return page === 'login' ? problems.noPassword : problems.noNewPassword;
  return page === 'register' && value.length < PASSWORD_LENGTH ? problems.shortPassword : undefined;
}

/** What the character says and does about the box in use. */
function react(page: Page, field: Field | undefined, values: Values, shown: boolean): { line: string; pose: keyof typeof poses } {
  if (!field) return { line: pages[page].hello, pose: 'wave' };
  if (field === 'name') {
    const name = values.name.trim();
    return name ? { line: says.named(name), pose: 'wave' } : { line: says.name, pose: 'point' };
  }
  if (field === 'email') return { line: isEmail(values.email) ? says.emailed : says.email, pose: 'point' };
  if (page === 'register' && values.password) {
    const strength = judge(values.password, values.name, values.email);
    return { line: strengthSays[strength], pose: strength === 'great' || strength === 'good' ? 'cheer' : 'peek' };
  }
  if (shown && values.password) return { line: says.shown, pose: 'peek' };
  return { line: page === 'register' ? says.newPassword : says.password, pose: 'hide' };
}

export function AccountForm({ page, next }: { page: Page; /** The page to go to afterwards. */ next?: string }) {
  const words = pages[page];
  const fields: Field[] = page === 'register' ? ['name', 'email', 'password'] : ['email', 'password'];
  const [values, setValues] = useState<Values>({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, Problem>>>({});
  const [active, setActive] = useState<Field>();
  const [shown, setShown] = useState(false);
  const [sent, setSent] = useState(false); // the button was the last thing used
  const [refused, setRefused] = useState<Problem>(); // by the server, and not about one of the boxes
  const [busy, startSending] = useTransition();
  const problem = sent && !busy ? refused ?? (active && errors[active]) : undefined;
  const { line, pose } = problem ? { line: problem.says, pose: 'point' as const }
    : busy ? { line: says.busy, pose: 'wave' as const }
    : react(page, active, values, shown);

  const edited = (field: Field, value: string) => {
    setSent(false);
    setRefused(undefined);
    setActive(field); // password managers fill boxes without focusing them
    setValues((now) => ({ ...now, [field]: value }));
    // A message already on screen follows the typing; a new one waits for the button.
    if (errors[field]) setErrors({ ...errors, [field]: check(page, field, value) });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed: Values = { name: '', email: '', password: '' };
    for (const field of fields) typed[field] = String(data.get(field) ?? '');
    const show = (found: typeof errors) => {
      setErrors(found);
      const first = fields.find((field) => found[field]);
      if (!first) return false;
      setActive(first);
      (form.elements.namedItem(first) as HTMLInputElement).focus();
      return true;
    };
    setSent(true);
    setRefused(undefined);
    if (show(Object.fromEntries(fields.map((field) => [field, check(page, field, typed[field])])))) return;
    startSending(async () => {
      try {
        // Comes back only when refused: otherwise the server moves on to the account page.
        const refusal = await (page === 'register' ? register({ ...typed, next }) : login({ ...typed, next }));
        if (!refusal) return;
        if (refusal.field) show({ [refusal.field]: problems[refusal.problem] });
        else setRefused(problems[refusal.problem]);
      } catch (error) {
        unstable_rethrow(error);
        setRefused(problems.failed); // no answer, such as without internet
      }
    });
  };

  const input = (field: Field) => ({
    id: field,
    name: field,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${field}-note` : undefined,
    onFocus: () => setActive(field),
    onChange: (event: { target: HTMLInputElement }) => edited(field, event.target.value),
  });
  const note = (field: Field) => errors[field] && <p className="field-error" id={`${field}-note`}>{errors[field].note}</p>;

  return (
    <section className="entry">
      <div className="wrap">
        <div className="entry-form">
          <h1>{words.title}</h1>
          <p>{words.text}</p>
          {/* method="post" keeps a password out of the address bar if the form is sent before the script loads. */}
          <form method="post" noValidate onSubmit={submit}>
            {page === 'register' && (
              <div className="field">
                <label htmlFor="name">Username</label>
                <input type="text" autoComplete="nickname" autoCapitalize="none" spellCheck={false} maxLength={NAME_LENGTH} {...input('name')} />
                {note('name')}
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input type="email" autoComplete={page === 'login' ? 'username' : 'email'} {...input('email')} />
              {note('email')}
            </div>
            <div className="field">
              <label htmlFor="password">Password{page === 'register' && <small>At least {PASSWORD_LENGTH} characters</small>}</label>
              <div className="secret">
                <input type={shown ? 'text' : 'password'} autoComplete={page === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none" spellCheck={false} {...input('password')} />
                <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => { setShown(!shown); setActive('password'); }}>{shown ? 'Hide' : 'Show'}</button>
              </div>
              {note('password')}
              {page === 'register' && values.password && !errors.password && <Speech text={strengthSays[judge(values.password, values.name, values.email)]} />}
            </div>
            <button className="button" type="submit" aria-disabled={busy}>{busy ? words.busy : words.button}</button>
            <p className="entry-status" role="status">{refused?.note}</p>
          </form>
          <p className="entry-other">{words.other.ask} <Link href={next ? `${words.other.href}?next=${encodeURIComponent(next)}` : words.other.href}>{words.other.label}</Link></p>
        </div>

        {/* Hidden from screen readers, which get the same problems from the notes under the boxes. */}
        <div className="keeper" aria-hidden="true">
          {Object.entries(poses).map(([key, image]) => (
            <Image key={key} src={image} alt="" data-shown={key === pose} loading="eager" sizes="(max-width: 900px) 300px, 660px" />
          ))}
          <Speech text={line} />
        </div>
      </div>
    </section>
  );
}
