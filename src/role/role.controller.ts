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
import { createRoleSchema, type CreateRoleDto } from './dto/create-role.dto.js';
import { roleIdSchema } from './dto/role-id.dto.js';
import { updateRoleSchema, type UpdateRoleDto } from './dto/update-role.dto.js';
import type { RoleResponse } from './interfaces/role.interface.js';
import { RoleService } from './role.service.js';

/** CRUD de roles. Desde la etapa de auth queda solo para el admin. */
@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Post()
  create(
    @Body({ schema: createRoleSchema }) dto: CreateRoleDto,
  ): Promise<RoleResponse> {
    return this.roleService.create(dto);
  }

  @Get()
  findAll(): Promise<RoleResponse[]> {
    return this.roleService.findAll();
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: roleIdSchema }) id: number,
  ): Promise<RoleResponse> {
    return this.roleService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: roleIdSchema }) id: number,
    @Body({ schema: updateRoleSchema }) dto: UpdateRoleDto,
  ): Promise<RoleResponse> {
    return this.roleService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', { schema: roleIdSchema }) id: number): Promise<void> {
    return this.roleService.remove(id);
  }
}
