import type { User } from '../../user/entities/user.entity.js';

/**
 * El usuario de cada petición autenticada: la entidad con su rol cargado,
 * leída de la base en cada petición (no del token). Lo usan @CurrentUser(),
 * AuthenticationContext y las políticas.
 */
export type AuthenticatedUser = User;

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthenticatedUser;
  }
}
