import './config/zod.js';
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { AUTH_LIMITS, IP_THROTTLER } from './auth/auth.constants.js';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { RoleModule } from './role/role.module.js';
import { UserModule } from './user/user.module.js';
import { InvitationModule } from './invitation/invitation.module.js';
import { envFilePath, envSchema, type Env } from './config/env.js';
import { baseTypeOrmOptions } from './database/typeorm.options.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Valida las variables de entorno al arrancar: si falta una, la app no inicia.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: envFilePath(),
      validationSchema: envSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        ...baseTypeOrmOptions({
          DATABASE_URL: config.get('DATABASE_URL', { infer: true }),
          DATABASE_SSL: config.get('DATABASE_SSL', { infer: true }),
        }),
        // Las entidades se registran con TypeOrmModule.forFeature() en cada módulo.
        autoLoadEntities: true,
        // Las migraciones se aplican con `pnpm migration:run`, no al arrancar.
        migrationsRun: false,
      }),
    }),
    // Límite por IP; se aplica solo donde se usa ThrottlerGuard (login, refresh, contraseña).
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: IP_THROTTLER,
          ttl: 60_000,
          limit: AUTH_LIMITS.loginPerIpPerMinute,
        },
      ],
      errorMessage: 'Demasiados intentos. Espera un minuto e intenta de nuevo.',
    }),
    // Primero autenticación (su guard global pone el usuario), después autorización:
    // toda ruta exige sesión salvo @Public(), y permiso salvo @Can.Anyone().
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_ACCESS_SECRET', { infer: true }),
          ttl: AUTH_LIMITS.accessTokenTtl,
        },
        refreshToken: {
          ttl: AUTH_LIMITS.refreshTokenTtl,
          absoluteTtl: AUTH_LIMITS.refreshTokenAbsoluteTtl,
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'stronger-backend',
    }),
    AuthModule,
    RoleModule,
    UserModule,
    InvitationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Valida todo parámetro que declare `schema` (DTO de Zod); 400 si no cumple.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
