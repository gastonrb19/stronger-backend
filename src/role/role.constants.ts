/** Roles de los que depende la app (permisos): no se pueden renombrar ni borrar. */
export const SYSTEM_ROLES = ['admin', 'student'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export function isSystemRole(name: string): name is SystemRole {
  return (SYSTEM_ROLES as readonly string[]).includes(name);
}
