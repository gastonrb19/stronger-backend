import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { User } from './entities/user.entity.js';
import { UserService } from './user.service.js';

const pgError = (code: string) =>
  new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code }));

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

const user = (overrides: Partial<User> = {}): User => ({
  id: ID,
  roleId: 2,
  role: {
    id: 2,
    name: 'student',
    description: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  name: 'Camila Rojas',
  email: 'camila@correo.cl',
  phone: null,
  passwordHash: '$scrypt$secreto',
  active: true,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
});

describe('UserService', () => {
  let service: UserService;
  const hasher = new PasswordHasher({ logN: 10 });
  const repo = {
    create: vi.fn((data: Partial<User>) => data),
    save: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    createQueryBuilder: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: PasswordHasher, useValue: hasher },
      ],
    }).compile();
    service = moduleRef.get(UserService);
  });

  describe('create', () => {
    const dto = {
      roleId: 2,
      name: 'Camila Rojas',
      email: 'camila@correo.cl',
      password: 'secreta123',
    };

    it('guarda el hash (no la contraseña) y no lo devuelve', async () => {
      repo.save.mockResolvedValue({ id: ID });
      repo.findOne.mockResolvedValue(user());
      const result = await service.create(dto);

      const saved = repo.create.mock.calls[0][0];
      expect(saved).not.toHaveProperty('password');
      expect(saved.passwordHash).toMatch(/^\$scrypt\$/);
      await expect(
        hasher.verify('secreta123', saved.passwordHash),
      ).resolves.toBe(true);
      expect(saved.phone).toBeNull();

      expect(result).not.toHaveProperty('passwordHash');
      expect(result.role).toEqual({ id: 2, name: 'student' });
    });

    it('409 si el correo ya existe', async () => {
      repo.save.mockRejectedValue(pgError('23505'));
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('400 si el rol no existe', async () => {
      repo.save.mockRejectedValue(pgError('23503'));
      await expect(service.create(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  it('findOne responde 404 si no existe', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('findAll', () => {
    const qb = {
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      addOrderBy: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue([]),
    };

    beforeEach(() => repo.createQueryBuilder.mockReturnValue(qb));

    it('sin filtros no agrega condiciones', async () => {
      await service.findAll({});
      expect(qb.andWhere).not.toHaveBeenCalled();
    });

    it('escapa los comodines de la búsqueda', async () => {
      await service.findAll({ search: '50%_x' });
      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('ILIKE'),
        {
          pattern: '%50\\%\\_x%',
        },
      );
    });
  });

  describe('update', () => {
    it('reemplaza la contraseña por su hash', async () => {
      repo.update.mockResolvedValue({ affected: 1 });
      repo.findOne.mockResolvedValue(user());
      await service.update(ID, { password: 'nueva12345', name: 'Cami' });
      const [, values] = repo.update.mock.calls[0];
      expect(values).not.toHaveProperty('password');
      expect(values.name).toBe('Cami');
      await expect(
        hasher.verify('nueva12345', values.passwordHash),
      ).resolves.toBe(true);
    });

    it('404 si no existe', async () => {
      repo.update.mockResolvedValue({ affected: 0 });
      await expect(service.update(ID, { name: 'X Y' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('409 si el correo ya existe', async () => {
      repo.update.mockRejectedValue(pgError('23505'));
      await expect(
        service.update(ID, { email: 'otro@correo.cl' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('deactivate', () => {
    it('marca active=false sin borrar', async () => {
      repo.update.mockResolvedValue({ affected: 1 });
      await service.deactivate(ID);
      expect(repo.update).toHaveBeenCalledWith({ id: ID }, { active: false });
    });

    it('404 si no existe', async () => {
      repo.update.mockResolvedValue({ affected: 0 });
      await expect(service.deactivate(ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
