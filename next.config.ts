import type { NextConfig } from 'next';

const config: NextConfig = {
  // Otherwise `npm run dev` prints what is sent to every action, passwords included.
  logging: { serverFunctions: false },
  // The client area and the profile were one page here at first.
  redirects: async () => [{ source: '/account', destination: '/client-area', permanent: false }],
};

export default config;
