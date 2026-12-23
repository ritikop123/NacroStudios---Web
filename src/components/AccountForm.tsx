'use client';

import Image from 'next/image';
import Link from 'next/link';
import { type FocusEvent, type FormEvent, useState } from 'react';
import hide from '../../public/pictures/keeper-hide.webp';
import peek from '../../public/pictures/keeper-peek.webp';
import wave from '../../public/pictures/keeper-wave.webp';
import { notOpen, pages, type Page } from '@/content/account';

const poses = { wave, hide, peek };
const PASSWORD_LENGTH = 8;
const NAME_LENGTH = 20;

type Field = 'name' | 'email' | 'password';
type Errors = Partial<Record<Field, string>>;

function check(page: Page, field: Field, value: string): string | undefined {
  if (field === 'name') return value.trim() ? undefined : 'Enter a username.';
  if (field === 'email') {
    if (!value.trim()) return 'Enter your email address.';
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? undefined : 'Enter a full email address, like name@example.com.';
  }
  if (!value) return page === 'login' ? 'Enter your password.' : 'Choose a password.';
  return page === 'register' && value.length < PASSWORD_LENGTH ? `Use at least ${PASSWORD_LENGTH} characters.` : undefined;
}

export function AccountForm({ page }: { page: Page }) {
  const words = pages[page];
  const fields: Field[] = page === 'register' ? ['name', 'email', 'password'] : ['email', 'password'];
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [shown, setShown] = useState(false);
  const [onPassword, setOnPassword] = useState(false);
  const [done, setDone] = useState(false);
  const pose = !onPassword ? 'wave' : shown ? 'peek' : 'hide';

  const edited = (field: Field, value: string) => {
    setDone(false);
    if (field === 'name') setName(value);
    // A message already on screen follows the typing; a new one waits for the button.
    if (errors[field]) setErrors({ ...errors, [field]: check(page, field, value) });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const found: Errors = {};
    for (const field of fields) found[field] = check(page, field, String(data.get(field) ?? ''));
    setErrors(found);
    const first = fields.find((field) => found[field]);
    setDone(!first);
    if (first) (form.elements.namedItem(first) as HTMLInputElement).focus();
    // Accounts are not connected yet: this is where the details will be sent.
  };

  const input = (field: Field) => ({
    id: field,
    name: field,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${field}-note` : undefined,
    onChange: (event: { target: HTMLInputElement }) => edited(field, event.target.value),
  });
  const note = (field: Field) => errors[field] && <p className="field-error" id={`${field}-note`}>{errors[field]}</p>;

  const leavePassword = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOnPassword(false);
  };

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
            <div className="field" onFocus={() => setOnPassword(true)} onBlur={leavePassword}>
              <label htmlFor="password">Password{page === 'register' && <small>At least {PASSWORD_LENGTH} characters</small>}</label>
              <div className="secret">
                <input type={shown ? 'text' : 'password'} autoComplete={page === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none" spellCheck={false} {...input('password')} />
                <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
              </div>
              {note('password')}
            </div>
            <button className="button" type="submit">{words.button}</button>
            <p className="entry-status" role="status">{done && notOpen}</p>
          </form>
          <p className="entry-other">{words.other.ask} <Link href={words.other.href}>{words.other.label}</Link></p>
        </div>

        {/* Decoration: the keeper covers their eyes while a password is typed, and wears the chosen username. */}
        <div className="keeper" data-pose={pose} aria-hidden="true">
          {Object.entries(poses).map(([key, image]) => (
            <Image key={key} src={image} alt="" data-shown={key === pose} loading="eager" sizes="(max-width: 900px) 300px, 660px" />
          ))}
          <span className="name-tag">{(page === 'register' && name.trim()) || words.tag}</span>
        </div>
      </div>
    </section>
  );
}
