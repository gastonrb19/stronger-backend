import type { INestApplication } from '@nestjs/common';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  loginResponseSchema,
  tokensResponseSchema,
} from '../src/auth/dto/auth-response.dto.js';
import { TypeOrmRefreshTokenStore } from '../src/auth/typeorm-refresh-token.store.js';
import { userResponseSchema } from '../src/user/dto/user-response.dto.js';
import { createUserAndLogin, resetUsers } from './utils/auth.js';
import { createTestApp } from './utils/create-test-app.js';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    await resetUsers(app);
  });

  afterAll(async () => {
    await resetUsers(app);
    await app.close();
  });

  describe('login', () => {
    it('devuelve tokens y el usuario con su rol', async () => {
      const student = await createUserAndLogin(app, 'student', {
        email: 'login@test.cl',
      });
      const res = await http
        .post('/v1/auth/login')
        .send({ email: ' LOGIN@test.cl ', password: student.password })
        .expect(200);
      expect(loginResponseSchema.safeParse(res.body).success).toBe(true);
      expect(res.body).toMatchObject({ tokenType: 'Bearer', expiresIn: 900 });
      expect(res.body.user).toMatchObject({
        id: student.id,
        role: { name: 'student' },
      });
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('correo inexistente y contraseña errónea responden igual (A1)', async () => {
      const student = await createUserAndLogin(app, 'student');
      const wrong = await http
        .post('/v1/auth/login')
        .send({ email: student.email, password: 'no-es-la-clave' })
        .expect(401);
      const unknown = await http
        .post('/v1/auth/login')
        .send({ email: 'nadie@test.cl', password: 'no-es-la-clave' })
        .expect(401);
      expect(wrong.body).toEqual(unknown.body);
      expect(wrong.body.message).toBe('Correo o contraseña incorrectos');
    });

    it('400 con datos inválidos', async () => {
      await http.post('/v1/auth/login').send({ email: 'x' }).expect(400);
    });

    it('bloquea el correo tras 7 intentos fallidos (A2)', async () => {
      const student = await createUserAndLogin(app, 'student');
      for (let i = 0; i < 7; i++) {
        await http
          .post('/v1/auth/login')
          .send({ email: student.email, password: 'mala' })
          .expect(401);
      }
      // Incluso con la contraseña correcta, hasta que pase la ventana.
      await http
        .post('/v1/auth/login')
        .send({ email: student.email, password: student.password })
        .expect(429);
    });
  });

  describe('refresh y logout', () => {
    it('rota el token; reutilizar uno usado cierra la sesión del dispositivo (A4)', async () => {
      const student = await createUserAndLogin(app, 'student');
      const first = await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: student.refreshToken })
        .expect(200);
      expect(tokensResponseSchema.safeParse(first.body).success).toBe(true);
      expect(first.body.refreshToken).not.toBe(student.refreshToken);

      // Reutilizar el token ya gastado: 401 y la familia queda revocada…
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: student.refreshToken })
        .expect(401);
      // …así que el token nuevo de la misma sesión tampoco sirve.
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: first.body.refreshToken })
        .expect(401);
    });

    it('el accessToken renovado da acceso', async () => {
      const student = await createUserAndLogin(app, 'student');
      const res = await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: student.refreshToken });
      await http
        .get('/v1/me')
        .set({ Authorization: `Bearer ${res.body.accessToken}` })
        .expect(200);
    });

    it('logout revoca el token; con uno inventado también responde 204', async () => {
      const student = await createUserAndLogin(app, 'student');
      await http
        .post('/v1/auth/logout')
        .send({ refreshToken: student.refreshToken })
        .expect(204);
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: student.refreshToken })
        .expect(401);
      await http
        .post('/v1/auth/logout')
        .send({ refreshToken: 'inventado' })
        .expect(204);
    });

    it('401 con un token basura', async () => {
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: 'basura' })
        .expect(401);
      await http
        .get('/v1/me')
        .set({ Authorization: 'Bearer basura' })
        .expect(401);
    });
  });

  describe('/me', () => {
    it('cualquier usuario ve y edita su perfil (nombre y teléfono)', async () => {
      const student = await createUserAndLogin(app, 'student');
      const me = await http.get('/v1/me').set(student.auth).expect(200);
      expect(userResponseSchema.safeParse(me.body).success).toBe(true);
      expect(me.body.id).toBe(student.id);

      const updated = await http
        .patch('/v1/me')
        .set(student.auth)
        .send({ name: 'Nombre Nuevo', phone: '+56 9 8765 4321' })
        .expect(200);
      expect(updated.body).toMatchObject({
        name: 'Nombre Nuevo',
        phone: '+56987654321',
      });
    });

    it('no permite cambiar correo, rol ni estado (A6)', async () => {
      const student = await createUserAndLogin(app, 'student');
      for (const body of [
        { email: 'otro@test.cl' },
        { roleId: 1 },
        { active: false },
      ]) {
        await http.patch('/v1/me').set(student.auth).send(body).expect(400);
      }
    });

    it('401 sin sesión', async () => {
      await http.get('/v1/me').expect(401);
    });

    it('cambiar la contraseña exige la actual y cierra las demás sesiones (A7)', async () => {
      const student = await createUserAndLogin(app, 'student');
      const otherDevice = await http
        .post('/v1/auth/login')
        .send({ email: student.email, password: student.password })
        .expect(200);

      await http
        .post('/v1/me/password')
        .set(student.auth)
        .send({ currentPassword: 'equivocada', newPassword: 'nueva-clave-1' })
        .expect(400);

      const changed = await http
        .post('/v1/me/password')
        .set(student.auth)
        .send({
          currentPassword: student.password,
          newPassword: 'nueva-clave-1',
        })
        .expect(200);
      expect(tokensResponseSchema.safeParse(changed.body).success).toBe(true);

      // Las sesiones anteriores (este y otro dispositivo) ya no renuevan…
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: student.refreshToken })
        .expect(401);
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: otherDevice.body.refreshToken })
        .expect(401);
      // …la nueva sí, y la contraseña vieja ya no entra.
      await http
        .post('/v1/auth/refresh')
        .send({ refreshToken: changed.body.refreshToken })
        .expect(200);
      await http
        .post('/v1/auth/login')
        .send({ email: student.email, password: student.password })
        .expect(401);
      await http
        .post('/v1/auth/login')
        .send({ email: student.email, password: 'nueva-clave-1' })
        .expect(200);
    });
  });

  describe('almacén de refresh tokens en Postgres', () => {
    // El contrato oficial de @nestjs/authentication: concurrencia, reutilización, revocación.
    const cases = authenticationStoreContract(
      () => ({ refreshTokens: app.get(TypeOrmRefreshTokenStore) }),
      {
        contracts: ['refreshTokens'],
      },
    );
    for (const c of cases) it(c.name, () => c.run());
  });
});

describe('Límite de intentos por IP (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp({ ipThrottle: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('7 intentos de login por minuto por IP; el 8º responde 429 (A2)', async () => {
    const http = request(app.getHttpServer());
    for (let i = 0; i < 7; i++) {
      await http
        .post('/v1/auth/login')
        .send({ email: `ip-${i}@test.cl`, password: 'mala' })
        .expect(401);
    }
    const blocked = await http
      .post('/v1/auth/login')
      .send({ email: 'ip-8@test.cl', password: 'mala' })
      .expect(429);
    expect(blocked.body.message).toContain('Demasiados intentos');
    // Las rutas sin límite siguen respondiendo.
    await http.get('/v1').expect(200);
  });
});
