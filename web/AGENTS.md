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

- Tests: `npm test` runs `node --test` over `web/tests/*.test.mjs` (pure `src/lib` helpers, plus `data.test.mjs` against a seeded Postgres; Node 24 strips the TS types, so tests import `.ts` files directly). It runs in the required `test` job, which the Dependabot fixer needs before it will auto-merge.
- `db/schema.sql` is the site's schema as production has it (checked against `pg_dump --schema-only -n public` of production Neon, Postgres 18, on 2026-12-02). Production was built by `scripts/load_congress.py` plus the scoring scripts, not from this file: when they change the schema, change `db/schema.sql` to match. `db/seed.sql` is a small made-up Congress; the expected values in `tests/data.test.mjs` and `smoke/` are worked out from it by hand, so changing a row means rechecking them.
- DB tests and the smoke suite need `TEST_DATABASE_URL` (a local Postgres, e.g. `postgres://postgres:postgres@localhost:5432/dollarvote_test`; CI runs a Postgres 18 service). `tests/db-setup.mjs` drops and rebuilds it, so it refuses any non-local host. Without it the DB tests skip locally and fail in CI. `npm run smoke` (Playwright) needs `npm run build` first.
- Tests import `src/lib/*.ts` through `tests/ts-resolve.mjs`, which retries an extensionless relative import (`./db`) with `.ts`.

## Critical flows

Each flow runs through the real `pg` driver or the real built app in CI's required `test` job. A framework, runtime or driver major may auto-merge only when these pass.

| Flow | Covered by |
| --- | --- |
| `pg` type parsers: DATE stays `YYYY-MM-DD`, INT8 and NUMERIC are numbers | `tests/data.test.mjs` |
| Board alignment per pick and overall, from each member's last support vote (axis picks flip direction) | `tests/data.test.mjs` `getBoard`; `smoke/pages.spec.ts` `/api/board` |
| Bill page data: averaged scores, written reason over TypeSafe shorthand, roll calls, last support call per chamber | `tests/data.test.mjs` `getBill`; `smoke/pages.spec.ts` `/bill/HR100` |
| `/` lists members, and picking an issue re-ranks the board (hydration + `/api/board`) | `smoke/pages.spec.ts` |
| `/bills` lists scored bills first and leaves out excluded ones | `tests/data.test.mjs` `getBills`; `smoke/pages.spec.ts` |
| `/legislator/<id>` shows the member's tally and scored votes | `tests/data.test.mjs` `getLegislator`; `smoke/pages.spec.ts` |
| `/method` renders; unknown bills and members render not-found with `noindex` | `smoke/pages.spec.ts` (a `fixme` tracks that they answer 200, not 404) |
