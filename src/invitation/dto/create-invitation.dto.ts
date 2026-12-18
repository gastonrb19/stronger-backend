import { z } from 'zod';
import {
  userEmailSchema,
  userNameSchema,
} from '../../user/dto/user-fields.schema.js';

/** POST /invitations. Sin correo: enlace para compartir. Con correo: ligada a ese correo (I3). */
export const createInvitationSchema = z.strictObject({
  email: userEmailSchema.nullable().optional(),
  name: userNameSchema.nullable().optional(),
});

export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;
