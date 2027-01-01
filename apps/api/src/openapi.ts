import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import metadata from './metadata';
import { AppModule } from './app.module';
import { buildOpenApi } from './setup';

/** Writes apps/api/openapi.json without connecting to the database (preview mode skips provider instantiation). */
async function main() {
  const app = await NestFactory.create(AppModule, { preview: true, logger: ['error'] });
  await SwaggerModule.loadPluginMetadata(metadata);
  const doc = buildOpenApi(app);
  const out = resolve(__dirname, '..', 'openapi.json');
  writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`wrote ${out} (${Object.keys(doc.paths).length} paths)`);
  await app.close();
}
void main();
