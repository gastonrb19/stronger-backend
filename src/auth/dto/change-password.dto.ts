import { z } from 'zod';
import { userPasswordSchema } from '../../user/dto/user-fields.schema.js';

/** POST /me/password (regla A7). */
export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: userPasswordSchema,
});

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
