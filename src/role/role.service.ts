import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../common/database-errors.js';
import type { CreateRoleDto } from './dto/create-role.dto.js';
import type { UpdateRoleDto } from './dto/update-role.dto.js';
import { Role } from './entities/role.entity.js';
import type { RoleResponse } from './interfaces/role.interface.js';
import { SYSTEM_ROLES } from './role.constants.js';
import { toRoleResponse } from './role.mapper.js';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
  ) {}

  async create(dto: CreateRoleDto): Promise<RoleResponse> {
    try {
      const role = await this.roles.save(
        this.roles.create({
          name: dto.name,
          description: dto.description ?? null,
        }),
      );
      return toRoleResponse(role);
    } catch (error) {
      // El índice único decide, no una consulta previa (dos requests a la vez pasarían ambas).
      if (isUniqueViolation(error)) throw this.duplicateName(dto.name);
      throw error;
    }
  }

  async findAll(): Promise<RoleResponse[]> {
    const roles = await this.roles.find({ order: { id: 'ASC' } });
    return roles.map(toRoleResponse);
  }

  async findOne(id: number): Promise<RoleResponse> {
    const role = await this.roles.findOneBy({ id });
    if (!role) throw this.notFound(id);
    return toRoleResponse(role);
  }

  async update(id: number, dto: UpdateRoleDto): Promise<RoleResponse> {
    // Un cambio de nombre no puede tocar un rol de sistema: la condición va en el
    // mismo UPDATE, así no hay carrera entre leer el rol y escribirlo.
    const protectedNames = SYSTEM_ROLES.filter((name) => name !== dto.name);
    const criteria =
      dto.name === undefined ? { id } : { id, name: Not(In(protectedNames)) };
    try {
      const result = await this.roles.update(criteria, dto);
      if (!result.affected) {
        if (await this.roles.existsBy({ id })) {
          throw new ConflictException(
            'Los roles de sistema no se pueden renombrar',
          );
        }
        throw this.notFound(id);
      }
    } catch (error) {
      if (isUniqueViolation(error)) throw this.duplicateName(dto.name ?? '');
      throw error;
    }
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.roles.delete({
        id,
        name: Not(In([...SYSTEM_ROLES])),
      });
      if (result.affected) return;
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException('El rol tiene usuarios asignados');
      }
      throw error;
    }
    if (await this.roles.existsBy({ id })) {
      throw new ConflictException('Los roles de sistema no se pueden eliminar');
    }
    throw this.notFound(id);
  }

  private notFound(id: number) {
    return new NotFoundException(`Rol ${id} no encontrado`);
  }

  private duplicateName(name: string) {
    return new ConflictException(`Ya existe un rol llamado "${name}"`);
  }
}
