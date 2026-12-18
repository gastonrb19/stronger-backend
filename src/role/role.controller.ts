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
import { createRoleSchema, type CreateRoleDto } from './dto/create-role.dto.js';
import { roleIdSchema } from './dto/role-id.dto.js';
import { roleResponseSchema } from './dto/role-response.dto.js';
import { updateRoleSchema, type UpdateRoleDto } from './dto/update-role.dto.js';
import type { RoleResponse } from './interfaces/role.interface.js';
import { RoleService } from './role.service.js';

/** CRUD de roles. Solo para el admin. */
@ApiTags('Roles')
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
@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Post()
  @ApiOperation({ summary: 'Crear un rol' })
  @ApiCreatedResponse({
    description: 'Rol creado',
    standardSchema: roleResponseSchema,
  })
  @ApiConflictResponse({
    description: 'Ya existe un rol con ese nombre',
    standardSchema: errorResponseSchema,
  })
  create(
    @Body({ schema: createRoleSchema }) dto: CreateRoleDto,
  ): Promise<RoleResponse> {
    return this.roleService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar los roles',
    description: 'Ordenados por id.',
  })
  @ApiOkResponse({
    description: 'Lista de roles',
    standardSchema: z.array(roleResponseSchema),
  })
  findAll(): Promise<RoleResponse[]> {
    return this.roleService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un rol' })
  @ApiParam({ name: 'id', type: Number, description: 'Id del rol' })
  @ApiOkResponse({ description: 'El rol', standardSchema: roleResponseSchema })
  @ApiNotFoundResponse({
    description: 'El rol no existe',
    standardSchema: errorResponseSchema,
  })
  findOne(
    @Param('id', { schema: roleIdSchema }) id: number,
  ): Promise<RoleResponse> {
    return this.roleService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Modificar un rol',
    description:
      'Cualquier subconjunto de campos (al menos uno). `description: null` la borra. ' +
      'Los roles de sistema (`admin`, `student`) no se pueden renombrar.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Id del rol' })
  @ApiOkResponse({
    description: 'El rol modificado',
    standardSchema: roleResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'El rol no existe',
    standardSchema: errorResponseSchema,
  })
  @ApiConflictResponse({
    description: 'Nombre repetido, o se intentó renombrar un rol de sistema',
    standardSchema: errorResponseSchema,
  })
  update(
    @Param('id', { schema: roleIdSchema }) id: number,
    @Body({ schema: updateRoleSchema }) dto: UpdateRoleDto,
  ): Promise<RoleResponse> {
    return this.roleService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un rol' })
  @ApiParam({ name: 'id', type: Number, description: 'Id del rol' })
  @ApiNoContentResponse({ description: 'Rol eliminado' })
  @ApiNotFoundResponse({
    description: 'El rol no existe',
    standardSchema: errorResponseSchema,
  })
  @ApiConflictResponse({
    description: 'Es un rol de sistema, o tiene usuarios asignados',
    standardSchema: errorResponseSchema,
  })
  remove(@Param('id', { schema: roleIdSchema }) id: number): Promise<void> {
    return this.roleService.remove(id);
  }
}
