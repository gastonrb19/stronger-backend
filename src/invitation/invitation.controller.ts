import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.js';
import { AdminPolicy } from '../auth/policies/admin.policy.js';
import { errorResponseSchema } from '../common/dto/error-response.dto.js';
import {
  createInvitationSchema,
  type CreateInvitationDto,
} from './dto/create-invitation.dto.js';
import { invitationIdSchema } from './dto/invitation-params.dto.js';
import {
  createdInvitationResponseSchema,
  invitationResponseSchema,
} from './dto/invitation-response.dto.js';
import {
  listInvitationsSchema,
  type ListInvitationsDto,
} from './dto/list-invitations.dto.js';
import { InvitationService } from './invitation.service.js';
import type {
  CreatedInvitationResponse,
  InvitationResponse,
} from './interfaces/invitation.interface.js';

/** Gestión de invitaciones: solo el admin. */
@ApiTags('Invitaciones')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Sin sesión o token vencido',
  standardSchema: errorResponseSchema,
})
@ApiForbiddenResponse({
  description: 'Solo para el admin',
  standardSchema: errorResponseSchema,
})
@ApiBadRequestResponse({
  description: 'Datos inválidos',
  standardSchema: errorResponseSchema,
})
@Can(AdminPolicy, 'manage')
@Controller('invitations')
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Post()
  @ApiOperation({
    summary: 'Crear una invitación',
    description:
      'Devuelve el enlace de un solo uso (vence en 7 días). Es la única vez que se entrega ' +
      'el token. Con `email`, el registro solo se acepta con ese correo.',
  })
  @ApiCreatedResponse({
    description: 'Invitación creada',
    standardSchema: createdInvitationResponseSchema,
  })
  create(
    @CurrentUser() admin: AuthenticatedUser,
    @Body({ schema: createInvitationSchema }) dto: CreateInvitationDto,
  ): Promise<CreatedInvitationResponse> {
    return this.invitationService.create(dto, admin.id);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar invitaciones',
    description: 'Por defecto, las pendientes. Más recientes primero.',
  })
  @ApiOkResponse({
    description: 'Invitaciones',
    standardSchema: z.array(invitationResponseSchema),
  })
  findAll(
    @Query({ schema: listInvitationsSchema }) query: ListInvitationsDto,
  ): Promise<InvitationResponse[]> {
    return this.invitationService.findAll(query);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Anular una invitación no usada' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Id de la invitación' })
  @ApiNoContentResponse({ description: 'Invitación anulada' })
  @ApiNotFoundResponse({
    description: 'No existe',
    standardSchema: errorResponseSchema,
  })
  @ApiConflictResponse({
    description: 'Ya se usó: se conserva',
    standardSchema: errorResponseSchema,
  })
  remove(
    @Param('id', { schema: invitationIdSchema }) id: string,
  ): Promise<void> {
    return this.invitationService.remove(id);
  }
}
