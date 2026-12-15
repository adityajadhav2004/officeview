import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { Env } from './config/env';
import { buildOpenApi, configureApp } from './setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService<Env, true>);
  configureApp(app, config.get('CORS_ORIGIN'));
  SwaggerModule.setup('docs', app, buildOpenApi(app));
  await app.listen(config.get('PORT'));
}
void bootstrap();
