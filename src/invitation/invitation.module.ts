import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity.js';
import { Invitation } from './entities/invitation.entity.js';
import { InvitationController } from './invitation.controller.js';
import { InvitationService } from './invitation.service.js';
import { PublicInvitationController } from './public-invitation.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Invitation, User])],
  controllers: [InvitationController, PublicInvitationController],
  providers: [InvitationService],
})
export class InvitationModule {}
