import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '../auth/policies/admin.policy.js';
import { errorResponseSchema } from '../common/dto/error-response.dto.js';
import {
  upsertUserInfoSchema,
  type UpsertUserInfoDto,
} from './dto/upsert-user-info.dto.js';
import { userIdSchema } from './dto/user-id.dto.js';
import { userInfoResponseSchema } from './dto/user-info-response.dto.js';
import type { UserInfoResponse } from './interfaces/user.interface.js';
import { UserInfoService } from './user-info.service.js';

/** Ficha del alumno (datos iniciales del perfil de carga): una por usuario. */
@ApiTags('Usuarios')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Sin sesión o token vencido',
  standardSchema: errorResponseSchema,
})
@ApiForbiddenResponse({
  description: 'Solo para el admin',
  standardSchema: errorResponseSchema,
})
@Can(AdminPolicy, 'manage')
@ApiParam({ name: 'id', format: 'uuid', description: 'Id del usuario' })
@ApiBadRequestResponse({
  description: 'Datos inválidos (mensajes de validación en `message`)',
  standardSchema: errorResponseSchema,
})
@ApiNotFoundResponse({
  description: 'El usuario no existe',
  standardSchema: errorResponseSchema,
})
@Controller('users/:id/info')
export class UserInfoController {
  constructor(private readonly userInfoService: UserInfoService) {}

  @Get()
  @ApiOperation({
    summary: 'Obtener la ficha del alumno',
    description: 'Si aún no se ha llenado, todos los campos vienen en null.',
  })
  @ApiOkResponse({
    description: 'La ficha',
    standardSchema: userInfoResponseSchema,
  })
  findOne(
    @Param('id', { schema: userIdSchema }) id: string,
  ): Promise<UserInfoResponse> {
    return this.userInfoService.findOne(id);
  }

  @Put()
  @ApiOperation({
    summary: 'Crear o reemplazar la ficha del alumno',
    description:
      'Reemplaza la ficha completa: un campo omitido o null queda vacío.',
  })
  @ApiOkResponse({
    description: 'La ficha guardada',
    standardSchema: userInfoResponseSchema,
  })
  upsert(
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: upsertUserInfoSchema }) dto: UpsertUserInfoDto,
  ): Promise<UserInfoResponse> {
    return this.userInfoService.upsert(id, dto);
  }
}
