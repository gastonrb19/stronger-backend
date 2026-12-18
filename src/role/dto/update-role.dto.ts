import { z } from 'zod';
import { roleDescriptionSchema, roleNameSchema } from './create-role.dto.js';

/** PATCH /roles/:id. Cualquier subconjunto de campos, al menos uno; `description: null` la borra. */
export const updateRoleSchema = z
  .strictObject({
    name: roleNameSchema,
    description: roleDescriptionSchema,
  })
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    'Debe enviar al menos un campo',
  );

export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
