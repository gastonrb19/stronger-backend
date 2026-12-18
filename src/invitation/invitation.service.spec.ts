import {
  BadRequestException,
  ConflictException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { IsNull, QueryFailedError } from 'typeorm';
import { UserInfo } from '../user/entities/user-info.entity.js';
import { User } from '../user/entities/user.entity.js';
import { Invitation } from './entities/invitation.entity.js';
import { invitationStatus } from './invitation.mapper.js';
import {
  hashInvitationToken,
  InvitationService,
} from './invitation.service.js';

const TOKEN = 'a'.repeat(43);
const DAY = 24 * 60 * 60 * 1000;

const invitation = (overrides: Partial<Invitation> = {}): Invitation =>
  Object.assign(new Invitation(), {
    id: 'inv-1',
    tokenHash: hashInvitationToken(TOKEN),
    email: null,
    name: null,
    createdById: 'admin-1',
    expiresAt: new Date(Date.now() + DAY),
    usedAt: null,
    usedById: null,
    createdAt: new Date(),
    ...overrides,
  });

describe('invitationStatus', () => {
  it('pendiente, usada o vencida', () => {
    expect(invitationStatus(invitation())).toBe('pending');
    expect(invitationStatus(invitation({ usedAt: new Date() }))).toBe('used');
    expect(
      invitationStatus(invitation({ expiresAt: new Date(Date.now() - 1) })),
    ).toBe('expired');
    // Usada gana sobre vencida.
    expect(
      invitationStatus(
        invitation({ usedAt: new Date(), expiresAt: new Date(0) }),
      ),
    ).toBe('used');
  });
});

describe('InvitationService', () => {
  let service: InvitationService;
  const repo = {
    create: vi.fn((data: Partial<Invitation>) => data),
    save: vi.fn(async (data: Partial<Invitation>) => invitation(data)),
    findOneBy: vi.fn(),
    delete: vi.fn(),
    existsBy: vi.fn(),
  };
  const users = { findOneOrFail: vi.fn() };
  const manager = {
    query: vi.fn(),
    findOneBy: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
  };
  const db = {
    transaction: vi.fn(async (fn: (m: typeof manager) => unknown) =>
      fn(manager),
    ),
  };
  const tokens = {
    issue: vi.fn(async () => ({
      accessToken: 'a',
      expiresIn: 900,
      refreshToken: 'r',
    })),
  };
  const config = {
    get: vi.fn((key: string) =>
      key === 'APP_TZ' ? 'America/Santiago' : 'stronger://invite',
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        InvitationService,
        { provide: getRepositoryToken(Invitation), useValue: repo },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getDataSourceToken(), useValue: db },
        { provide: PasswordHasher, useValue: new PasswordHasher({ logN: 10 }) },
        { provide: TokenService, useValue: tokens },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = moduleRef.get(InvitationService);
  });

  describe('create', () => {
    it('guarda solo el hash y entrega el token y el enlace una vez (I2)', async () => {
      const result = await service.create({ email: 'ana@test.cl' }, 'admin-1');
      expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(result.url).toBe(`stronger://invite?token=${result.token}`);
      const saved = repo.create.mock.calls[0][0];
      expect(saved.tokenHash).toBe(hashInvitationToken(result.token));
      expect(saved).not.toHaveProperty('token');
      expect(saved).toMatchObject({
        email: 'ana@test.cl',
        name: null,
        createdById: 'admin-1',
      });
    });

    it('vence a los 7 días', async () => {
      const before = Date.now();
      await service.create({}, 'admin-1');
      const expiresAt: Date = repo.create.mock.calls[0][0].expiresAt;
      expect(expiresAt.getTime() - before).toBeGreaterThanOrEqual(
        7 * DAY - 1000,
      );
      expect(expiresAt.getTime() - before).toBeLessThanOrEqual(7 * DAY + 1000);
    });

    it('cada invitación tiene un token distinto', async () => {
      const a = await service.create({}, 'admin-1');
      const b = await service.create({}, 'admin-1');
      expect(a.token).not.toBe(b.token);
    });
  });

  describe('remove', () => {
    it('borra solo si no se usó', async () => {
      repo.delete.mockResolvedValue({ affected: 1 });
      await service.remove('inv-1');
      expect(repo.delete).toHaveBeenCalledWith({
        id: 'inv-1',
        usedAt: IsNull(),
      });
    });

    it('409 si ya se usó y 404 si no existe', async () => {
      repo.delete.mockResolvedValue({ affected: 0 });
      repo.existsBy.mockResolvedValue(true);
      await expect(service.remove('inv-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
      repo.existsBy.mockResolvedValue(false);
      await expect(service.remove('inv-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findByToken', () => {
    it('devuelve correo y nombre para prellenar (I4)', async () => {
      repo.findOneBy.mockResolvedValue(
        invitation({ email: 'ana@test.cl', name: 'Ana' }),
      );
      await expect(service.findByToken(TOKEN)).resolves.toMatchObject({
        email: 'ana@test.cl',
        name: 'Ana',
      });
      expect(repo.findOneBy).toHaveBeenCalledWith({
        tokenHash: hashInvitationToken(TOKEN),
      });
    });

    it('404 si no existe; 410 si se usó o venció', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(service.findByToken(TOKEN)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      repo.findOneBy.mockResolvedValue(invitation({ usedAt: new Date() }));
      await expect(service.findByToken(TOKEN)).rejects.toThrow('ya se usó');
      repo.findOneBy.mockResolvedValue(invitation({ expiresAt: new Date(0) }));
      await expect(service.findByToken(TOKEN)).rejects.toThrow('venció');
    });
  });

  describe('register', () => {
    const dto = {
      token: TOKEN,
      name: 'Ana Soto',
      email: 'ana@test.cl',
      password: 'clave-1234',
    };
    const claim = (rows: { id: string; email: string | null }[]) =>
      manager.query.mockResolvedValueOnce([rows, rows.length]);

    beforeEach(() => {
      users.findOneOrFail.mockResolvedValue(
        Object.assign(new User(), {
          id: 'u-1',
          name: 'Ana Soto',
          email: 'ana@test.cl',
          phone: null,
          active: true,
          role: { id: 2, name: 'student' },
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
    });

    it('crea el alumno, su ficha con la fecha de hoy y deja la sesión iniciada (I5, I6)', async () => {
      claim([{ id: 'inv-1', email: null }]);
      manager.query.mockResolvedValueOnce([{ id: 'u-1' }]);
      const result = await service.register(dto);

      const [insertSql, params] = manager.query.mock.calls[1];
      expect(insertSql).toContain("WHERE name = 'student'");
      expect(params[3]).toMatch(/^\$scrypt\$/);
      expect(manager.update).toHaveBeenCalledWith(
        Invitation,
        { id: 'inv-1' },
        { usedById: 'u-1' },
      );
      expect(manager.insert).toHaveBeenCalledWith(UserInfo, {
        userId: 'u-1',
        joinedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      });
      expect(result).toMatchObject({
        tokenType: 'Bearer',
        user: { id: 'u-1', role: { name: 'student' } },
      });
    });

    it('400 si la invitación es para otro correo (I7), sin crear el usuario', async () => {
      claim([{ id: 'inv-1', email: 'otra@test.cl' }]);
      await expect(service.register(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(manager.query).toHaveBeenCalledTimes(1);
      expect(tokens.issue).not.toHaveBeenCalled();
    });

    it('acepta el correo de la invitación', async () => {
      claim([{ id: 'inv-1', email: 'ana@test.cl' }]);
      manager.query.mockResolvedValueOnce([{ id: 'u-1' }]);
      await expect(service.register(dto)).resolves.toBeDefined();
    });

    it('410 si la invitación ya se usó, 404 si no existe', async () => {
      claim([]);
      manager.findOneBy.mockResolvedValueOnce(
        invitation({ usedAt: new Date() }),
      );
      await expect(service.register(dto)).rejects.toBeInstanceOf(GoneException);
      claim([]);
      manager.findOneBy.mockResolvedValueOnce(null);
      await expect(service.register(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('409 si el correo ya tiene cuenta', async () => {
      claim([{ id: 'inv-1', email: null }]);
      manager.query.mockRejectedValueOnce(
        new QueryFailedError(
          'SQL',
          [],
          Object.assign(new Error('pg'), { code: '23505' }),
        ),
      );
      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });
});
