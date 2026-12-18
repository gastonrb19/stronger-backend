import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';

/**
 * Documentación OpenAPI en /docs (UI) y /docs-json (documento). La app Expo
 * puede generar sus tipos desde /docs-json con `openapi-typescript`.
 * Los cuerpos y parámetros con `schema` de Zod se convierten solos.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('StrongerApp API')
    .setDescription(
      'Backend de StrongerApp (Release 1): agenda, clases, pagos y perfil.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(SWAGGER_PATH, app, () => {
    const document = SwaggerModule.createDocument(app, config);
    // setup() sirve el documento fuera del router de Nest: se agrega su propia ruta.
    document.paths[`/${SWAGGER_PATH}-json`] = {
      get: {
        tags: ['Docs'],
        summary: 'Este documento OpenAPI',
        responses: { '200': { description: 'Documento OpenAPI en JSON' } },
      },
    };
    return document;
  });
}
