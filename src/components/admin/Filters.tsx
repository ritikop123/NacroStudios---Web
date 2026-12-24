import Link from 'next/link';

export type Choice = { label: string; value?: string };
type Words = Record<string, string | undefined>;

const address = (path: string, words: Words) => {
  const query = new URLSearchParams(Object.entries(words).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return query.size ? `${path}?${query}` : path;
};

/** Filter links and a search box that keep each other's choice in the address. */
export function Filters({ path, words, groups, search }: { path: string; words: Words; groups: { name: string; label: string; choices: Choice[] }[]; search: string }) {
  return (
    <div className="filters">
      {groups.map(({ name, label, choices }) => (
        <nav className="switch" key={name} aria-label={label}>
          {choices.map((choice) => (
            <Link key={choice.label} href={address(path, { ...words, [name]: choice.value })} aria-current={words[name] === choice.value ? 'page' : undefined}>{choice.label}</Link>
          ))}
        </nav>
      ))}
      <form action={path} role="search">
        {groups.map(({ name }) => words[name] && <input key={name} type="hidden" name={name} value={words[name]} />)}
        <input type="search" name="search" defaultValue={words.search} aria-label={search} placeholder={search} maxLength={100} />
        <button className="button quiet" type="submit">Search</button>
      </form>
    </div>
  );
}

export function Pager({ path, words, page, more }: { path: string; words: Words; page: number; more: boolean }) {
  if (page === 1 && !more) return null;
  const to = (number: number) => address(path, { ...words, page: number > 1 ? String(number) : undefined });
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 && <Link className="button quiet" href={to(page - 1)}>Newer</Link>}
      <span>Page {page}</span>
      {more && <Link className="button quiet" href={to(page + 1)}>Older</Link>}
    </nav>
  );
}
