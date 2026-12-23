import type { NextConfig } from 'next';

const config: NextConfig = {
  // Otherwise `npm run dev` prints what is sent to every action, passwords included.
  logging: { serverFunctions: false },
};

export default config;
