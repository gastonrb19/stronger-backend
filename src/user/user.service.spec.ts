import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { User } from './entities/user.entity.js';
import { UserService } from './user.service.js';

const pgError = (code: string) =>
  new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code }));

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const OTHER = '9b2c1d7e-1111-4c2a-8d3e-000000000002';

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
  const tokens = { revokeAll: vi.fn() };
  // Transacción simulada: `admins` es lo que devuelve el SELECT … FOR UPDATE.
  let admins: { id: string; role_id: number }[] = [];
  const txRepo = { update: vi.fn() };
  const manager = {
    query: vi.fn(async () => admins),
    getRepository: vi.fn(() => txRepo),
  };
  const dataSource = {
    transaction: vi.fn(async (fn: (m: typeof manager) => unknown) =>
      fn(manager),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    admins = [];
    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: getDataSourceToken(), useValue: dataSource },
        { provide: PasswordHasher, useValue: hasher },
        { provide: TokenService, useValue: tokens },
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
    it('nombre o teléfono: UPDATE directo, sin transacción', async () => {
      repo.update.mockResolvedValue({ affected: 1 });
      repo.findOne.mockResolvedValue(user());
      await service.update(ID, { name: 'Cami Rojas' });
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(tokens.revokeAll).not.toHaveBeenCalled();
    });

    it('reemplaza la contraseña por su hash y cierra las sesiones del usuario', async () => {
      repo.update.mockResolvedValue({ affected: 1 });
      repo.findOne.mockResolvedValue(user());
      await service.update(ID, { password: 'nueva12345' });
      const [, values] = repo.update.mock.calls[0];
      expect(values).not.toHaveProperty('password');
      await expect(
        hasher.verify('nueva12345', values.passwordHash),
      ).resolves.toBe(true);
      expect(tokens.revokeAll).toHaveBeenCalledWith(ID);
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

  describe('último admin activo (U9)', () => {
    it('409 al quitarle el rol al único admin', async () => {
      admins = [{ id: ID, role_id: 1 }];
      await expect(service.update(ID, { roleId: 2 })).rejects.toThrow(
        'último admin activo',
      );
      expect(txRepo.update).not.toHaveBeenCalled();
    });

    it('409 al desactivar al único admin', async () => {
      admins = [{ id: ID, role_id: 1 }];
      await expect(service.deactivate(ID)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(tokens.revokeAll).not.toHaveBeenCalled();
    });

    it('permite dejar al único admin con su mismo rol', async () => {
      admins = [{ id: ID, role_id: 1 }];
      txRepo.update.mockResolvedValue({ affected: 1 });
      repo.findOne.mockResolvedValue(user());
      await expect(service.update(ID, { roleId: 1 })).resolves.toBeDefined();
    });

    it('permite desactivar a un admin si queda otro', async () => {
      admins = [
        { id: ID, role_id: 1 },
        { id: OTHER, role_id: 1 },
      ];
      txRepo.update.mockResolvedValue({ affected: 1 });
      await service.deactivate(ID);
      expect(txRepo.update).toHaveBeenCalledWith({ id: ID }, { active: false });
      expect(tokens.revokeAll).toHaveBeenCalledWith(ID);
    });

    it('desactivar a un alumno no depende de los admins', async () => {
      admins = [{ id: OTHER, role_id: 1 }];
      txRepo.update.mockResolvedValue({ affected: 1 });
      await expect(service.deactivate(ID)).resolves.toBeUndefined();
    });

    it('404 si el usuario no existe', async () => {
      admins = [{ id: OTHER, role_id: 1 }];
      txRepo.update.mockResolvedValue({ affected: 0 });
      await expect(service.deactivate(ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
