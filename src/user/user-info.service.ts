import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isForeignKeyViolation } from '../common/database-errors.js';
import type { UpsertUserInfoDto } from './dto/upsert-user-info.dto.js';
import { UserInfo } from './entities/user-info.entity.js';
import { User } from './entities/user.entity.js';
import type { UserInfoResponse } from './interfaces/user.interface.js';
import { toUserInfoResponse } from './user.mapper.js';

@Injectable()
export class UserInfoService {
  constructor(
    @InjectRepository(UserInfo)
    private readonly infos: Repository<UserInfo>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  /** La ficha del usuario; con todos los campos en null si aún no se ha llenado. */
  async findOne(userId: string): Promise<UserInfoResponse> {
    const info = await this.infos.findOneBy({ userId });
    if (info) return toUserInfoResponse(userId, info);
    if (!(await this.users.existsBy({ id: userId })))
      throw this.notFound(userId);
    return toUserInfoResponse(userId, null);
  }

  /** Crea o reemplaza la ficha en un solo INSERT … ON CONFLICT (sin leer antes). */
  async upsert(
    userId: string,
    dto: UpsertUserInfoDto,
  ): Promise<UserInfoResponse> {
    try {
      await this.infos.upsert(
        {
          userId,
          heightCm: dto.heightCm ?? null,
          initialWeightKg: dto.initialWeightKg ?? null,
          initialFatPct: dto.initialFatPct ?? null,
          goal: dto.goal ?? null,
          level: dto.level ?? null,
          daysPerWeek: dto.daysPerWeek ?? null,
          joinedAt: dto.joinedAt ?? null,
        },
        ['userId'],
      );
    } catch (error) {
      // La FK a users decide si el usuario existe.
      if (isForeignKeyViolation(error)) throw this.notFound(userId);
      throw error;
    }
    return this.findOne(userId);
  }

  private notFound(userId: string) {
    return new NotFoundException(`Usuario ${userId} no encontrado`);
  }
}
