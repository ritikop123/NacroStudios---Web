import Image from 'next/image';
import Link from 'next/link';
import { chapters } from '@/content/site';
import { ScrollHint } from './ScrollHint';

/** The opening of the home page: one chapter for each product, fading in and out as the visitor scrolls. */
export function Story() {
  return (
    <section className="story" id="products">
      <div className="stage" aria-hidden="true" />
      <div className="chapters">
        {chapters.map(({ id, title, text, points, cutout }, i) => (
          <article className="chapter" key={id} id={id} data-tone={id}>
            <div className="chapter-text">
              {i === 0 ? <div className="opening"><ScrollHint /><h1>{title}</h1></div> : <h2>{title}</h2>}
              <p>{text}</p>
              {i === 0 && (
                <div className="actions">
                  <a className="button" href="#server-setups">See what we build</a>
                  <Link className="button quiet" href="/register">Create account</Link>
                </div>
              )}
              <div className={cutout.panel ? 'cutout panel' : 'cutout'}>
                {cutout.floating && <Image className="floating" src={cutout.floating} alt="" sizes="(max-width: 900px) 40vw, 20vw" />}
                <Image src={cutout.image} alt={cutout.alt} priority={i === 0} sizes="(max-width: 900px) 92vw, 46vw" />
              </div>
              {points && (
                <ul>
                  {points.map((point) => <li key={point.title}><div><strong>{point.title}</strong> {point.text}</div></li>)}
                </ul>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
