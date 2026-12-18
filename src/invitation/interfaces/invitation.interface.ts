import type { z } from 'zod';
import type {
  createdInvitationResponseSchema,
  invitationResponseSchema,
  publicInvitationResponseSchema,
} from '../dto/invitation-response.dto.js';

export type InvitationResponse = z.infer<typeof invitationResponseSchema>;
export type CreatedInvitationResponse = z.infer<
  typeof createdInvitationResponseSchema
>;
export type PublicInvitationResponse = z.infer<
  typeof publicInvitationResponseSchema
>;
