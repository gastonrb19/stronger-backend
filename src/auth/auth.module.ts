import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity.js';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CredentialsService } from './credentials.service.js';
import { RefreshTokenFamily } from './entities/refresh-token-family.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import { MeController } from './me.controller.js';
import { AdminPolicy } from './policies/admin.policy.js';
import { TypeOrmRefreshTokenStore } from './typeorm-refresh-token.store.js';

/**
 * Login, tokens y permisos. AuthenticationModule y AuthorizationModule se
 * registran en AppModule (son globales); aquí van los proveedores de la app.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken, RefreshTokenFamily]),
    UserModule,
  ],
  controllers: [AuthController, MeController],
  providers: [
    JwtAuth,
    TypeOrmRefreshTokenStore,
    CredentialsService,
    LoginAttemptsService,
    AuthService,
    AdminPolicy,
  ],
})
export class AuthModule {}
