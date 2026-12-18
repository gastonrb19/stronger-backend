import { ConflictException, type INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { DataSource } from 'typeorm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { z } from 'zod';
import { userInfoResponseSchema } from '../src/user/dto/user-info-response.dto.js';
import { userResponseSchema } from '../src/user/dto/user-response.dto.js';
import { UserService } from '../src/user/user.service.js';
import { createUserAndLogin, resetUsers, type TestUser } from './utils/auth.js';
import { createTestApp } from './utils/create-test-app.js';

describe('Usuarios (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let studentRoleId: number;
  let adminRoleId: number;
  let admin: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    await resetUsers(app);
    admin = await createUserAndLogin(app, 'admin');
    const roles = await http.get('/v1/roles').set(admin.auth).expect(200);
    studentRoleId = roles.body.find(
      (r: { name: string }) => r.name === 'student',
    ).id;
    adminRoleId = roles.body.find(
      (r: { name: string }) => r.name === 'admin',
    ).id;
  });

  afterAll(async () => {
    // Deja la base como la encontró para los demás archivos e2e.
    const db = app.get(DataSource);
    await resetUsers(app);
    await db.query(`DELETE FROM roles WHERE name = 'coach_users_e2e'`);
    await app.close();
  });

  const newUser = (email: string) => ({
    roleId: studentRoleId,
    name: 'Camila Rojas',
    email,
    phone: '+56 9 1234 5678',
    password: 'secreta123',
  });

  it('CRUD completo: crear, leer, listar, modificar y desactivar', async () => {
    const created = await http
      .post('/v1/users')
      .set(admin.auth)
      .send(newUser('Camila@Correo.cl'))
      .expect(201);
    expect(userResponseSchema.safeParse(created.body).success).toBe(true);
    expect(created.body).toMatchObject({
      email: 'camila@correo.cl',
      phone: '+56912345678',
      active: true,
      role: { id: studentRoleId, name: 'student' },
    });
    expect(created.body).not.toHaveProperty('passwordHash');
    expect(created.body).not.toHaveProperty('password');
    const id = created.body.id as string;

    await http.get(`/v1/users/${id}`).set(admin.auth).expect(200);

    const list = await http
      .get('/v1/users')
      .set(admin.auth)
      .query({ search: 'cami' })
      .expect(200);
    expect(z.array(userResponseSchema).safeParse(list.body).success).toBe(true);
    expect(list.body.map((u: { id: string }) => u.id)).toContain(id);

    const updated = await http
      .patch(`/v1/users/${id}`)
      .set(admin.auth)
      .send({ name: 'Camila R.', phone: null })
      .expect(200);
    expect(updated.body).toMatchObject({ name: 'Camila R.', phone: null });

    await http.delete(`/v1/users/${id}`).set(admin.auth).expect(204);
    const deactivated = await http
      .get(`/v1/users/${id}`)
      .set(admin.auth)
      .expect(200);
    expect(deactivated.body.active).toBe(false);

    const inactive = await http
      .get('/v1/users')
      .set(admin.auth)
      .query({ active: 'false' })
      .expect(200);
    expect(inactive.body.map((u: { id: string }) => u.id)).toContain(id);
    const active = await http
      .get('/v1/users')
      .set(admin.auth)
      .query({ active: 'true' })
      .expect(200);
    expect(active.body.map((u: { id: string }) => u.id)).not.toContain(id);

    await http
      .patch(`/v1/users/${id}`)
      .set(admin.auth)
      .send({ active: true })
      .expect(200);
  });

  it('guarda la contraseña con hash y la reemplaza en PATCH', async () => {
    const { body } = await http
      .post('/v1/users')
      .set(admin.auth)
      .send(newUser('hash@correo.cl'))
      .expect(201);
    const hasher = app.get(PasswordHasher);
    const hashOf = async () => {
      const [row] = await app
        .get(DataSource)
        .query<{ password_hash: string }[]>(
          'SELECT password_hash FROM users WHERE id = $1',
          [body.id],
        );
      return row.password_hash;
    };

    expect(await hashOf()).not.toContain('secreta123');
    expect(await hasher.verify('secreta123', await hashOf())).toBe(true);

    await http
      .patch(`/v1/users/${body.id}`)
      .set(admin.auth)
      .send({ password: 'otraClave99' })
      .expect(200);
    expect(await hasher.verify('otraClave99', await hashOf())).toBe(true);
    expect(await hasher.verify('secreta123', await hashOf())).toBe(false);
  });

  it('409 con un correo repetido, sin importar mayúsculas', async () => {
    await http
      .post('/v1/users')
      .set(admin.auth)
      .send(newUser('dup@correo.cl'))
      .expect(201);
    await http
      .post('/v1/users')
      .set(admin.auth)
      .send(newUser('DUP@correo.cl'))
      .expect(409);
  });

  it('400 con un rol inexistente o datos inválidos', async () => {
    await http
      .post('/v1/users')
      .set(admin.auth)
      .send({ ...newUser('rol@correo.cl'), roleId: 999 })
      .expect(400);
    await http
      .post('/v1/users')
      .set(admin.auth)
      .send({ ...newUser('corta@correo.cl'), password: '123' })
      .expect(400);
    await http.get('/v1/users/no-es-uuid').set(admin.auth).expect(400);
    await http
      .get('/v1/users')
      .set(admin.auth)
      .query({ active: 'quizas' })
      .expect(400);
  });

  it('404 con un usuario inexistente', async () => {
    const missing = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
    await http.get(`/v1/users/${missing}`).set(admin.auth).expect(404);
    await http
      .patch(`/v1/users/${missing}`)
      .set(admin.auth)
      .send({ name: 'Nadie Aquí' })
      .expect(404);
    await http.delete(`/v1/users/${missing}`).set(admin.auth).expect(404);
    await http.get(`/v1/users/${missing}/info`).set(admin.auth).expect(404);
    await http
      .put(`/v1/users/${missing}/info`)
      .set(admin.auth)
      .send({})
      .expect(404);
  });

  it('ficha del alumno: vacía, guardar y reemplazar', async () => {
    const { body } = await http
      .post('/v1/users')
      .set(admin.auth)
      .send(newUser('ficha@correo.cl'))
      .expect(201);
    const url = `/v1/users/${body.id}/info`;

    const empty = await http.get(url).set(admin.auth).expect(200);
    expect(empty.body).toMatchObject({
      userId: body.id,
      heightCm: null,
      updatedAt: null,
    });

    const info = {
      heightCm: 165,
      initialWeightKg: 68.4,
      initialFatPct: 29,
      goal: 'Hipertrofia',
      level: 'intermediate',
      daysPerWeek: 3,
      joinedAt: '2026-03-01',
    };
    const saved = await http.put(url).set(admin.auth).send(info).expect(200);
    expect(userInfoResponseSchema.safeParse(saved.body).success).toBe(true);
    // Los numeric de Postgres vuelven como número, no como texto.
    expect(saved.body).toMatchObject(info);

    const replaced = await http
      .put(url)
      .set(admin.auth)
      .send({ heightCm: 166 })
      .expect(200);
    expect(replaced.body).toMatchObject({
      heightCm: 166,
      goal: null,
      level: null,
    });

    await http.put(url).set(admin.auth).send({ level: 'experto' }).expect(400);
  });

  it('un rol con usuarios no se puede borrar', async () => {
    const role = await http
      .post('/v1/roles')
      .set(admin.auth)
      .send({ name: 'coach_users_e2e' })
      .expect(201);
    await http
      .post('/v1/users')
      .set(admin.auth)
      .send({ ...newUser('coach@correo.cl'), roleId: role.body.id })
      .expect(201);
    await http.delete(`/v1/roles/${role.body.id}`).set(admin.auth).expect(409);
  });

  it('401 sin sesión y 403 para un alumno', async () => {
    await http.get('/v1/users').expect(401);
    const student = await createUserAndLogin(app, 'student');
    await http.get('/v1/users').set(student.auth).expect(403);
    await http
      .get(`/v1/users/${student.id}/info`)
      .set(student.auth)
      .expect(403);
  });

  it('cambiar la contraseña de un usuario cierra sus sesiones', async () => {
    const student = await createUserAndLogin(app, 'student');
    await http
      .patch(`/v1/users/${student.id}`)
      .set(admin.auth)
      .send({ password: 'nueva-clave-1' })
      .expect(200);
    await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: student.refreshToken })
      .expect(401);
  });

  it('desactivar a un usuario lo deja fuera de inmediato', async () => {
    const student = await createUserAndLogin(app, 'student');
    await http.get('/v1/me').set(student.auth).expect(200);
    await http.delete(`/v1/users/${student.id}`).set(admin.auth).expect(204);
    await http.get('/v1/me').set(student.auth).expect(401);
    await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: student.refreshToken })
      .expect(401);
    await http
      .post('/v1/auth/login')
      .send({ email: student.email, password: student.password })
      .expect(401);
  });

  describe('último admin activo (U9)', () => {
    it('no se puede desactivar ni quitarle el rol', async () => {
      await resetUsers(app);
      admin = await createUserAndLogin(app, 'admin');
      await http.delete(`/v1/users/${admin.id}`).set(admin.auth).expect(409);
      await http
        .patch(`/v1/users/${admin.id}`)
        .set(admin.auth)
        .send({ roleId: studentRoleId })
        .expect(409);
      await http
        .patch(`/v1/users/${admin.id}`)
        .set(admin.auth)
        .send({ active: false })
        .expect(409);
      // Mantener el rol de admin sí está permitido.
      await http
        .patch(`/v1/users/${admin.id}`)
        .set(admin.auth)
        .send({ roleId: adminRoleId })
        .expect(200);
    });

    it('con dos admins, uno puede desactivar al otro, pero no al último', async () => {
      const second = await createUserAndLogin(app, 'admin');
      await http.delete(`/v1/users/${second.id}`).set(admin.auth).expect(204);
      await http.delete(`/v1/users/${admin.id}`).set(admin.auth).expect(409);
    });

    it('dos desactivaciones simultáneas no dejan al gimnasio sin admin', async () => {
      // Directo al servicio: por HTTP, el primero en terminar deja al otro sin sesión (401)
      // y no se probaría el bloqueo de la base.
      const second = await createUserAndLogin(app, 'admin');
      const users = app.get(UserService);
      const results = await Promise.allSettled([
        users.deactivate(admin.id),
        users.deactivate(second.id),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      const rejected = results.find((r) => r.status === 'rejected');
      expect(rejected?.reason).toBeInstanceOf(ConflictException);
      const [{ count }] = await app
        .get(DataSource)
        .query<{ count: string }[]>(
          `SELECT count(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' AND u.active`,
        );
      expect(Number(count)).toBe(1);
    });
  });
});
