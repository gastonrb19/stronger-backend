import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../common/database-errors.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { ListUsersDto } from './dto/list-users.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { User } from './entities/user.entity.js';
import type { UserResponse } from './interfaces/user.interface.js';
import { toUserResponse } from './user.mapper.js';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create(dto: CreateUserDto): Promise<UserResponse> {
    const passwordHash = await this.passwordHasher.hash(dto.password);
    let id: string;
    try {
      const saved = await this.users.save(
        this.users.create({
          roleId: dto.roleId,
          name: dto.name,
          email: dto.email,
          phone: dto.phone ?? null,
          passwordHash,
        }),
      );
      id = saved.id;
    } catch (error) {
      throw this.mapWriteError(error, dto);
    }
    return this.findOne(id);
  }

  async findAll(query: ListUsersDto): Promise<UserResponse[]> {
    const qb = this.users
      .createQueryBuilder('user')
      .innerJoinAndSelect('user.role', 'role')
      .orderBy('user.name', 'ASC')
      .addOrderBy('user.id', 'ASC');
    if (query.roleId !== undefined)
      qb.andWhere('user.roleId = :roleId', { roleId: query.roleId });
    if (query.active !== undefined)
      qb.andWhere('user.active = :active', { active: query.active });
    if (query.search !== undefined) {
      // % y _ del texto buscado se tratan como caracteres, no como comodines.
      const pattern = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('(user.name ILIKE :pattern OR user.email ILIKE :pattern)', {
        pattern,
      });
    }
    const users = await qb.getMany();
    return users.map(toUserResponse);
  }

  async findOne(id: string): Promise<UserResponse> {
    const user = await this.users.findOne({
      where: { id },
      relations: { role: true },
    });
    if (!user) throw this.notFound(id);
    return toUserResponse(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserResponse> {
    const { password, ...changes } = dto;
    const values: Partial<User> = { ...changes };
    if (password !== undefined)
      values.passwordHash = await this.passwordHasher.hash(password);
    try {
      const result = await this.users.update({ id }, values);
      if (!result.affected) throw this.notFound(id);
    } catch (error) {
      throw this.mapWriteError(error, dto);
    }
    return this.findOne(id);
  }

  /** Desactiva al usuario (no lo borra): conserva pagos, reservas y su ficha. */
  async deactivate(id: string): Promise<void> {
    const result = await this.users.update({ id }, { active: false });
    if (!result.affected) throw this.notFound(id);
  }

  private mapWriteError(
    error: unknown,
    dto: { email?: string; roleId?: number },
  ): unknown {
    if (isUniqueViolation(error)) {
      return new ConflictException(
        `Ya existe un usuario con el correo ${dto.email}`,
      );
    }
    if (isForeignKeyViolation(error)) {
      return new BadRequestException(`El rol ${dto.roleId} no existe`);
    }
    return error;
  }

  private notFound(id: string) {
    return new NotFoundException(`Usuario ${id} no encontrado`);
  }
}
