import { z } from 'zod';

/** `:id` de la ruta: los ids de rol son smallint. */
export const roleIdSchema = z.coerce.number().int().positive().max(32767);

export type RoleIdDto = z.infer<typeof roleIdSchema>;
