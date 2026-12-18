import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { UserInfo } from './entities/user-info.entity.js';
import { User } from './entities/user.entity.js';
import { UserInfoService } from './user-info.service.js';

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

describe('UserInfoService', () => {
  let service: UserInfoService;
  const infos = { findOneBy: vi.fn(), upsert: vi.fn() };
  const users = { existsBy: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UserInfoService,
        { provide: getRepositoryToken(UserInfo), useValue: infos },
        { provide: getRepositoryToken(User), useValue: users },
      ],
    }).compile();
    service = moduleRef.get(UserInfoService);
  });

  describe('findOne', () => {
    it('devuelve una ficha vacía si el usuario existe y no tiene ficha', async () => {
      infos.findOneBy.mockResolvedValue(null);
      users.existsBy.mockResolvedValue(true);
      await expect(service.findOne(ID)).resolves.toMatchObject({
        userId: ID,
        heightCm: null,
        level: null,
        updatedAt: null,
      });
    });

    it('404 si el usuario no existe', async () => {
      infos.findOneBy.mockResolvedValue(null);
      users.existsBy.mockResolvedValue(false);
      await expect(service.findOne(ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('upsert', () => {
    it('reemplaza la ficha: lo omitido queda en null', async () => {
      infos.upsert.mockResolvedValue({});
      infos.findOneBy.mockResolvedValue(null);
      users.existsBy.mockResolvedValue(true);
      await service.upsert(ID, { heightCm: 165 });
      expect(infos.upsert).toHaveBeenCalledWith(
        {
          userId: ID,
          heightCm: 165,
          initialWeightKg: null,
          initialFatPct: null,
          goal: null,
          level: null,
          daysPerWeek: null,
          joinedAt: null,
        },
        ['userId'],
      );
    });

    it('404 si el usuario no existe (violación de FK)', async () => {
      infos.upsert.mockRejectedValue(
        new QueryFailedError(
          'SQL',
          [],
          Object.assign(new Error('pg'), { code: '23503' }),
        ),
      );
      await expect(service.upsert(ID, {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
