import { execFileSync } from 'node:child_process';
import { testDatabaseUrl } from './test-database';

/** Applies the real migrations, so the tests cover them too. */
export default function setup(): void {
  const url = testDatabaseUrl();
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
    stdio: 'inherit',
  });
}
