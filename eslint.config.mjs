import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [...next, ...typescript, { ignores: ['.next/**', 'out/**', '.open-next/**', '.wrangler/**', 'next-env.d.ts'] }];
export default config;
