import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConsumerAppModule } from './consumer-app.module.js';
import { EventsConsumer } from './events.consumer.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('bootstrap');
  const app = await NestFactory.createApplicationContext(ConsumerAppModule, {
    bufferLogs: false,
  });
  app.enableShutdownHooks();

  const eventsConsumer = app.get(EventsConsumer);
  await eventsConsumer.start();

  const aliveInterval = setInterval(() => {
    void writeFile('/tmp/consumer.alive', String(Date.now())).catch(() => undefined);
  }, 5_000);
  aliveInterval.unref();
  process.once('beforeExit', () => clearInterval(aliveInterval));

  logger.log('consumer is running');
}

bootstrap().catch((err: unknown) => {
  console.error('fatal bootstrap error', err);
  process.exit(1);
});
