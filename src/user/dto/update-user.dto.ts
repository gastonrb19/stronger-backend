import { z } from 'zod';
import {
  userEmailSchema,
  userNameSchema,
  userPasswordSchema,
  userPhoneSchema,
  userRoleIdSchema,
} from './user-fields.schema.js';

/**
 * PATCH /users/:id. Cualquier subconjunto, al menos un campo. `phone: null` lo
 * borra; `active: true` reactiva a un usuario desactivado.
 */
export const updateUserSchema = z
  .strictObject({
    roleId: userRoleIdSchema,
    name: userNameSchema,
    email: userEmailSchema,
    phone: userPhoneSchema,
    password: userPasswordSchema,
    active: z.boolean(),
  })
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    'Debe enviar al menos un campo',
  );

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
