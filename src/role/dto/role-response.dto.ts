import { z } from 'zod';

/** Lo que la API devuelve de un rol. Documenta la respuesta en Swagger y define su tipo. */
export const roleResponseSchema = z
  .object({
    id: z.number().int().meta({ example: 1 }),
    name: z.string().meta({ example: 'admin' }),
    description: z.string().nullable().meta({ example: 'Entrenador' }),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'RoleResponse' });
