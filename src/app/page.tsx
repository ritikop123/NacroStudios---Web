import Image from 'next/image';
import Link from 'next/link';
import breakthrough from '../../public/pictures/breakthrough.webp';
import { Questions } from '@/components/Questions';
import { Story } from '@/components/Story';
import { questions, steps } from '@/content/site';

export default function Home() {
  return (
    <>
      <Story />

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

      <section className="band wall" id="questions">
        <div className="wrap questions">
          <h2>Questions about buying and licences</h2>
          <Image className="breakthrough" src={breakthrough} alt="A creeper breaking through the wall" sizes="(max-width: 960px) 80vw, 520px" />
          <div>
            <Questions items={questions} />
            <Link className="button" href="/register" prefetch={false}>Create account</Link>
          </div>
        </div>
      </section>
    </>
  );
}
