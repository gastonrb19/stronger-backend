import { z } from 'zod';

/** Nombre técnico del rol: minúsculas, números y guion bajo (ej. `admin`, `student`). */
export const roleNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(50)
  .regex(
    /^[a-z][a-z0-9_]*$/,
    'Solo minúsculas, números y _, empezando con una letra',
  );

export const roleDescriptionSchema = z.string().trim().max(255).nullable();

/** POST /roles. Rechaza campos desconocidos para que un error de tipeo no pase en silencio. */
export const createRoleSchema = z.strictObject({
  name: roleNameSchema,
  description: roleDescriptionSchema.optional(),
});

export type CreateRoleDto = z.infer<typeof createRoleSchema>;
