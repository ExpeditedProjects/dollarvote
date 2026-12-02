<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Deploys

- Production is the Vercel project `dollarvote` (team `expeditedprojects`, root directory `web/`), serving dollarvote.us. The database is Neon Postgres (`dollarvote-db`, a Vercel Marketplace resource); the integration sets `DATABASE_URL` and the `POSTGRES_*`/`PG*` vars. Env vars are Production-only.
- A merge to `main` deploys: Vercel builds it (only `main` builds, per `vercel.json`), its `vercel.deployment.ready` dispatch runs `ci.yml`'s `test` on that SHA, and the Vercel Deployment Check `deploy-gate` keeps the production alias on the previous build until it passes. Don't `vercel deploy --prod` by hand.
- Data-loading scripts write to whatever `DATABASE_URL` they're given. To load production, use Neon's unpooled URL (`DATABASE_URL_UNPOOLED` from `vercel env pull --environment production`).
- The Heroku app `dollarvote` (and its Heroku Postgres) is retired as of 2026-12-01 but kept for rollback. Don't deploy to it or load data into it.

- Tests: `npm test` runs `node --test` over `web/tests/*.test.mjs` (pure `src/lib` helpers; Node 24 strips the TS types, so tests import `.ts` files directly). It runs in the required `test` job, which the Dependabot fixer needs before it will auto-merge.
