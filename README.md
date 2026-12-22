# Prowider

A small lead generation and distribution system. Customers submit enquiries, and each enquiry is
delivered automatically to exactly three service providers.

Built with Next.js, TypeScript, PostgreSQL and Prisma.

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

## Delivery pipeline

1. Every pull request runs formatting, lint, type, unit, integration and browser checks, a
   production build, a dependency audit and a secret scan.
2. Merging to `main` makes Vercel apply the migrations, seed missing rows, build and deploy.
3. When the deployment finishes, a smoke test runs against the live site.

Only production is deployed, because previews would otherwise migrate the production database.
