import type { INestApplication } from '@nestjs/common';

/**
 * Configuración HTTP común a main.ts y a los tests e2e, para que los tests
 * prueben la app tal como corre (mismo prefijo y mismos hooks).
 */
export function configureApp(app: INestApplication): INestApplication {
  // Todas las rutas de la API van bajo /v1 (la app móvil fija la versión).
  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();
  return app;
}
