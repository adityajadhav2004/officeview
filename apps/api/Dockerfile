# Production image for the API. Build from the repo root:
#   docker build -f apps/api/Dockerfile -t officeview-api .
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @officeview/api...
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @officeview/shared build && pnpm --filter @officeview/api build
RUN pnpm --filter @officeview/api deploy --prod --legacy /out && cp -r apps/api/dist /out/dist

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --retries=5 CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/main.js"]
