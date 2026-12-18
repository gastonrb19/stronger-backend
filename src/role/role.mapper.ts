import type { Role } from './entities/role.entity.js';
import type { RoleResponse } from './interfaces/role.interface.js';

export function toRoleResponse(role: Role): RoleResponse {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}
