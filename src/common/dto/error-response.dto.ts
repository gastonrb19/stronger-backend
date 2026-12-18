import { z } from 'zod';

/** Forma de los errores HTTP de Nest (400, 404, 409...), para documentarlos en Swagger. */
export const errorResponseSchema = z
  .object({
    statusCode: z.number().int().meta({ example: 404 }),
    message: z
      .union([z.string(), z.array(z.string())])
      .meta({
        description:
          'Texto del error, o la lista de errores de validación (400)',
      }),
    error: z.string().optional().meta({ example: 'Not Found' }),
  })
  .meta({ id: 'ErrorResponse' });

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
