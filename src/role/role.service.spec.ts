import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { In, Not, QueryFailedError } from 'typeorm';
import { Role } from './entities/role.entity.js';
import { RoleService } from './role.service.js';

const pgError = (code: string) =>
  new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code }));

const role = (overrides: Partial<Role> = {}): Role => ({
  id: 3,
  name: 'coach',
  description: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
});

describe('RoleService', () => {
  let service: RoleService;
  const repo = {
    create: vi.fn((data: Partial<Role>) => data),
    save: vi.fn(),
    find: vi.fn(),
    findOneBy: vi.fn(),
    existsBy: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RoleService,
        { provide: getRepositoryToken(Role), useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(RoleService);
  });

  describe('create', () => {
    it('guarda y devuelve la respuesta sin exponer la entidad', async () => {
      repo.save.mockResolvedValue(role());
      await expect(service.create({ name: 'coach' })).resolves.toEqual({
        id: 3,
        name: 'coach',
        description: null,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      });
      expect(repo.create).toHaveBeenCalledWith({
        name: 'coach',
        description: null,
      });
    });

    it('responde 409 cuando el nombre ya existe', async () => {
      repo.save.mockRejectedValue(pgError('23505'));
      await expect(service.create({ name: 'coach' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('no oculta otros errores de base de datos', async () => {
      repo.save.mockRejectedValue(pgError('57014'));
      await expect(service.create({ name: 'coach' })).rejects.toBeInstanceOf(
        QueryFailedError,
      );
    });
  });

  it('findAll ordena por id', async () => {
    repo.find.mockResolvedValue([role({ id: 1, name: 'admin' }), role()]);
    const result = await service.findAll();
    expect(result.map((r) => r.name)).toEqual(['admin', 'coach']);
    expect(repo.find).toHaveBeenCalledWith({ order: { id: 'ASC' } });
  });

  it('findOne responde 404 si no existe', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('update', () => {
    it('sin cambio de nombre actualiza solo por id', async () => {
      repo.update.mockResolvedValue({ affected: 1 });
      repo.findOneBy.mockResolvedValue(role({ description: 'x' }));
      await service.update(3, { description: 'x' });
      expect(repo.update).toHaveBeenCalledWith({ id: 3 }, { description: 'x' });
    });

    it('al renombrar excluye los roles de sistema en el mismo UPDATE', async () => {
      repo.update.mockResolvedValue({ affected: 1 });
      repo.findOneBy.mockResolvedValue(role({ name: 'trainer' }));
      await service.update(3, { name: 'trainer' });
      expect(repo.update).toHaveBeenCalledWith(
        { id: 3, name: Not(In(['admin', 'student'])) },
        { name: 'trainer' },
      );
    });

    it('responde 409 al renombrar un rol de sistema', async () => {
      repo.update.mockResolvedValue({ affected: 0 });
      repo.existsBy.mockResolvedValue(true);
      await expect(service.update(1, { name: 'boss' })).rejects.toThrow(
        'Los roles de sistema no se pueden renombrar',
      );
    });

    it('responde 404 si el rol no existe', async () => {
      repo.update.mockResolvedValue({ affected: 0 });
      repo.existsBy.mockResolvedValue(false);
      await expect(
        service.update(99, { description: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('responde 409 si el nuevo nombre ya existe', async () => {
      repo.update.mockRejectedValue(pgError('23505'));
      await expect(service.update(3, { name: 'admin' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('borra un rol que no es de sistema', async () => {
      repo.delete.mockResolvedValue({ affected: 1 });
      await expect(service.remove(3)).resolves.toBeUndefined();
      expect(repo.delete).toHaveBeenCalledWith({
        id: 3,
        name: Not(In(['admin', 'student'])),
      });
    });

    it('responde 409 con un rol de sistema', async () => {
      repo.delete.mockResolvedValue({ affected: 0 });
      repo.existsBy.mockResolvedValue(true);
      await expect(service.remove(1)).rejects.toThrow(
        'Los roles de sistema no se pueden eliminar',
      );
    });

    it('responde 409 si el rol tiene usuarios (FK con ON DELETE RESTRICT)', async () => {
      repo.delete.mockRejectedValue(pgError('23001'));
      await expect(service.remove(3)).rejects.toThrow(
        'El rol tiene usuarios asignados',
      );
    });

    it('responde 404 si el rol no existe', async () => {
      repo.delete.mockResolvedValue({ affected: 0 });
      repo.existsBy.mockResolvedValue(false);
      await expect(service.remove(99)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
