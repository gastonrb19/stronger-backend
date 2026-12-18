import { z } from 'zod';

/** GET /users?roleId=&active=&search= */
export const listUsersSchema = z.strictObject({
  roleId: z.coerce.number().int().positive().max(32767).optional(),
  /** "true"/"false" (z.coerce.boolean() convertiría "false" en true). */
  active: z.stringbool().optional(),
  /** Busca en nombre y correo, sin distinguir mayúsculas. */
  search: z.string().trim().min(1).max(100).optional(),
});

export type ListUsersDto = z.infer<typeof listUsersSchema>;
