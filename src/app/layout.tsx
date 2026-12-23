import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/funnel-display';
import '@fontsource-variable/onest';
import './globals.css';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { SmoothScroll } from '@/components/SmoothScroll';

export const metadata: Metadata = {
  title: { default: 'NacroStudios | Minecraft server setups, plugins and menus', template: '%s | NacroStudios' },
  description: 'Minecraft server setups, plugins, menus, custom configs and optimizations from NacroStudios. Manage your purchases, licences and server addresses in one client area.',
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
