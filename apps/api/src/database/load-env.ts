import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Loads the repo-root .env for CLI scripts (Nest's ConfigModule does this for the app). Real env vars win. */
export function loadEnvFile() {
  for (const p of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
    if (existsSync(p)) {
      process.loadEnvFile(p);
      return;
    }
  }
}
