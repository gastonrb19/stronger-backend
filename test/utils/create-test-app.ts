import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

interface CreateTestAppOptions {
  /** Se ejecuta antes de app.init() (ej. setupSwagger). */
  beforeInit?: (app: INestApplication<App>) => void;
  /**
   * Límite de 7 intentos por minuto por IP. Apagado por defecto: todos los
   * tests llegan desde 127.0.0.1. El e2e de auth lo prueba encendido.
   */
  ipThrottle?: boolean;
}

/** La app completa contra la base stronger_test, con la misma configuración HTTP que main.ts. */
export async function createTestApp(
  options: CreateTestAppOptions = {},
): Promise<INestApplication<App>> {
  let builder = Test.createTestingModule({ imports: [AppModule] })
    // El costo por defecto de scrypt (~0,3 s y 128 MiB por hash) es para producción.
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }));
  if (!options.ipThrottle) {
    builder = builder
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true });
  }
  const moduleRef = await builder.compile();
  const app = configureApp(
    moduleRef.createNestApplication<INestApplication<App>>(),
  );
  options.beforeInit?.(app);
  await app.init();
  return app;
}
