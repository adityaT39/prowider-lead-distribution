import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  prettier,
  { rules: { 'no-console': 'error' } },
  globalIgnores([
    '.next/**',
    'src/generated/**',
    'next-env.d.ts',
    'playwright-report/**',
    'test-results/**',
  ]),
]);
