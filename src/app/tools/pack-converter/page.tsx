import type { Metadata } from 'next';
import { PackConverter } from '@/components/converter/PackConverter';
import './converter.css';

export const metadata: Metadata = {
  title: 'Pack Converter',
  description: 'Turn a Nexo pack or a folder of Minecraft models into a pack for NacroPacks, in your browser. Nothing is uploaded.',
};

export default function Page() {
  return <PackConverter />;
}
