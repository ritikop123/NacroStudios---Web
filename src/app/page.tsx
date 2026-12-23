import Image from 'next/image';
import Link from 'next/link';
import heroArt from '../../public/art/hero.webp';
import { LicencePreview } from '@/components/LicencePreview';
import { Strata } from '@/components/Strata';
import { products, questions, steps } from '@/content/site';

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Your Minecraft server, ready to open</h1>
          <p>NacroStudios makes server setups, plugins and maps. Everything you buy stays in your client area, with its licence and server address.</p>
          <div className="actions">
            <a className="button" href="#products">Browse products</a>
            <Link className="button quiet" href="/register" prefetch={false}>Create account</Link>
          </div>
        </div>
        <div className="hero-art">
          <Image src={heroArt} alt="A block-built town with a copper-domed hall, market stalls and autumn trees, cut away to show caves below" priority sizes="(max-width: 1180px) 1180px, 100vw" />
        </div>
      </section>

      <section className="band soil" id="products">
        <div className="wrap">
          <div className="heading">
            <h2>What we build for your server</h2>
            <p>Start with a full setup or add one piece at a time.</p>
          </div>
          <ul className="products">
            {products.map((product) => (
              <li key={product.id} id={product.id}>
                <Image src={product.image} alt={product.alt} sizes="(max-width: 760px) 100vw, 600px" />
                <h3>{product.name}</h3>
                <p>{product.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Strata from="var(--soil)" to="var(--calcite)" seed={1} />

      <section className="band calcite" id="client-area">
        <div className="wrap">
          <div className="heading">
            <h2>Your purchases and licences in one client area</h2>
            <p>Moving to a new host? Change the IP and port on your licence yourself. Try it below.</p>
          </div>
          <LicencePreview />
        </div>
      </section>
      <Strata from="var(--calcite)" to="var(--copper)" seed={2} />

      <section className="band copper" id="how-it-works">
        <div className="wrap">
          <h2>From account to running server</h2>
          <ol className="steps">
            {steps.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <Strata from="var(--copper)" to="var(--slate)" seed={3} />

      <section className="band slate" id="questions">
        <div className="wrap questions">
          <div>
            <h2>Questions about buying and licences</h2>
            <Link className="button" href="/register" prefetch={false}>Create account</Link>
          </div>
          <div>
            {questions.map(({ q, a }, i) => (
              <details key={q} open={i === 0}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <Strata from="var(--slate)" to="var(--bedrock)" seed={4} />
    </>
  );
}
