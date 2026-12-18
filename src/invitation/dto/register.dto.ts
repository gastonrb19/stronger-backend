import { z } from 'zod';
import {
  userEmailSchema,
  userNameSchema,
  userPasswordSchema,
  userPhoneSchema,
} from '../../user/dto/user-fields.schema.js';
import { invitationTokenSchema } from './invitation-params.dto.js';

/** POST /auth/register: el alumno crea su cuenta con la invitación. */
export const registerSchema = z.strictObject({
  token: invitationTokenSchema,
  name: userNameSchema,
  email: userEmailSchema,
  phone: userPhoneSchema.optional(),
  password: userPasswordSchema,
});

export type RegisterDto = z.infer<typeof registerSchema>;
