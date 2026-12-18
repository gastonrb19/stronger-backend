import type { UserInfo } from './entities/user-info.entity.js';
import type { User } from './entities/user.entity.js';
import type {
  UserInfoResponse,
  UserResponse,
} from './interfaces/user.interface.js';

/** `user.role` debe venir cargado. */
export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    active: user.active,
    role: { id: user.role.id, name: user.role.name },
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function toUserInfoResponse(
  userId: string,
  info: UserInfo | null,
): UserInfoResponse {
  return {
    userId,
    heightCm: info?.heightCm ?? null,
    initialWeightKg: info?.initialWeightKg ?? null,
    initialFatPct: info?.initialFatPct ?? null,
    goal: info?.goal ?? null,
    level: info?.level ?? null,
    daysPerWeek: info?.daysPerWeek ?? null,
    joinedAt: info?.joinedAt ?? null,
    updatedAt: info?.updatedAt.toISOString() ?? null,
  };
}
