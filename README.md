# Prowider

A small lead generation and distribution system. Customers submit enquiries, and each enquiry is
delivered automatically to exactly three service providers.

Built with Next.js, TypeScript, PostgreSQL and Prisma.

**Live site:** https://prowider-lead-distribution-tau.vercel.app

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

`GET /api/health` reports whether the application can read its database.

## Test it

| Command                    | What it checks                                           |
| -------------------------- | -------------------------------------------------------- |
| `npm run test:unit`        | Rules and helpers, without a database                    |
| `npm run test:integration` | Migrations, constraints and queries on a real PostgreSQL |
| `npm run test:e2e`         | The built application in a browser (run `build` first)   |

The integration tests delete data, so they only ever use `TEST_DATABASE_URL`.

## Hosting

The live database is PostgreSQL 18 on [Neon](https://neon.com), described in `neon.ts`. The Neon
command line tool applies those settings and fetches the connection strings:

```bash
npx neon@latest link                       # choose the project and branch
npx neon@latest deploy --no-env-pull       # apply neon.ts
npx neon@latest env pull --file .env.neon  # save the connection strings, never committed
```

Pulling into `.env.local` would point local development at the live database, so use another file.

| Variable                | Neon connection | Used by                  |
| ----------------------- | --------------- | ------------------------ |
| `DATABASE_URL`          | Pooled          | The application          |
| `DATABASE_URL_UNPOOLED` | Direct          | Migrations (`db:deploy`) |

## Delivery pipeline

1. Every pull request runs formatting, lint, type, unit, integration and browser checks, a
   production build, a dependency audit and a secret scan.
2. Merging to `main` makes Vercel apply the migrations, seed missing rows, build and deploy.
3. A smoke test waits until the live site runs the new commit, then checks its pages and database.

Only production is deployed, because previews would otherwise migrate the production database.
