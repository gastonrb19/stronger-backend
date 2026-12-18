import { z } from 'zod';
import {
  userNameSchema,
  userPhoneSchema,
} from '../../user/dto/user-fields.schema.js';

/** PATCH /me: solo nombre y teléfono (regla A6). Correo y rol los cambia el admin. */
export const updateMeSchema = z
  .strictObject({ name: userNameSchema, phone: userPhoneSchema })
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    'Debe enviar al menos un campo',
  );

export type UpdateMeDto = z.infer<typeof updateMeSchema>;
