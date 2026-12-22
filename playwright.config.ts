import { defineConfig, devices } from '@playwright/test';

/** Set BASE_URL to run the smoke tests against a deployed site instead of a local server. */
const deployedUrl = process.env.BASE_URL;
const localUrl = 'http://localhost:3000';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  // Only tests that change nothing may run against a deployed site. The rule is here, because the
  // --grep option does not apply to the projects that another project depends on.
  grep: deployedUrl ? /@smoke/ : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: deployedUrl ?? localUrl,
    trace: 'retain-on-failure',
    // Lets a machine use an installed browser instead of Playwright's download.
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: [
    { name: 'site', testIgnore: '**/test-tools.spec.ts', use: devices['Desktop Chrome'] },
    {
      // These tests use up quotas and stop emails, so they run one by one, after the others.
      name: 'test-tools',
      testMatch: '**/test-tools.spec.ts',
      dependencies: ['site'],
      workers: 1,
      use: devices['Desktop Chrome'],
    },
  ],
  webServer: deployedUrl
    ? undefined
    : { command: 'npm run start', url: localUrl, reuseExistingServer: !process.env.CI },
});
