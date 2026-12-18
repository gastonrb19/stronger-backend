import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { DataSource, EntityManager, Repository } from 'typeorm';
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
    private readonly tokens: TokenService,
    @InjectDataSource() private readonly db: DataSource,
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
    await this.write(id, values);
    // Si el admin cambia la contraseña, se cierran las sesiones del usuario.
    if (password !== undefined) await this.tokens.revokeAll(id);
    return this.findOne(id);
  }

  /** Desactiva al usuario (no lo borra) y cierra sus sesiones. */
  async deactivate(id: string): Promise<void> {
    await this.write(id, { active: false });
    await this.tokens.revokeAll(id);
  }

  private async write(id: string, values: Partial<User>): Promise<void> {
    // Solo un cambio de rol o una desactivación pueden dejar al gimnasio sin admin.
    const mayRemoveAdmin =
      values.active === false || values.roleId !== undefined;
    let affected: number;
    try {
      affected = mayRemoveAdmin
        ? await this.db.transaction((manager) =>
            this.updateKeepingAnAdmin(manager, id, values),
          )
        : ((await this.users.update({ id }, values)).affected ?? 0);
    } catch (error) {
      throw this.mapWriteError(error, values);
    }
    if (!affected) throw this.notFound(id);
  }

  /**
   * Regla U9: el último admin activo no se puede desactivar ni cambiar de rol.
   * Bloquea las filas de los admins activos (FOR UPDATE), así dos cambios
   * simultáneos sobre admins distintos no pueden dejar cero.
   */
  private async updateKeepingAnAdmin(
    manager: EntityManager,
    id: string,
    values: Partial<User>,
  ): Promise<number> {
    const admins = await manager.query<{ id: string; role_id: number }[]>(
      `SELECT u.id, u.role_id FROM users u JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'admin' AND u.active FOR UPDATE OF u`,
    );
    const target = admins.find((admin) => admin.id === id);
    if (target && admins.length === 1) {
      const staysAdmin =
        values.active !== false &&
        (values.roleId === undefined || values.roleId === target.role_id);
      if (!staysAdmin) {
        throw new ConflictException(
          'No se puede desactivar ni quitar el rol al último admin activo',
        );
      }
    }
    const result = await manager.getRepository(User).update({ id }, values);
    return result.affected ?? 0;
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
