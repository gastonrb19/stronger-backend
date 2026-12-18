import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity.js';
import { CredentialsService } from './credentials.service.js';

describe('CredentialsService (A1)', () => {
  let service: CredentialsService;
  const hasher = new PasswordHasher({ logN: 10 });
  const repo = { findOne: vi.fn(), update: vi.fn() };
  let stored: Partial<User>;

  beforeEach(async () => {
    vi.clearAllMocks();
    stored = {
      id: 'u1',
      email: 'a@test.cl',
      active: true,
      passwordHash: await hasher.hash('clave-1234'),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        CredentialsService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: PasswordHasher, useValue: hasher },
      ],
    }).compile();
    service = moduleRef.get(CredentialsService);
  });

  it('devuelve el usuario con la contraseña correcta', async () => {
    repo.findOne.mockResolvedValue(stored);
    await expect(service.verify('a@test.cl', 'clave-1234')).resolves.toBe(
      stored,
    );
  });

  it('null con la contraseña errónea', async () => {
    repo.findOne.mockResolvedValue(stored);
    await expect(service.verify('a@test.cl', 'otra')).resolves.toBeNull();
  });

  it('con un correo inexistente igual verifica un hash (mismo tiempo)', async () => {
    repo.findOne.mockResolvedValue(null);
    const verify = vi.spyOn(hasher, 'verify');
    await expect(
      service.verify('nadie@test.cl', 'clave-1234'),
    ).resolves.toBeNull();
    expect(verify).toHaveBeenCalledWith('clave-1234', undefined);
  });

  it('null si el usuario está desactivado, aunque la contraseña sea correcta', async () => {
    repo.findOne.mockResolvedValue({ ...stored, active: false });
    await expect(service.verify('a@test.cl', 'clave-1234')).resolves.toBeNull();
  });

  it('rehace el hash si se guardó con parámetros más débiles', async () => {
    const weak = new PasswordHasher({ logN: 10 });
    const strong = new PasswordHasher({ logN: 11 });
    const moduleRef = await Test.createTestingModule({
      providers: [
        CredentialsService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: PasswordHasher, useValue: strong },
      ],
    }).compile();
    repo.findOne.mockResolvedValue({
      ...stored,
      passwordHash: await weak.hash('clave-1234'),
    });
    await moduleRef.get(CredentialsService).verify('a@test.cl', 'clave-1234');
    expect(repo.update).toHaveBeenCalledWith(
      { id: 'u1' },
      { passwordHash: expect.stringContaining('ln=11') },
    );
  });
});
