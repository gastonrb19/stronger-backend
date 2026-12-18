import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserInfo } from './entities/user-info.entity.js';
import { User } from './entities/user.entity.js';
import { UserInfoController } from './user-info.controller.js';
import { UserInfoService } from './user-info.service.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserInfo])],
  controllers: [UserController, UserInfoController],
  providers: [UserService, UserInfoService],
  exports: [UserService],
})
export class UserModule {}
