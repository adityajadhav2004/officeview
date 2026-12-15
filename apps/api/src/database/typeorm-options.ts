import { DataSourceOptions } from 'typeorm';
import { join } from 'node:path';
import { ENTITIES } from './entities';

/** Shared by the Nest app and the CLI data source. synchronize is always false: schema changes go through migrations. */
export function typeormOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: ENTITIES,
    migrations: [join(__dirname, 'migrations', '*.js')],
    synchronize: false,
    migrationsRun: false,
    extra: { options: '-c timezone=UTC' },
  };
}
