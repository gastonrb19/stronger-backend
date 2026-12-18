import { z } from 'zod';
import { userEmailSchema } from '../../user/dto/user-fields.schema.js';

/**
 * POST /auth/login. La contraseña no se valida contra las reglas de creación
 * (8–128): si las reglas cambian, las contraseñas antiguas deben seguir sirviendo.
 */
export const loginSchema = z.strictObject({
  email: userEmailSchema,
  password: z.string().min(1).max(128),
});

export type LoginDto = z.infer<typeof loginSchema>;
