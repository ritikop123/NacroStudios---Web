import Image from 'next/image';
import Link from 'next/link';
import breakthrough from '../../public/pictures/breakthrough.webp';
import { LicencePreview } from '@/components/LicencePreview';
import { Story } from '@/components/world/Story';
import { questions, steps, work } from '@/content/site';

export default function Home() {
  return (
    <>
      <Story />

      <section className="work" id="our-work">
        <div className="work-stage">
          <div className="wrap">
            <h2>Our work</h2>
          </div>
          <ul className="work-track" tabIndex={0} aria-label="Our work">
            {work.map((item) => (
              <li key={item.title}>
                <figure>
                  <Image src={item.picture} alt="" sizes="(max-width: 900px) 84vw, 62vw" />
                  {item.sample && <span className="sample">Sample picture</span>}
                  <figcaption><strong>{item.title}</strong> {item.text}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band light" id="client-area">
        <div className="wrap">
          <div className="heading">
            <h2>Your purchases and licences in one client area</h2>
            <p>Moving to a new host? Change the IP and port on your licence yourself. Try it below.</p>
          </div>
          <LicencePreview />
        </div>
      </section>

      <section className="band copper" id="how-it-works">
        <div className="wrap start">
          <div>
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
          <Image className="breakthrough" src={breakthrough} alt="A creeper breaking through the wall" sizes="(max-width: 960px) 80vw, 520px" />
        </div>
      </section>

      <section className="band" id="questions">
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
    </>
  );
}
