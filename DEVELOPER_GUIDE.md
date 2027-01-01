# Developer guide: where to find what

A map of the OfficeView codebase. Start here when you need to find a URL, a log, a file or a command.

---

Making it faster or bigger: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## 1. Running locally (no Docker)

| What                     | Command (from the repo root)                                                     | Notes                                              |
| ------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------- |
| Node version             | `nvm use` (reads `.nvmrc` → 24.22.3)                                             | Node 24 is required. See DECISIONS #1              |
| Install                  | `pnpm install`                                                                   | pnpm via `corepack enable`                         |
| Config                   | `cp .env.example .env`                                                           | Root `.env` is read by the API and the CLI scripts |
| Database schema          | `pnpm db:migrate`                                                                | Uses your local Postgres from `DATABASE_URL`       |
| Demo data                | `pnpm db:seed`                                                                   | **Wipes all tables** and reseeds                   |
| Run everything           | `pnpm dev`                                                                       | API with watch on :3000, Vite on :5173             |
| Regenerate the 3D models | `pnpm --filter @officeview/web models` and `pnpm --filter @officeview/web robot` | The robot script downloads from GitHub             |

### How `pnpm dev` starts both

`npm run dev` and `pnpm dev` run the same `dev` script from the root `package.json` (pnpm must be installed either way):

```bash
pnpm --filter @officeview/shared build && pnpm --parallel --filter @officeview/api --filter @officeview/web dev
```

1. Builds `packages/shared` once. The API imports its compiled `dist/`.
2. `--parallel` then runs the `dev` script of both apps at the same time, in one terminal, with each line prefixed by the app it came from. `Ctrl+C` stops both.

| App | Its `dev` script     | Port | Reloads on change                        |
| --- | -------------------- | ---- | ---------------------------------------- |
| API | `nest start --watch` | 3000 | Recompiles and restarts                  |
| Web | `vite`               | 5173 | Updates in the browser without a restart |

They are two separate processes. The browser calls the API at `VITE_API_URL`, and the API allows that origin through `CORS_ORIGIN`.

### Running them separately

Use two terminals, both at the repo root:

```bash
# once, and again after any change in packages/shared
pnpm --filter @officeview/shared build

# terminal 1: backend
pnpm --filter @officeview/api dev

# terminal 2: frontend
pnpm --filter @officeview/web dev
```

The API needs Postgres running. The web app starts without the API, but you cannot sign in.

The API does not pick up edits in `packages/shared` until you rebuild it. The web app reads the shared source directly, so it does.

Demo logins (password `password123`, all `@officeview.dev`):

| Login    | Role                         | Sees              | Notes                                                                |
| -------- | ---------------------------- | ----------------- | -------------------------------------------------------------------- |
| `ceo@`   | CEO                          | all 3 departments | standards, audit, AI analysis                                        |
| `ravi@`  | ADMIN (IT head)              | everything        | **Settings → Access**: users, roles, views, permissions, departments |
| `maya@`  | MANAGER (Head of Sales East) | her team          | limited: office + analysis only                                      |
| `elena@` | MANAGER (Head of Marketing)  | her department    | scope overridden to DEPARTMENT                                       |
| `sam@`   | EMPLOYEE                     | only himself      | lands on `/me`, no office                                            |

## 2. URLs while running

| URL                                  | What you see                                                     |
| ------------------------------------ | ---------------------------------------------------------------- |
| http://localhost:5173                | The web app                                                      |
| http://localhost:5173/office?perf=50 | 3D office with 50 synthetic employees + live fps / draw-call HUD |
| http://localhost:3000/docs           | **Swagger UI**: every endpoint, try them with a Bearer token     |
| http://localhost:3000/docs-json      | Raw OpenAPI JSON (also committed at `apps/api/openapi.json`)     |
| http://localhost:3000/health         | API + database health                                            |
| `ws://localhost:3000` (socket.io)    | Live events `employee:status` and `standards:updated`            |

## 3. Repository map

```
officeview/
├── apps/
│   ├── api/                         NestJS 12 API
│   │   ├── src/
│   │   │   ├── main.ts              bootstrap (Helmet, CORS, ValidationPipe, Swagger at /docs)
│   │   │   ├── setup.ts             shared app config, also used by e2e tests
│   │   │   ├── app.module.ts        all modules + global guards (Throttler → JWT → Permissions) + error filter
│   │   │   ├── openapi.ts           writes openapi.json without a DB (pnpm openapi)
│   │   │   ├── config/env.ts        env validation (zod): what the API needs to boot
│   │   │   ├── common/              error filter, decorators (@Public, @RequirePermission, @CurrentUser), range DTO
│   │   │   ├── database/
│   │   │   │   ├── entities.ts      ALL TypeORM entities + enums, in one file
│   │   │   │   ├── migrations/      generated + reviewed migrations (synchronize is always false)
│   │   │   │   ├── data-source.ts   standalone DataSource for the TypeORM CLI
│   │   │   │   └── seed.ts          demo data generator
│   │   │   ├── auth/                login / refresh / me, JWT strategy, JwtAuthGuard, PermissionsGuard
│   │   │   ├── access/              WHO CAN SEE WHOM (AccessService) + EmployeeAccessGuard (403s)
│   │   │   ├── metrics/             score.ts (pure scoring), MetricsService (all reporting SQL)
│   │   │   ├── standards/           GET/PUT /standards (CEO only to write), cached per org
│   │   │   ├── office/              GET /office: desks, live status, scores, trends, KPIs
│   │   │   ├── employees/           GET /employees, GET /employees/:id/metrics
│   │   │   ├── analysis/            POST /employees/:id/analysis: Anthropic call, Zod schema, offline analyst
│   │   │   ├── crm/                 companies / contacts / deals / activities / tasks CRUD (one service)
│   │   │   ├── live/                socket.io gateway (JWT, org rooms) + demo status simulator
│   │   │   ├── audit/               audit log writes + GET /audit-logs (CEO)
│   │   │   ├── users/               GET /users (CEO)
│   │   │   └── health/              GET /health
│   │   └── test/                    API e2e against real Postgres (Testcontainers or TEST_DATABASE_URL)
│   │
│   └── web/                         Vue 3 + Vite app
│       ├── src/
│       │   ├── api/
│       │   │   ├── schema.d.ts      GENERATED from Swagger. Never edit by hand (pnpm api:client)
│       │   │   ├── types.ts         aliases into the generated schema
│       │   │   └── client.ts        typed openapi-fetch client, token refresh on 401
│       │   ├── composables/
│       │   │   ├── queries.ts       ALL Vue Query hooks (useOffice, useEmployeeMetrics, useStandards, useAnalysis, CRM)
│       │   │   ├── useLive.ts       socket.io connection, live statuses, notifications
│       │   │   ├── useOfficeLayout.ts   desk/room/plant layout derived from /office data
│       │   │   ├── useCameraFly.ts      isometric camera: pan, zoom, 90° rotate, fly-to, reset
│       │   │   ├── useSelection.ts      selection + keyboard navigation
│       │   │   ├── useCharacterAnimation.ts  AnimationMixer, status → clip, 0.3 s crossfades
│       │   │   ├── useRobotModel.ts     bakes the robot model into one skinned mesh (1 draw call)
│       │   │   └── useCountUp.ts        animated KPI counters
│       │   ├── stores/              Pinia: auth, range (from/to/preset), selection
│       │   ├── router.ts            routes + role guards
│       │   ├── lib/format.ts        money/date formatting, score bands, status + stage colours
│       │   ├── lib/nav.ts           navigation items (shared by header, mobile bar, ⌘K)
│       │   ├── style.css            DESIGN TOKENS (colours, radii, shadows, motion) + glass/surface/lift utilities
│       │   ├── components/
│       │   │   ├── ui/              shadcn-vue components (generated by its CLI; restyle via tokens)
│       │   │   ├── app/             design-system building blocks: PageHeader, StatCard, EmptyState,
│       │   │   │                    SearchInput, SectionCard, ScoreRing, StatusDot, PersonAvatar
│       │   │   ├── AppLayout.vue    shell: floating header, page transitions, mobile tab bar
│       │   │   ├── TopBar.vue       logo, pill nav, ⌘K, live clock, notifications, user menu
│       │   │   ├── GlobalSearch.vue command palette (actions, pages, people, deals, contacts)
│       │   │   ├── office/          everything on /office
│       │   │   │   ├── OfficeScene.vue      TresCanvas, environment, floating labels, keyboard
│       │   │   │   ├── OfficeContents.vue   THE 3D SCENE: instancing, robots, rings, beacons, picking, perf stats
│       │   │   │   ├── KpiStrip / TeamPanel / ActivitySummary / DealTimeline / SceneControls / RangeFilter
│       │   │   │   ├── EmployeePanel.vue    right drawer (Overview / Activity / Deals / AI tabs)
│       │   │   │   └── StandardsSheet.vue   CEO standards editor
│       │   │   └── deals/           DealCard, DealDialog (quick add), DealSheet (details)
│       │   └── views/               one file per route (Office, Deals, Contacts, Companies, Company, Activities, Tasks, Me, Audit, Login)
│       ├── public/models/           GLB models + LICENSES.md;  public/draco/ = local Draco decoder
│       ├── models-src/              source models you download (git-ignored); see models-src/README.md
│       ├── scripts/                 build-models.mjs (props), fetch-robot.mjs (robot), optimize-office.mjs (office environment)
│       └── e2e/                     Playwright specs (+ global-setup.ts logs in once per role)
│
├── packages/shared/                 constants shared by API and web (score bands, presets, socket events)
├── docs/DECISIONS.md                every non-obvious decision and why
├── docker-compose.yml / .prod.yml   containers (optional; local dev does not need Docker)
└── .github/workflows/ci.yml         lint → build → unit → API e2e → Playwright
```

## 4. "I want to change …" → where to go

| Task                                           | File(s)                                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| The scoring formula                            | `apps/api/src/metrics/score.ts` (+ `score.spec.ts`)                                                             |
| What a metric means (follow-up rate, etc.)     | SQL in `apps/api/src/metrics/metrics.service.ts`                                                                |
| Who can see whose data                         | `apps/api/src/access/access.service.ts` (one place; guards and CRM queries use it)                              |
| Add an API endpoint                            | module/controller/service/DTO under `apps/api/src/<module>/`, then `pnpm api:client`                            |
| Add a DB column / table                        | `entities.ts` → `pnpm --filter @officeview/api db:migration:generate --name=Thing` → review → `pnpm db:migrate` |
| AI prompt / output schema                      | `apps/api/src/analysis/analysis.schema.ts`                                                                      |
| AI model                                       | `ANTHROPIC_MODEL` in `.env` (default `claude-opus-5-5`)                                                         |
| Colours, radii, shadows, fonts                 | `apps/web/src/style.css` (tokens at the top)                                                                    |
| Score colours / status colours / stage colours | `apps/web/src/lib/format.ts` (`BAND_HEX`, `STATUS_META`, `STAGE_META`)                                          |
| Navigation items                               | `apps/web/src/lib/nav.ts`                                                                                       |
| 3D lighting, floor, walls, rings, beacons      | `apps/web/src/components/office/OfficeContents.vue` (`buildStatic`, top of file)                                |
| Status → robot animation                       | `ROBOT_CLIPS` / `STATUS_CLIP` in `apps/web/src/composables/useCharacterAnimation.ts`                            |
| Camera behaviour                               | `apps/web/src/composables/useCameraFly.ts`                                                                      |
| Desk positions                                 | They come from the `desks` table (seed: `apps/api/src/database/seed.ts`), never hardcoded                       |
| Demo data shape (who improves/declines)        | `PEOPLE` array in `apps/api/src/database/seed.ts`                                                               |
| Live simulator speed                           | `tick()` interval in `apps/api/src/live/live.gateway.ts`; disable with `LIVE_SIMULATOR=false`                   |

## 5. Where to look when something breaks

| Symptom                          | Look here                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| API won't start                  | Terminal output: env validation prints each bad variable (`config/env.ts`)                           |
| 401 everywhere                   | Tokens in browser `localStorage["officeview.tokens"]`; `JWT_*_SECRET` changed? Sign in again         |
| 403 on a person                  | Expected for EMPLOYEE/MANAGER outside their scope; rules in `access.service.ts`                      |
| 429 on login                     | Rate limit (10/min on `/auth/login`, 5/min on analysis). Wait a minute                               |
| Error shape                      | Every error is `{ statusCode, error, message, path, timestamp }` (`common/http-exception.filter.ts`) |
| Office empty / blank             | Browser console; `GET /office` in Network tab; WebGL off or small screen shows the 2D list instead   |
| Robots are capsules              | `robot.glb` failed to load: check `public/models/robot.glb` and `public/draco/`                      |
| Low fps                          | Open `/office?perf=50`; HUD shows fps, frame ms, draw calls (budget < 150)                           |
| Types out of date in the web app | `pnpm api:client` regenerates `openapi.json` + `schema.d.ts` (CI fails if they drift)                |
| DB state                         | `psql "$DATABASE_URL"`; tables are snake_case plurals, columns camelCase (quote them)                |
| Who viewed an analysis           | `/audit` page (CEO) or `SELECT * FROM audit_logs ORDER BY "createdAt" DESC`                          |

## 6. Roles, views and permissions

- Defaults per role and the permission list: `packages/shared/src/index.ts` (`ROLE_DEFAULTS`, `PERMISSIONS`).
- Per-user overrides: `users.scope` / `users.permissions` (null = role default), edited on **Settings → Access** (`apps/web/src/views/AccessView.vue`, API `apps/api/src/users/`).
- Who sees whose data: `apps/api/src/access/access.service.ts` (scope). Which endpoints need which permission: `@RequirePermission` on controllers.
- The JWT strategy (`apps/api/src/auth/jwt.strategy.ts`) re-reads access on every request, so changes apply immediately.
- Departments: `apps/api/src/departments/`; each one gets its own office in the 3D campus (`OfficeContents.vue → buildCampus`).
- Theme: `apps/web/src/composables/useTheme.ts`; tokens for both themes at the top of `apps/web/src/style.css` (`:root` and `.dark`, incl. `--glass-*` and `--scene-bg`).

### Tasks: maker-checker

- Columns on `tasks`: `employeeId` (assignee), `createdById` (maker), `checkerId` (checker, optional), `doneAt`, `verifiedAt`, `verifiedById`.
- Flow: assignee completes → _Awaiting check_ → checker approves (`POST /tasks/:id/review {approve: true}`) or sends it back (`false` → reopened). Logic in `apps/api/src/crm/crm.service.ts` (`reviewTask`).
- Who can be assigned: only people in your view (API `resolveOwner`; UI `components/tasks/TaskDialog.vue`, used by the Tasks page and the office profile drawer).

## 6b. Office keyboard shortcuts

`←/→` move between people · `Esc` clear selection / leave zen · `+`/`−` zoom · `[`/`]` rotate · `0` reset · `F` focus whole office · `Z` zen mode · `⌘K` command palette.

## 7. Tests

| Suite              | Command                                                   | Where                                                    |
| ------------------ | --------------------------------------------------------- | -------------------------------------------------------- |
| All unit tests     | `pnpm test`                                               | shared (node:test), API (Jest), web (Vitest)             |
| API unit           | `pnpm --filter @officeview/api test`                      | `apps/api/src/**/*.spec.ts`                              |
| API e2e (real PG)  | `pnpm --filter @officeview/api test:e2e`                  | `apps/api/test/` (uses DB `officeview_test` locally)     |
| Web unit           | `pnpm --filter @officeview/web test`                      | `apps/web/src/**/*.spec.ts`                              |
| Browser e2e + perf | `pnpm e2e` (API + web must be running or will be started) | `apps/web/e2e/`; report in `apps/web/playwright-report/` |
| Lint + format      | `pnpm lint` / `pnpm format`                               | `eslint.config.mjs`, `.prettierrc`                       |

## 8. Data flow in one paragraph

The web app asks `GET /office?from&to` for the selected range. The API's `OfficeService` checks visibility (`AccessService`), aggregates every visible employee in one SQL query per period (`MetricsService.aggregate`), scores them with `score.ts` against the cached standards, and returns desks, scores, trends and KPIs. `OfficeContents.vue` turns desks into instanced props, coloured rings and one robot per employee. Live status arrives over socket.io (`useLive.ts`), which switches robot animations and beacons. Clicking a robot or a team row sets the selection store. The camera flies there, and the drawer loads `GET /employees/:id/metrics`. "Analyse with AI" posts to `/employees/:id/analysis`, which is cached per employee, period and standards hash, and audit-logged.

## Known limitations

- **Frame rate:** on a real GPU (Apple, ego-browser) the office with 10 robots runs at 60 fps / 80 draw calls. The 50-robot benchmark (`?perf=50`, generated layout) first measured 9 fps; after the fill-rate fixes (pixel-ratio cap, PCF shadows, quality tiers) it has **not been re-measured**. Phones get the "low" tier automatically, and an adaptive guard drops to "low" if fps stays under 40.
- **Office life is visual only**: no CRM tasks are created when a lead "assigns a task" in 3D. Inside the open-plan area robots walk in straight lines (no navmesh), so they can clip through desks; walled rooms are entered through their doors.
- Robot "typing" and "phone call" use the closest clips the robot model has (`Idle`, `Yes`); idle people sit on the floor (`Sitting`), robots stand in front of the office chairs.
- Docker images and both Compose files are written but **untested here** (no Docker on the dev machine).
- Live status is held in API memory; more than one API instance needs a socket.io Redis adapter.
- Refresh tokens are stateless JWTs (no revocation list).
- No `ANTHROPIC_API_KEY` was available, so analysis ran on the built-in offline analyst; the Anthropic path is implemented but not exercised.
- Playwright: the office suites were updated for the redesign (`?env=0&quality=low`, new environment / mobile / profile-action tests) but **were not re-run after the last changes** (the run was stopped). Run `pnpm e2e`.
- The deals board loads up to 500 deals and filters on the client.
