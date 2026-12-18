import { z } from 'zod';
import {
  userEmailSchema,
  userNameSchema,
  userPasswordSchema,
  userPhoneSchema,
  userRoleIdSchema,
} from './user-fields.schema.js';

/** POST /users. */
export const createUserSchema = z.strictObject({
  roleId: userRoleIdSchema,
  name: userNameSchema,
  email: userEmailSchema,
  phone: userPhoneSchema.optional(),
  password: userPasswordSchema,
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
