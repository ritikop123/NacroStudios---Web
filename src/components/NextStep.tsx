import Link from 'next/link';

/** Closes the products pages. */
export function NextStep() {
  return (
    <section className="band copper next-step">
      <div className="wrap">
        <div>
          <h2>Everything you buy, in one place</h2>
          <p>Your purchases, licences and server addresses are kept in your client area.</p>
        </div>
        <Link className="button" href="/register">Create account</Link>
      </div>
    </section>
  );
}
