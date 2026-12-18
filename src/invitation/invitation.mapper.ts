import type { Invitation } from './entities/invitation.entity.js';
import type { InvitationStatus } from './invitation.constants.js';
import type {
  InvitationResponse,
  PublicInvitationResponse,
} from './interfaces/invitation.interface.js';

export function invitationStatus(
  invitation: Invitation,
  now = new Date(),
): InvitationStatus {
  if (invitation.usedAt) return 'used';
  if (invitation.expiresAt <= now) return 'expired';
  return 'pending';
}

export function toInvitationResponse(
  invitation: Invitation,
  now = new Date(),
): InvitationResponse {
  return {
    id: invitation.id,
    email: invitation.email,
    name: invitation.name,
    status: invitationStatus(invitation, now),
    expiresAt: invitation.expiresAt.toISOString(),
    usedAt: invitation.usedAt?.toISOString() ?? null,
    usedById: invitation.usedById,
    createdAt: invitation.createdAt.toISOString(),
  };
}

export function toPublicInvitationResponse(
  invitation: Invitation,
): PublicInvitationResponse {
  return {
    email: invitation.email,
    name: invitation.name,
    expiresAt: invitation.expiresAt.toISOString(),
  };
}
