import { z } from 'zod';
import { userResponseSchema } from '../../user/dto/user-response.dto.js';

/** Par de tokens. La app guarda `refreshToken` en el Keychain (expo-secure-store). */
export const tokensResponseSchema = z
  .object({
    tokenType: z.literal('Bearer'),
    accessToken: z
      .string()
      .meta({ description: 'JWT para `Authorization: Bearer …`' }),
    expiresIn: z
      .number()
      .int()
      .meta({ description: 'Segundos de vida del accessToken', example: 900 }),
    refreshToken: z.string().meta({
      description: 'Sirve una sola vez: cada renovación entrega uno nuevo',
    }),
  })
  .meta({ id: 'TokensResponse' });

/** Respuesta del login: los tokens y el usuario (con su rol, para elegir la vista de la app). */
export const loginResponseSchema = tokensResponseSchema
  .extend({ user: userResponseSchema })
  .meta({ id: 'LoginResponse' });
