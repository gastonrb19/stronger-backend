import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AuthenticationError,
  PasswordHasher,
  TokenService,
} from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity.js';
import { toUserResponse } from '../user/user.mapper.js';
import { CredentialsService } from './credentials.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { AuthenticatedUser } from './interfaces/authenticated-user.js';
import type {
  LoginResponse,
  TokensResponse,
} from './interfaces/auth.interface.js';
import { LoginAttemptsService } from './login-attempts.service.js';

const INVALID_CREDENTIALS = 'Correo o contraseña incorrectos';

@Injectable()
export class AuthService {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly attempts: LoginAttemptsService,
    private readonly tokens: TokenService,
    private readonly passwordHasher: PasswordHasher,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    this.attempts.assertAllowed(dto.email);
    const user = await this.credentials.verify(dto.email, dto.password);
    if (!user) {
      this.attempts.recordFailure(dto.email);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    this.attempts.recordSuccess(dto.email);
    const issued = await this.tokens.issue(user.id, { method: 'password' });
    return { tokenType: 'Bearer', ...issued, user: toUserResponse(user) };
  }

  /** Nuevo par de tokens. Un token usado, vencido o de un usuario desactivado: 401. */
  async refresh(refreshToken: string): Promise<TokensResponse> {
    const pair = await this.tokens.refresh(refreshToken, {
      // Si lanza, la renovación se rechaza sin gastar el token.
      claims: async (current, userId) => {
        if (!(await this.users.existsBy({ id: userId, active: true }))) {
          throw new AuthenticationError('Sesión no válida');
        }
        return current;
      },
    });
    return { tokenType: 'Bearer', ...pair };
  }

  /** Cierra la sesión de este dispositivo. Responde igual aunque el token no exista. */
  async logout(refreshToken: string): Promise<void> {
    await this.tokens.revoke(refreshToken);
  }

  /** Regla A7: exige la actual, cierra las demás sesiones y entrega tokens nuevos. */
  async changePassword(
    user: AuthenticatedUser,
    dto: ChangePasswordDto,
  ): Promise<TokensResponse> {
    if (
      !(await this.passwordHasher.verify(
        dto.currentPassword,
        user.passwordHash,
      ))
    ) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    await this.users.update(
      { id: user.id },
      { passwordHash: await this.passwordHasher.hash(dto.newPassword) },
    );
    await this.tokens.revokeAll(user.id);
    const issued = await this.tokens.issue(user.id, { method: 'password' });
    return { tokenType: 'Bearer', ...issued };
  }
}
