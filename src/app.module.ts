import './config/zod.js';
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { RoleModule } from './role/role.module.js';
import { UserModule } from './user/user.module.js';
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
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'stronger-backend',
    }),
    RoleModule,
    UserModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Valida todo parámetro que declare `schema` (DTO de Zod); 400 si no cumple.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
