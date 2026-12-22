# Prowider

A small lead generation and distribution system. Customers submit enquiries, and each enquiry is
delivered automatically to exactly three service providers.

Built with Next.js, TypeScript, PostgreSQL and Prisma.

**Live site:** https://prowider-lead-distribution-tau.vercel.app

| Page               | What it does                                                               |
| ------------------ | -------------------------------------------------------------------------- |
| `/request-service` | The customer enquiry form                                                  |
| `/dashboard`       | All eight providers with their quotas and leads, updated automatically     |
| `/test-tools`      | Generates leads, simulates payments and retries failures. Needs a password |

More detail:

- [Design](docs/design.md): database, lead distribution, concurrency, webhook security and recovery
- [API](docs/api.md): every endpoint, with its answers

## Run it locally

You need Node.js 22.12 or later and Docker.

```bash
docker compose up -d --wait   # PostgreSQL on port 5432
cp .env.example .env
npm install
npm run db:deploy             # apply the migrations
npm run db:seed               # create 3 services, 8 providers and their rules
npm run dev                   # http://localhost:3000
```

Open `/test-tools` with the password from your `.env` file, which is `local-password` in the example.

| Variable                 | Needed for                                       |
| ------------------------ | ------------------------------------------------ |
| `DATABASE_URL`           | Everything                                       |
| `DATABASE_URL_UNPOOLED`  | Migrations on Neon. Optional elsewhere           |
| `TEST_DATABASE_URL`      | Integration tests                                |
| `PAYMENT_WEBHOOK_SECRET` | Signing payment webhooks. At least 32 characters |
| `TEST_TOOLS_PASSWORD`    | Opening `/test-tools`. At least 8 characters     |

To make a provider inactive, run
`UPDATE providers SET is_active = false WHERE id = 2;` in the database.

## Test it

| Command                    | What it checks                                                       |
| -------------------------- | -------------------------------------------------------------------- |
| `npm run test:unit`        | Rules and helpers, without a database                                |
| `npm run test:integration` | Constraints, distribution, webhooks and retries on a real PostgreSQL |
| `npm run test:e2e`         | The built application in a browser. Run `npm run build` first        |

The integration tests delete data, so they only ever use `TEST_DATABASE_URL`. The browser tests need
free quotas. After several runs, empty the local database with `npx prisma migrate reset` and
`npm run db:seed`. Install their browser once with `npx playwright install chromium`.

## Deploy it

1. **Database.** Create a project on [Neon](https://neon.com), or use any PostgreSQL 16 or later. Neon
   gives a pooled and a direct connection string.
2. **Application.** Import this repository into [Vercel](https://vercel.com) and set the variables
   from the table above, except `TEST_DATABASE_URL`. `DATABASE_URL` is the pooled connection and
   `DATABASE_URL_UNPOOLED` the direct one.
3. **Deploy.** Every deployment applies the migrations and creates missing services, providers and
   rules before it builds (see `vercel.json`).

`neon.ts` describes the live database settings for Neon's command line tool. When you save Neon's
connection strings to a file, use `.env.neon` and not `.env.local`, which would point local
development at the live database.

## Delivery pipeline

1. Every pull request runs formatting, lint, type, unit, integration and browser checks, a
   production build, a dependency audit and a secret scan.
2. Merging to `main` makes Vercel apply the migrations, seed missing rows, build and deploy.
3. A smoke test waits until the live site runs the new commit, then checks its pages and database.

Only production is deployed, because previews would otherwise migrate the production database.

## Use of AI

This project was built with Claude Opus 5.6 by Anthropic, used through Claude Code.

- **Claude** planned the work, wrote the code, tests, pipeline and documentation, and opened and
  merged the pull requests once every check had passed. Separate Claude agents reviewed the lead
  distribution, payments and recovery against the assignment.
- **The author** set the requirements and priorities, decided how to read unclear requirements,
  approved the plan, created and configured the GitHub, Neon and Vercel accounts, and approves the
  submission.
