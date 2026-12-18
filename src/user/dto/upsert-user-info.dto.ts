import { z } from 'zod';
import { USER_LEVELS } from '../user.constants.js';

/**
 * PUT /users/:id/info: reemplaza la ficha completa. Un campo omitido o null
 * queda vacío.
 */
export const upsertUserInfoSchema = z.strictObject({
  heightCm: z.number().int().min(100).max(250).nullable().optional(),
  initialWeightKg: z.number().min(20).max(400).nullable().optional(),
  initialFatPct: z.number().min(1).max(80).nullable().optional(),
  goal: z.string().trim().min(1).max(120).nullable().optional(),
  level: z.enum(USER_LEVELS).nullable().optional(),
  daysPerWeek: z.number().int().min(1).max(7).nullable().optional(),
  /** Fecha de ingreso, YYYY-MM-DD. */
  joinedAt: z.iso.date().nullable().optional(),
});

export type UpsertUserInfoDto = z.infer<typeof upsertUserInfoSchema>;
