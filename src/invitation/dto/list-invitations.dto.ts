import { z } from 'zod';
import { INVITATION_STATUSES } from '../invitation.constants.js';

/** GET /invitations?status=pending|used|expired|all (por defecto: pending). */
export const listInvitationsSchema = z.strictObject({
  status: z.enum([...INVITATION_STATUSES, 'all']).default('pending'),
});

export type ListInvitationsDto = z.infer<typeof listInvitationsSchema>;
