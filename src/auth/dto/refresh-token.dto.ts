import { z } from 'zod';

/** POST /auth/refresh y /auth/logout. */
export const refreshTokenSchema = z.strictObject({
  refreshToken: z.string().min(1).max(512),
});

export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
