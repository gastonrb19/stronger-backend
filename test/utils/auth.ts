import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { DataSource } from 'typeorm';
import request from 'supertest';
import type { App } from 'supertest/types.js';

export interface TestUser {
  id: string;
  email: string;
  password: string;
  accessToken: string;
  refreshToken: string;
  /** Cabecera lista para `.set(auth)`. */
  auth: { Authorization: string };
}

let counter = 0;

/**
 * Crea un usuario directo en la base (sin pasar por la API) e inicia sesión
 * por la ruta real de login, así cada e2e prueba también el login.
 */
export async function createUserAndLogin(
  app: INestApplication<App>,
  role: 'admin' | 'student',
  overrides: { email?: string; password?: string; name?: string } = {},
): Promise<TestUser> {
  counter += 1;
  const email = overrides.email ?? `${role}-${Date.now()}-${counter}@test.cl`;
  const password = overrides.password ?? 'clave-de-prueba-1';
  const passwordHash = await app.get(PasswordHasher).hash(password);
  const [{ id }] = await app.get(DataSource).query<{ id: string }[]>(
    `INSERT INTO users (role_id, name, email, password_hash)
     SELECT id, $1, $2, $3 FROM roles WHERE name = $4 RETURNING id`,
    [overrides.name ?? `Usuario ${role}`, email, passwordHash, role],
  );
  const res = await request(app.getHttpServer())
    .post('/v1/auth/login')
    .send({ email, password })
    .expect(200);
  return {
    id,
    email,
    password,
    accessToken: res.body.accessToken,
    refreshToken: res.body.refreshToken,
    auth: { Authorization: `Bearer ${res.body.accessToken}` },
  };
}

/** Deja la base sin usuarios, invitaciones ni sesiones (los roles de sistema se conservan). */
export async function resetUsers(app: INestApplication<App>): Promise<void> {
  await app
    .get(DataSource)
    .query(
      'TRUNCATE users, invitations, refresh_tokens, refresh_token_families CASCADE',
    );
}
