# OfficeView

A CRM for CEOs with a live 3D isometric office on top. Every employee is a character at a desk, ringed by their score against the CEO's standards. Click someone to see their revenue, deals, activity and an AI performance analysis.

- **CRM:** companies, contacts, deals (kanban), activities and tasks.
- **3D office:** filter by date range (3M / 6M / 1Y / custom), click a person to drill down, set standards and re-score everyone.
- **AI analysis:** judges an employee against the CEO's standards, the previous period and the team average, citing numbers.
- **Privacy:** scores come from CRM outcomes and activity only. Employees see their own dashboard and the standards. Every view of someone else's analysis is audit-logged.

> New to the code? Read **[DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md)**. It maps where everything lives.

## Run it locally (no Docker), 5 commands

Needs Node 24 (`nvm use`), pnpm (`corepack enable`) and a local PostgreSQL 16+.

```bash
pnpm install
cp .env.example .env              # then set JWT secrets (32+ chars) and DATABASE_URL
createuser -s officeview; psql -c "ALTER USER officeview PASSWORD 'officeview'" postgres; createdb -O officeview officeview
pnpm db:migrate && pnpm db:seed
pnpm dev                          # API on :3000, web on :5173
```

Open http://localhost:5173 and sign in. The password for every demo account is `password123`:

| Login                  | Role                 | Sees                                                                        |
| ---------------------- | -------------------- | --------------------------------------------------------------------------- |
| `ceo@officeview.dev`   | CEO                  | every department, standards, audit log                                      |
| `ravi@officeview.dev`  | Admin (IT head)      | everything + **Settings → Access** (users, views, permissions, departments) |
| `maya@officeview.dev`  | Manager (sales head) | her team only                                                               |
| `elena@officeview.dev` | Manager (marketing)  | the Marketing department                                                    |
| `sam@officeview.dev`   | Employee             | only his own dashboard (`/me`)                                              |

API docs (Swagger): http://localhost:3000/docs. Health check: http://localhost:3000/health.

### With Docker instead

```bash
cp .env.example .env
docker compose up -d --build       # Postgres 16 + API + web
pnpm db:migrate && pnpm db:seed    # from the host, against the compose Postgres
```

Production: `docker compose -f docker-compose.prod.yml up -d --build`. A one-shot `migrate` service runs the migrations before the API starts.

## Scripts (repo root)

| Command                                  | What it does                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| `pnpm dev`                               | Builds `shared`, then runs the API (watch) and Vite together                          |
| `pnpm build`                             | Builds all three packages (web build includes `vue-tsc` type-check)                   |
| `pnpm test`                              | Unit tests: shared (node:test), API (Jest), web (Vitest)                              |
| `pnpm lint`                              | ESLint + Prettier check                                                               |
| `pnpm db:migrate`                        | Runs TypeORM migrations                                                               |
| `pnpm db:seed`                           | **Wipes** and reseeds demo data (1 org, 1 CEO, 10 employees, 80 companies, 12 months) |
| `pnpm api:client`                        | Regenerates `apps/api/openapi.json` and the typed web client from Swagger             |
| `pnpm e2e`                               | Playwright end-to-end tests (needs the API + web running, or starts them)             |
| `pnpm --filter @officeview/api test:e2e` | API e2e against real Postgres (Testcontainers, or `TEST_DATABASE_URL`)                |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["apps/web (Vue 3 + Vite)"]
    UI["shadcn-vue HUD<br/>KPIs · range · panel · standards"]
    Scene["TresJS / three.js scene<br/>InstancedMesh props · characters"]
    VQ["TanStack Vue Query<br/>typed openapi-fetch client"]
    Sock["socket.io-client"]
    UI --> VQ
    Scene --> VQ
  end
  subgraph API["apps/api (NestJS 12)"]
    REST["REST controllers<br/>JWT + PermissionsGuard + EmployeeAccessGuard"]
    Metrics["MetricsService<br/>raw SQL: FILTER, date_trunc, generate_series"]
    Score["score.ts (pure)"]
    AI["AnalysisService"]
    GW["LiveGateway<br/>org-scoped rooms"]
    REST --> Metrics --> Score
    REST --> AI --> Metrics
  end
  PG[("PostgreSQL 16<br/>TypeORM migrations")]
  Claude["Anthropic API<br/>(optional)"]
  Shared["packages/shared<br/>constants"]
  VQ -- "HTTPS /office, /employees/:id/metrics, CRUD" --> REST
  Sock <-- "employee:status, standards:updated" --> GW
  Metrics --> PG
  AI --> Claude
  Shared -.-> Browser
  Shared -.-> API
```

## Environment variables

All live in the root `.env` (see `.env.example`). Never commit `.env`.

| Variable             | Required | Default                 | Purpose                                                    |
| -------------------- | -------- | ----------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`       | yes      | —                       | Postgres connection string                                 |
| `JWT_ACCESS_SECRET`  | yes      | —                       | Access token secret (≥ 32 chars)                           |
| `JWT_REFRESH_SECRET` | yes      | —                       | Refresh token secret (≥ 32 chars)                          |
| `JWT_ACCESS_TTL`     | no       | `15m`                   | Access token lifetime                                      |
| `JWT_REFRESH_TTL`    | no       | `7d`                    | Refresh token lifetime                                     |
| `PORT`               | no       | `3000`                  | API port                                                   |
| `CORS_ORIGIN`        | no       | `http://localhost:5173` | Allowed web origin(s), comma-separated                     |
| `ANTHROPIC_API_KEY`  | no       | empty                   | Enables real AI analysis. Empty = built-in offline analyst |
| `ANTHROPIC_MODEL`    | no       | `claude-opus-5-5`       | Model used for analysis                                    |
| `LIVE_SIMULATOR`     | no       | `false`                 | Emits fake live status changes every 5 s (demo only)       |
| `VITE_API_URL`       | no       | `http://localhost:3000` | API URL baked into the web build                           |

The API validates its env on boot (`apps/api/src/config/env.ts`) and refuses to start with a clear message if anything is wrong.

## How scoring works

Implemented in `apps/api/src/metrics/score.ts`, a pure function with full unit tests in `score.spec.ts`.

```
score = round(100 × (w_rev·r_rev + w_fu·r_fu + w_rt·r_rt) / (w_rev + w_fu + w_rt))

r_rev = revenue_won_in_range / (revenue_target_per_month × months_in_range)
r_fu  = follow_up_rate / min_follow_up_rate          (no follow-ups due → 1)
r_rt  = max_response_hours / avg_response_hours       (avg ≤ max, or no responses → 1)
each ratio is capped to [0, 1]; default weights 0.50 / 0.25 / 0.25
```

- **Revenue:** sum of deals moved to `WON` with `closedAt` in the range.
- **Follow-up rate:** the % of tasks that were due in the range and completed on or before their due date.
- **Response time:** the average `responseTimeMinutes` of activities in the range.
- **Rings and badges:** green ≥ 85, amber 65–84, red < 65.
- **Trend:** compares against the previous period of the same length (▲ ≥ +3, ▼ ≤ −3).

The CEO changes targets in **Standards** (office page, top right). Saving re-scores everyone immediately and pushes a `standards:updated` socket event to every open client.

## How to add a new 3D model

1. **Get a CC0 model.** Kenney, Quaternius and Poly Pizza (check each model's licence) all work. Export or convert it to `.glb`.
2. **Make it instancing-friendly.** For a prop (anything repeated per desk), merge it into **one mesh with one material**: vertex colours or a single texture atlas. One mesh means one `InstancedMesh`, which means one draw call for all 50 desks.
3. **Compress it with Draco:**
   `npx @gltf-transform/cli draco in.glb apps/web/public/models/thing.glb`
4. **Add a licence row** to `apps/web/public/models/LICENSES.md` with the source URL, author and licence.
5. **Place it** in `apps/web/src/components/office/OfficeContents.vue`:
   - Load it with `useGLTF('/models/thing.glb', GLTF_OPTS)`.
   - Add one `instanced(firstMesh(gltf.state.value?.scene), count, placeFn)` call inside `buildStatic()`.
   - Add the loader to `propsLoaded()` and to the dispose list in `onUnmounted`.
6. **For characters:** the GLB needs a skinned mesh and clips named `Sit_Idle`, `Typing`, `Phone_Call`, `Walk` and `Celebrate`. Otherwise, edit the clip map in `useCharacterAnimation.ts`. Shirt vertices that are pure white get the per-employee tint.
7. **Check the budget:** open `/office?perf=50` and keep the draw-call counter under 150.

The fallback props are generated by `pnpm --filter @officeview/web models`; the robot comes from `pnpm --filter @officeview/web robot`.

**Office environments** (a whole room instead of props): put the downloaded `.glb` / `.gltf` in `apps/web/models-src/`, run
`pnpm --filter @officeview/web office:optimize <file>`. It writes a desktop and a phone build, extracts desks
(chair → keyboard), the coffee point and the meeting table into `public/models/office.config.json`, where you can also
define walled `rooms` with their doors. Add a row to `LICENSES.md`.

## Known limitations

See the end of [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md#known-limitations).
