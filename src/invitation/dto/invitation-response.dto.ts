import { z } from 'zod';
import { INVITATION_STATUSES } from '../invitation.constants.js';

/** Invitación en los listados del admin (sin token: solo se guarda su hash). */
export const invitationResponseSchema = z
  .object({
    id: z.uuid(),
    email: z.email().nullable(),
    name: z.string().nullable(),
    status: z.enum(INVITATION_STATUSES),
    expiresAt: z.iso.datetime(),
    usedAt: z.iso.datetime().nullable(),
    usedById: z.uuid().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'InvitationResponse' });

/** Respuesta al crearla: la única vez que se entrega el token y el enlace. */
export const createdInvitationResponseSchema = invitationResponseSchema
  .extend({
    token: z.string().meta({
      description: 'Token de un solo uso (no se puede volver a consultar)',
    }),
    url: z.string().meta({ example: 'stronger://invite?token=…' }),
  })
  .meta({ id: 'CreatedInvitationResponse' });

/** Lo que ve la app al abrir el enlace (I4): para prellenar y validar el registro. */
export const publicInvitationResponseSchema = z
  .object({
    email: z
      .email()
      .nullable()
      .meta({ description: 'Si viene, el registro debe usar este correo' }),
    name: z.string().nullable(),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'PublicInvitationResponse' });
