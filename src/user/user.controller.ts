import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '../auth/policies/admin.policy.js';
import { errorResponseSchema } from '../common/dto/error-response.dto.js';
import { createUserSchema, type CreateUserDto } from './dto/create-user.dto.js';
import { listUsersSchema, type ListUsersDto } from './dto/list-users.dto.js';
import { updateUserSchema, type UpdateUserDto } from './dto/update-user.dto.js';
import { userIdSchema } from './dto/user-id.dto.js';
import { userResponseSchema } from './dto/user-response.dto.js';
import type { UserResponse } from './interfaces/user.interface.js';
import { UserService } from './user.service.js';

const userIdParam = {
  name: 'id',
  format: 'uuid',
  description: 'Id del usuario',
} as const;

/** CRUD de usuarios. Solo para el admin. */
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
@ApiBadRequestResponse({
  description: 'Datos inválidos (mensajes de validación en `message`)',
  standardSchema: errorResponseSchema,
})
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({
    summary: 'Crear un usuario',
    description:
      'El correo se guarda en minúsculas. La contraseña (8 a 128 caracteres) se guarda con hash.',
  })
  @ApiCreatedResponse({
    description: 'Usuario creado',
    standardSchema: userResponseSchema,
  })
  @ApiConflictResponse({
    description: 'Ya existe un usuario con ese correo',
    standardSchema: errorResponseSchema,
  })
  create(
    @Body({ schema: createUserSchema }) dto: CreateUserDto,
  ): Promise<UserResponse> {
    return this.userService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar usuarios',
    description:
      'Ordenados por nombre. Filtros opcionales por rol, estado y texto (nombre o correo).',
  })
  @ApiOkResponse({
    description: 'Lista de usuarios',
    standardSchema: z.array(userResponseSchema),
  })
  findAll(
    @Query({ schema: listUsersSchema }) query: ListUsersDto,
  ): Promise<UserResponse[]> {
    return this.userService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un usuario' })
  @ApiParam(userIdParam)
  @ApiOkResponse({
    description: 'El usuario',
    standardSchema: userResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'El usuario no existe',
    standardSchema: errorResponseSchema,
  })
  findOne(
    @Param('id', { schema: userIdSchema }) id: string,
  ): Promise<UserResponse> {
    return this.userService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Modificar un usuario',
    description:
      'Cualquier subconjunto de campos (al menos uno). `phone: null` lo borra; ' +
      '`password` la reemplaza; `active: true` reactiva al usuario.',
  })
  @ApiParam(userIdParam)
  @ApiOkResponse({
    description: 'El usuario modificado',
    standardSchema: userResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'El usuario no existe',
    standardSchema: errorResponseSchema,
  })
  @ApiConflictResponse({
    description: 'Ya existe un usuario con ese correo',
    standardSchema: errorResponseSchema,
  })
  update(
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: updateUserSchema }) dto: UpdateUserDto,
  ): Promise<UserResponse> {
    return this.userService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Desactivar un usuario',
    description:
      'No lo borra: queda con `active: false` y se conservan sus pagos, reservas y ficha. ' +
      'Se reactiva con PATCH `{ "active": true }`.',
  })
  @ApiParam(userIdParam)
  @ApiNoContentResponse({ description: 'Usuario desactivado' })
  @ApiNotFoundResponse({
    description: 'El usuario no existe',
    standardSchema: errorResponseSchema,
  })
  remove(@Param('id', { schema: userIdSchema }) id: string): Promise<void> {
    return this.userService.deactivate(id);
  }
}
