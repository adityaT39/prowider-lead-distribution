import { defineConfig } from '@neon/config/v1';

/** Neon settings for this project, applied with `neon deploy`. Every branch includes PostgreSQL. */
export default defineConfig({
  auth: false,
  branch: (branch) => {
    // Branches made for testing delete themselves; production keeps the project defaults.
    if (!branch.isDefault && !branch.exists) return { ttl: '7d' };
    return {};
  },
});
