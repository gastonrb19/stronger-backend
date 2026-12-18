import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { loginResponseSchema } from '../src/auth/dto/auth-response.dto.js';
import {
  createdInvitationResponseSchema,
  invitationResponseSchema,
  publicInvitationResponseSchema,
} from '../src/invitation/dto/invitation-response.dto.js';
import { createUserAndLogin, resetUsers, type TestUser } from './utils/auth.js';
import { createTestApp } from './utils/create-test-app.js';

describe('Invitaciones (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let db: DataSource;
  let admin: TestUser;
  let student: TestUser;
  let counter = 0;

  const register = (token: string, overrides: Record<string, unknown> = {}) => {
    counter += 1;
    return http.post('/v1/auth/register').send({
      token,
      name: 'Alumna Nueva',
      email: `nueva-${counter}@test.cl`,
      password: 'clave-segura-1',
      ...overrides,
    });
  };

  const invite = async (body: Record<string, unknown> = {}) =>
    (await http.post('/v1/invitations').set(admin.auth).send(body).expect(201))
      .body as {
      id: string;
      token: string;
      url: string;
    };

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    db = app.get(DataSource);
    await resetUsers(app);
    admin = await createUserAndLogin(app, 'admin');
    student = await createUserAndLogin(app, 'student');
  });

  afterAll(async () => {
    await resetUsers(app);
    await app.close();
  });

  describe('gestión (admin)', () => {
    it('crea una invitación sin correo con enlace de un solo uso (I1–I3)', async () => {
      const res = await http
        .post('/v1/invitations')
        .set(admin.auth)
        .send({})
        .expect(201);
      expect(createdInvitationResponseSchema.safeParse(res.body).success).toBe(
        true,
      );
      expect(res.body).toMatchObject({ email: null, status: 'pending' });
      expect(res.body.url).toBe(`stronger://invite?token=${res.body.token}`);

      const days = (Date.parse(res.body.expiresAt) - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(6.99);
      expect(days).toBeLessThanOrEqual(7);

      // Solo se guarda el hash.
      const [row] = await db.query(
        'SELECT token_hash FROM invitations WHERE id = $1',
        [res.body.id],
      );
      expect(row.token_hash).not.toContain(res.body.token);
      expect(row.token_hash).toHaveLength(64);
    });

    it('lista las pendientes sin exponer el token', async () => {
      const created = await invite({ email: 'lista@test.cl', name: 'Lista' });
      const res = await http.get('/v1/invitations').set(admin.auth).expect(200);
      const found = res.body.find((i: { id: string }) => i.id === created.id);
      expect(invitationResponseSchema.safeParse(found).success).toBe(true);
      expect(found).not.toHaveProperty('token');
      expect(found).toMatchObject({
        email: 'lista@test.cl',
        name: 'Lista',
        status: 'pending',
      });
    });

    it('filtra por estado', async () => {
      const used = await invite();
      await register(used.token).expect(201);
      const expired = await invite();
      await db.query(
        `UPDATE invitations SET expires_at = now() - interval '1 second' WHERE id = $1`,
        [expired.id],
      );

      const ids = async (status: string) =>
        (
          await http
            .get(`/v1/invitations?status=${status}`)
            .set(admin.auth)
            .expect(200)
        ).body.map((i: { id: string }) => i.id);
      expect(await ids('used')).toContain(used.id);
      expect(await ids('pending')).not.toContain(used.id);
      expect(await ids('expired')).toContain(expired.id);
      expect(await ids('pending')).not.toContain(expired.id);
      expect(await ids('all')).toEqual(
        expect.arrayContaining([used.id, expired.id]),
      );
      await http.get('/v1/invitations?status=otra').set(admin.auth).expect(400);
    });

    it('anula una pendiente; una usada se conserva (409)', async () => {
      const pending = await invite();
      await http
        .delete(`/v1/invitations/${pending.id}`)
        .set(admin.auth)
        .expect(204);
      await http.get(`/v1/invitations/${pending.token}`).expect(404);
      await http
        .delete(`/v1/invitations/${pending.id}`)
        .set(admin.auth)
        .expect(404);

      const used = await invite();
      await register(used.token).expect(201);
      await http
        .delete(`/v1/invitations/${used.id}`)
        .set(admin.auth)
        .expect(409);
    });

    it('401 sin sesión y 403 para un alumno', async () => {
      await http.post('/v1/invitations').send({}).expect(401);
      await http.post('/v1/invitations').set(student.auth).send({}).expect(403);
      await http.get('/v1/invitations').set(student.auth).expect(403);
    });

    it('400 con datos inválidos', async () => {
      await http
        .post('/v1/invitations')
        .set(admin.auth)
        .send({ email: 'no-es-correo' })
        .expect(400);
      await http
        .post('/v1/invitations')
        .set(admin.auth)
        .send({ role: 'admin' })
        .expect(400);
      await http.delete('/v1/invitations/no-uuid').set(admin.auth).expect(400);
    });
  });

  describe('consulta pública del enlace (I4)', () => {
    it('devuelve el correo y el nombre para prellenar', async () => {
      const { token } = await invite({
        email: 'Prellenar@Test.cl',
        name: 'Ana Soto',
      });
      const res = await http.get(`/v1/invitations/${token}`).expect(200);
      expect(publicInvitationResponseSchema.safeParse(res.body).success).toBe(
        true,
      );
      expect(res.body).toMatchObject({
        email: 'prellenar@test.cl',
        name: 'Ana Soto',
      });
    });

    it('404 si no existe, 410 si venció o se usó, 400 si el token está mal formado', async () => {
      await http.get(`/v1/invitations/${'x'.repeat(43)}`).expect(404);
      await http.get('/v1/invitations/corto').expect(400);

      const expired = await invite();
      await db.query(
        `UPDATE invitations SET expires_at = now() WHERE id = $1`,
        [expired.id],
      );
      await http.get(`/v1/invitations/${expired.token}`).expect(410);

      const used = await invite();
      await register(used.token).expect(201);
      await http.get(`/v1/invitations/${used.token}`).expect(410);
    });
  });

  describe('registro', () => {
    it('crea el alumno, su ficha y deja la sesión iniciada (I5, I6)', async () => {
      const created = await invite();
      const res = await register(created.token, {
        email: 'Registro@Test.cl',
        phone: '+56 9 1234 5678',
      }).expect(201);
      expect(loginResponseSchema.safeParse(res.body).success).toBe(true);
      expect(res.body.user).toMatchObject({
        email: 'registro@test.cl',
        phone: '+56912345678',
        active: true,
        role: { name: 'student' },
      });

      // La sesión funciona y el usuario puede volver a entrar con su contraseña.
      await http
        .get('/v1/me')
        .set('Authorization', `Bearer ${res.body.accessToken}`)
        .expect(200);
      await http
        .post('/v1/auth/login')
        .send({ email: 'registro@test.cl', password: 'clave-segura-1' })
        .expect(200);

      const [info] = await db.query(
        `SELECT joined_at::text AS joined_at FROM user_info WHERE user_id = $1`,
        [res.body.user.id],
      );
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Santiago',
      }).format(new Date());
      expect(info.joined_at).toBe(today);

      const [inv] = await db.query(
        'SELECT used_at, used_by FROM invitations WHERE id = $1',
        [created.id],
      );
      expect(inv.used_at).not.toBeNull();
      expect(inv.used_by).toBe(res.body.user.id);
    });

    it('el enlace sirve una sola vez (410)', async () => {
      const { token } = await invite();
      await register(token).expect(201);
      await register(token).expect(410);
    });

    it('dos registros simultáneos con el mismo enlace: solo uno entra', async () => {
      const { token } = await invite();
      const results = await Promise.all([
        register(token),
        register(token),
        register(token),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 410, 410,
      ]);
    });

    it('rechaza un enlace vencido', async () => {
      const expired = await invite();
      await db.query(
        `UPDATE invitations SET expires_at = now() WHERE id = $1`,
        [expired.id],
      );
      await register(expired.token).expect(410);
    });

    it('con correo en la invitación, solo se acepta ese correo (I7)', async () => {
      const { token } = await invite({ email: 'ligada@test.cl' });
      const res = await register(token, { email: 'otra@test.cl' }).expect(400);
      expect(res.body.message).toContain('otro correo');
      // El intento fallido no gasta la invitación.
      await register(token, { email: 'LIGADA@test.cl' }).expect(201);
    });

    it('409 si el correo ya tiene cuenta, y la invitación sigue disponible', async () => {
      const { token } = await invite();
      await register(token, { email: student.email }).expect(409);
      await http.get(`/v1/invitations/${token}`).expect(200);
    });

    it('404 con un token que no existe', async () => {
      await register('y'.repeat(43)).expect(404);
    });

    it('400 con datos inválidos; no se puede elegir el rol', async () => {
      const { token } = await invite();
      await register(token, { password: 'corta' }).expect(400);
      await register(token, { roleId: 1 }).expect(400);
      await http.get(`/v1/invitations/${token}`).expect(200);
    });
  });
});

describe('Registro: límite por IP (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp({ ipThrottle: true });
  });

  afterAll(() => app.close());

  it('el 8º intento en un minuto responde 429', async () => {
    const http = request(app.getHttpServer());
    const body = {
      token: 'z'.repeat(43),
      name: 'X Y',
      email: 'z@test.cl',
      password: 'clave-segura-1',
    };
    for (let i = 0; i < 7; i++) {
      await http.post('/v1/auth/register').send(body).expect(404);
    }
    await http.post('/v1/auth/register').send(body).expect(429);
  });
});
