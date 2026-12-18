import { Policy, type PolicyBefore } from '@nestjs/authorization';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.js';

/**
 * Rutas de gestión: solo el entrenador (rol `admin`). El rol se lee de la base
 * en cada petición (JwtAuth), así que un cambio de rol aplica de inmediato.
 */
@Policy()
export class AdminPolicy implements PolicyBefore<AuthenticatedUser> {
  before(user: AuthenticatedUser | null): boolean | undefined {
    if (user?.role.name === 'admin') return true;
    return undefined;
  }

  /** Gestionar roles, usuarios y demás datos del gimnasio. */
  manage(_user: AuthenticatedUser | null): boolean {
    return false;
  }
}
