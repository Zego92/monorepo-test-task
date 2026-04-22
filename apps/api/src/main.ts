import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from '@nestjs/common';
import { ApiAppModule } from './api-app.module.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('bootstrap');
  const app = await NestFactory.create(ApiAppModule, { cors: false });
  app.enableCors({
    origin: (process.env.API_CORS_ORIGIN ?? 'http://localhost:3000').split(','),
    credentials: true,
  });
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Notifications API')
    .setDescription('Query interface for notifications triggered by limit rules.')
    .setVersion('0.1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);
  logger.log(`api listening on :${port} (docs: /docs)`);
}

bootstrap().catch((err: unknown) => {
  console.error('fatal bootstrap error', err);
  process.exit(1);
});
