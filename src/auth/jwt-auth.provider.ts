import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity.js';
import type { AuthenticatedUser } from './interfaces/authenticated-user.js';

/**
 * `Authorization: Bearer <jwt>`. Verifica el token con la configuración
 * `accessToken` del módulo y carga el usuario con su rol en cada petición:
 * un usuario desactivado o borrado deja de entrar de inmediato (U5, A8).
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthenticatedUser> {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate({
    sub,
  }: JwtClaims): Promise<AuthenticatedUser | null> | null {
    if (!sub) return null;
    return this.users.findOne({
      where: { id: sub, active: true },
      relations: { role: true },
    });
  }
}
