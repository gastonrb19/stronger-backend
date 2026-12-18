import type { z } from 'zod';
import type { userInfoResponseSchema } from '../dto/user-info-response.dto.js';
import type { userResponseSchema } from '../dto/user-response.dto.js';

/** Respuesta de la API para un usuario (nunca la entidad, nunca el hash). */
export type UserResponse = z.infer<typeof userResponseSchema>;

/** Respuesta de la API para la ficha del alumno. */
export type UserInfoResponse = z.infer<typeof userInfoResponseSchema>;
