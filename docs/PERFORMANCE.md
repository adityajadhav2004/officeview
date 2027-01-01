# Performance and scaling

How to keep OfficeView fast, and what to change as it grows. Work from top to bottom: each step is cheaper than the one after it.

## The rule

Measure, change one thing, measure again. If a change does not move a number, undo it.

## Where things stand (1 January 2027)

| What                       | Number                  |
| -------------------------- | ----------------------- |
| First-load JavaScript      | 83 kB gzipped (was 380) |
| 3D office, 5 people, lite  | 60 fps, 65 draw calls   |
| API response times         | Not measured yet        |
| Database with large volume | Not tested yet          |

## NestJS: making it fast

**Stay on Node and NestJS.** Most request time is spent waiting for Postgres, and a faster runtime does not shorten that wait. In a test on one Windows PC (24 December 2026, a small JSON list, no database), NestJS 12 served 11,000 requests/s on Node with Express, 17,000 on Node with `NodeAdapter`, and 17,400 on Bun. Those numbers compare setups; they do not predict this app.

### 1. Measure

Build first. `pnpm dev` runs in watch mode and gives misleading numbers.

```bash
pnpm build
pnpm --filter @officeview/api start
npx autocannon -c 20 -d 20 -H "Authorization=Bearer <token>" http://localhost:3000/office
```

The API allows 300 requests a minute per address, so raise the limit in `app.module.ts` for the test, or you will measure `429` responses.

To find slow queries, set `log_min_duration_statement = 100` in Postgres, then run `EXPLAIN ANALYZE` on what it logs.

### 2. Do these first

| Change                                                                                       | Why                                                             | Where                                     |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------- |
| Compress responses (`compression` package), unless a proxy in front already does             | Lists and `/office` are repetitive JSON and shrink a lot        | `apps/api/src/setup.ts`                   |
| Count only open tasks: move `t."doneAt" IS NULL` into the join, add a partial index          | The workload query reads every task ever created                | `metrics/metrics.service.ts` (`workload`) |
| Check indexes for `("organizationId", "closedAt")` on deals and `"occurredAt"` on activities | The office query filters on these; confirm with `EXPLAIN` first | `database/entities.ts`, then a migration  |

A partial index covers only the rows a query needs:

```sql
CREATE INDEX tasks_open ON tasks ("employeeId", "dueAt") WHERE "doneAt" IS NULL;
```

### 3. Habits that keep it fast

- Filter, count and sum in SQL, not in JavaScript.
- Never query inside a loop. Use a join or `= ANY($1)`.
- Give every list a maximum size.
- Run independent queries together with `Promise.all`.
- Keep providers singleton. A request-scoped provider is rebuilt on every request.
- Put a timeout on every outgoing call. The AI analysis call is the slow one here.

### 4. Only if measurements still show the framework

Both change how the app runs, so try one at a time and run the end-to-end tests after each.

**`NodeAdapter` instead of Express** (`@nestjs/platform-node`). In the test above it served 17,000 requests/s against Express's 11,000, close to Bun's 17,400. Your own requests wait on Postgres, so expect much less. It is not a one-line swap:

- `common/http-exception.filter.ts` uses Express's `res.status().json()` and must change.
- Check that `helmet`, CORS and Swagger still work.

**Serve Swagger (`/docs`) only outside production.** It saves memory and startup time, not request time.

Not worth it here: rewriting in Rust (a new codebase that still waits for Postgres), or moving to Bun (faster startup, but more private memory in the same test).

## NestJS: reloading faster in development

Measured on the development PC (1 January 2027, three runs):

| Step                      | Time         |
| ------------------------- | ------------ |
| Full build (`nest build`) | 6.7 to 9.6 s |
| Start to first response   | 2.4 to 3.0 s |

Watch mode recompiles only what changed, so a normal reload should be quicker than a full build. It has not been timed.

### SWC (applied 1 January 2027)

The API now compiles with SWC, a compiler written in Rust. The type check still runs, beside it.

Timed with `nest start --watch`, from saving a file to "Nest application successfully started", on a copy of the source:

| Compiler   | First start | Reload, median of 5 | Reload, range |
| ---------- | ----------- | ------------------- | ------------- |
| TypeScript | 20.2 s      | 3.9 s               | 3.3 to 5.4 s  |
| SWC        | 6.4 s       | 3.6 s               | 3.1 to 4.4 s  |

The first start is much quicker (one run each). Reloads are about the same: most of that time is likely the app starting up, which a compiler does not change.

Rules that come with SWC:

- Put response and request classes in `*.dto.ts` or `entities.ts`, and export them, base classes included. Otherwise their fields disappear from the API docs.
- `apps/api/src/metadata.ts` is generated by the build. Commit it, do not edit it.

To go back: set `"builder": "tsc"` in `nest-cli.json`, remove `typeCheck`, remove `@swc/cli` and `@swc/core`, delete `metadata.ts` and its two `loadPluginMetadata` calls.

## Web: making it fast

Already in place: every page loads on demand, data is cached with Vue Query, nginx compresses files and caches them for a year, and phones get a lighter 3D scene.

| Change                                                          | When it is worth it                      | Where                                                     |
| --------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------- |
| Show 50 cards per deal column, with "Show more"                 | Now: the Won column already renders 236  | `views/DealsView.vue`                                     |
| Load the search palette's deals only when it opens              | Now: it fetches every deal on every page | `components/GlobalSearch.vue`                             |
| Page and search lists on the server                             | A list passes a few thousand rows        | `api/client.ts` (`fetchAll`)                              |
| Keep the FPS meter out of production builds                     | Now                                      | `views/OfficeView.vue`                                    |
| Measure on a real phone with Lighthouse, on `pnpm build` output | Before launch                            | Targets: LCP under 2.5 s, INP under 200 ms, CLS under 0.1 |

Do not move to Next.js or Nuxt for speed. Server rendering helps public pages and search engines; this app is behind a login.

## Scaling

One API server and one Postgres is the right setup until measurements say otherwise. It is simple, and it handles far more than a single company.

| Sign                                    | Do this                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------- |
| Requests wait for a database connection | Raise the pool size (default 10) in `database/typeorm-options.ts` (`extra.max`) |
| API CPU stays high                      | Run a second API instance behind a load balancer, after the three changes below |
| Reports slow down other requests        | Precompute monthly totals into a summary table                                  |
| Database CPU stays high after indexing  | Give the database a bigger machine before considering read replicas             |

### Before running two API instances

These live in one process's memory today, so two instances would disagree:

1. **Live status and socket rooms:** add the socket.io Redis adapter and keep statuses in Redis.
2. **Rate limits:** give the throttler shared storage, or each instance allows the full limit.
3. **Standards cache:** share it in Redis. Otherwise one instance can show old standards for up to 60 seconds.

Behind a load balancer, also tell Express to trust the proxy (`trust proxy`), or every user shares one rate limit.

## Note: why the first load got lighter (1 January 2027)

**Cause.** `vite.config.ts` had a `manualChunks` rule that sorted the 3D and chart libraries into their own files. Code needed at startup ended up in those files too, so every page, including login, had to download all of them first.

**Fix.** The rule was deleted. Vite now splits the code itself, and the 3D and chart libraries download only when a page uses them.

| First-load JavaScript, gzipped | Size   |
| ------------------------------ | ------ |
| Before                         | 380 kB |
| After                          | 83 kB  |

**What it affects.** Only the built app (`pnpm build`). `pnpm dev` does not use this rule. Opening the office still downloads the 3D libraries, just later.

**Backend.** The changes made the same day were security and bug fixes, not speed work. API response times have not been measured.

**To keep it this way.** After changing `vite.config.ts` or adding a large library, build and check which files `apps/web/dist/index.html` lists. The 3D and chart libraries should not be there.
