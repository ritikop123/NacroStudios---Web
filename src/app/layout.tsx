import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/funnel-display';
import '@fontsource-variable/onest';
import './globals.css';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { SmoothScroll } from '@/components/SmoothScroll';

export const metadata: Metadata = {
  // Link previews need full addresses. The picture they show is opengraph-image.jpg in this folder.
  metadataBase: new URL('https://nacrostudios.com'),
  title: { default: 'NacroStudios | Minecraft setups, plugins and more', template: '%s | NacroStudios' },
  description: 'Minecraft setups, plugins and more from NacroStudios. Manage your purchases, licences and server addresses in one client area.',
};

export const viewport: Viewport = { themeColor: '#0d1b1d' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <SmoothScroll />
        <Navbar />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
