import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity.js';
import { AuthService } from './auth.service.js';
import { CredentialsService } from './credentials.service.js';
import { LoginAttemptsService } from './login-attempts.service.js';

const pair = { accessToken: 'a', expiresIn: 900, refreshToken: 'r' };

const user: User = Object.assign(new User(), {
  id: 'u1',
  name: 'Camila',
  email: 'a@test.cl',
  phone: null,
  active: true,
  roleId: 2,
  role: { id: 2, name: 'student' },
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('AuthService', () => {
  let service: AuthService;
  const hasher = new PasswordHasher({ logN: 10 });
  const credentials = { verify: vi.fn() };
  const attempts = {
    assertAllowed: vi.fn(),
    recordFailure: vi.fn(),
    recordSuccess: vi.fn(),
  };
  const tokens = {
    issue: vi.fn(),
    refresh: vi.fn(),
    revoke: vi.fn(),
    revokeAll: vi.fn(),
  };
  const users = { update: vi.fn(), existsBy: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    tokens.issue.mockResolvedValue(pair);
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: CredentialsService, useValue: credentials },
        { provide: LoginAttemptsService, useValue: attempts },
        { provide: TokenService, useValue: tokens },
        { provide: PasswordHasher, useValue: hasher },
        { provide: getRepositoryToken(User), useValue: users },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  describe('login', () => {
    it('emite tokens y reinicia los intentos', async () => {
      credentials.verify.mockResolvedValue(user);
      const result = await service.login({ email: 'a@test.cl', password: 'x' });
      expect(result).toMatchObject({
        tokenType: 'Bearer',
        ...pair,
        user: { id: 'u1' },
      });
      expect(attempts.recordSuccess).toHaveBeenCalledWith('a@test.cl');
      expect(tokens.issue).toHaveBeenCalledWith('u1', { method: 'password' });
    });

    it('401 y cuenta el intento fallido', async () => {
      credentials.verify.mockResolvedValue(null);
      await expect(
        service.login({ email: 'a@test.cl', password: 'x' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(attempts.recordFailure).toHaveBeenCalledWith('a@test.cl');
      expect(tokens.issue).not.toHaveBeenCalled();
    });

    it('si el correo está bloqueado no verifica la contraseña', async () => {
      attempts.assertAllowed.mockImplementationOnce(() => {
        throw new Error('429');
      });
      await expect(
        service.login({ email: 'a@test.cl', password: 'x' }),
      ).rejects.toThrow('429');
      expect(credentials.verify).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('rechaza la renovación de un usuario desactivado', async () => {
      tokens.refresh.mockImplementation(async (_token, { claims }) => {
        await claims({}, 'u1');
        return pair;
      });
      users.existsBy.mockResolvedValue(false);
      await expect(service.refresh('r')).rejects.toThrow('Sesión no válida');
      users.existsBy.mockResolvedValue(true);
      await expect(service.refresh('r')).resolves.toMatchObject({
        tokenType: 'Bearer',
      });
    });
  });

  describe('changePassword (A7)', () => {
    it('400 si la contraseña actual no coincide', async () => {
      const current = Object.assign(new User(), user, {
        passwordHash: await hasher.hash('actual-123'),
      });
      await expect(
        service.changePassword(current, {
          currentPassword: 'otra',
          newPassword: 'nueva-1234',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(users.update).not.toHaveBeenCalled();
    });

    it('guarda el nuevo hash, cierra todas las sesiones y emite tokens nuevos', async () => {
      const current = Object.assign(new User(), user, {
        passwordHash: await hasher.hash('actual-123'),
      });
      const result = await service.changePassword(current, {
        currentPassword: 'actual-123',
        newPassword: 'nueva-1234',
      });
      const [, values] = users.update.mock.calls[0];
      await expect(
        hasher.verify('nueva-1234', values.passwordHash),
      ).resolves.toBe(true);
      expect(tokens.revokeAll).toHaveBeenCalledWith('u1');
      expect(tokens.revokeAll.mock.invocationCallOrder[0]).toBeLessThan(
        tokens.issue.mock.invocationCallOrder[0],
      );
      expect(result).toMatchObject({ tokenType: 'Bearer', ...pair });
    });
  });
});
