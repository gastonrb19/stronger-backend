import { z } from 'zod';

export const invitationIdSchema = z.uuid();

/** Token de 32 bytes en base64url (43 caracteres). */
export const invitationTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, 'Token de invitación inválido');
