// Real Postgres for e2e: Testcontainers (postgres:16) when Docker is available,
// otherwise TEST_DATABASE_URL (default: local officeview_test). Runs migrations + seed from dist/.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

module.exports = async () => {
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    try {
      const { PostgreSqlContainer } = require('@testcontainers/postgresql');
      const container = await new PostgreSqlContainer('postgres:16-alpine').start();
      globalThis.__PG__ = container;
      url = container.getConnectionUri();
      console.log('\n[e2e] using Testcontainers Postgres');
    } catch (e) {
      url = 'postgres://officeview:officeview@localhost:5432/officeview_test';
      console.log(`\n[e2e] Docker unavailable (${String(e.message).split('\n')[0]}); using ${url}`);
    }
  }
  process.env.E2E_DATABASE_URL = url;
  const env = { ...process.env, DATABASE_URL: url };
  const dist = path.join(__dirname, '..', 'dist', 'database');
  const typeormCli = require.resolve('typeorm/cli.js');
  execFileSync(
    process.execPath,
    [typeormCli, '-d', path.join(dist, 'data-source.js'), 'schema:drop'],
    { env, stdio: 'ignore' },
  );
  execFileSync(
    process.execPath,
    [typeormCli, '-d', path.join(dist, 'data-source.js'), 'migration:run'],
    { env, stdio: 'ignore' },
  );
  execFileSync(process.execPath, [path.join(dist, 'seed.js')], { env, stdio: 'ignore' });
};
