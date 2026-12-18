import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Todas las rutas de la API van bajo /v1 (la app móvil fija la versión).
  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();

  // Las apps nativas no usan CORS; solo hace falta para Expo web.
  const origins = config.get('CORS_ORIGINS', { infer: true });
  if (origins.length > 0) app.enableCors({ origin: origins });

  // 0.0.0.0 para que el iPhone con Expo Go llegue por la IP de la LAN.
  await app.listen(
    config.get('PORT', { infer: true }),
    config.get('HOST', { infer: true }),
  );
}
await bootstrap();
