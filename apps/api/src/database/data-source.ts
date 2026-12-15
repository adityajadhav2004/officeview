import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { typeormOptions } from './typeorm-options';
import { loadEnvFile } from './load-env';

loadEnvFile();

/** Standalone data source for the TypeORM CLI (migration:generate / migration:run). */
export default new DataSource(typeormOptions(process.env.DATABASE_URL ?? ''));
