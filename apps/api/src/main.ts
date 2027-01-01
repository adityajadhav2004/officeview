import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { Env } from './config/env';
import metadata from './metadata';
import { buildOpenApi, configureApp } from './setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService<Env, true>);
  configureApp(app, config.get('CORS_ORIGIN'));
  // SWC cannot add this to the compiled classes, so the build writes it to metadata.ts.
  await SwaggerModule.loadPluginMetadata(metadata);
  SwaggerModule.setup('docs', app, buildOpenApi(app));
  await app.listen(config.get('PORT'));
}
void bootstrap();
