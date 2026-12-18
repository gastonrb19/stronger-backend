import { z } from 'zod';

/** Lo que la API devuelve de un usuario (sin el hash de la contraseña). */
export const userResponseSchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Camila Rojas' }),
    email: z.email().meta({ example: 'camila@correo.cl' }),
    phone: z.string().nullable().meta({ example: '+56912345678' }),
    active: z.boolean(),
    role: z.object({
      id: z.number().int().meta({ example: 2 }),
      name: z.string().meta({ example: 'student' }),
    }),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'UserResponse' });
