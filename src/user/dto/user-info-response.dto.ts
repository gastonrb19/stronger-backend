import { z } from 'zod';
import { USER_LEVELS } from '../user.constants.js';

/** Ficha del alumno. `updatedAt` es null si nunca se ha guardado. */
export const userInfoResponseSchema = z
  .object({
    userId: z.uuid(),
    heightCm: z.number().int().nullable().meta({ example: 165 }),
    initialWeightKg: z.number().nullable().meta({ example: 68 }),
    initialFatPct: z.number().nullable().meta({ example: 29 }),
    goal: z.string().nullable().meta({ example: 'Hipertrofia' }),
    level: z.enum(USER_LEVELS).nullable(),
    daysPerWeek: z.number().int().nullable().meta({ example: 3 }),
    joinedAt: z.iso.date().nullable(),
    updatedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'UserInfoResponse' });
