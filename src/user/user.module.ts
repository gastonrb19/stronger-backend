import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { UserInfo } from './entities/user-info.entity.js';
import { User } from './entities/user.entity.js';
import { UserInfoController } from './user-info.controller.js';
import { UserInfoService } from './user-info.service.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserInfo])],
  controllers: [UserController, UserInfoController],
  providers: [
    UserService,
    UserInfoService,
    // Hash scrypt con los parámetros por defecto. En la etapa de auth lo provee
    // AuthenticationModule y esta línea se quita.
    { provide: PasswordHasher, useValue: new PasswordHasher() },
  ],
  exports: [UserService],
})
export class UserModule {}
