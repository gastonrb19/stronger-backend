import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { DataSource } from 'typeorm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { z } from 'zod';
import { userInfoResponseSchema } from '../src/user/dto/user-info-response.dto.js';
import { userResponseSchema } from '../src/user/dto/user-response.dto.js';
import { createTestApp } from './utils/create-test-app.js';

describe('Usuarios (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let studentRoleId: number;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    await app.get(DataSource).query('TRUNCATE users CASCADE');
    const roles = await http.get('/v1/roles').expect(200);
    studentRoleId = roles.body.find(
      (r: { name: string }) => r.name === 'student',
    ).id;
  });

  afterAll(async () => {
    // Deja la base como la encontró para los demás archivos e2e.
    const db = app.get(DataSource);
    await db.query('TRUNCATE users CASCADE');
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

    await http.get(`/v1/users/${id}`).expect(200);

    const list = await http
      .get('/v1/users')
      .query({ search: 'cami' })
      .expect(200);
    expect(z.array(userResponseSchema).safeParse(list.body).success).toBe(true);
    expect(list.body.map((u: { id: string }) => u.id)).toContain(id);

    const updated = await http
      .patch(`/v1/users/${id}`)
      .send({ name: 'Camila R.', phone: null })
      .expect(200);
    expect(updated.body).toMatchObject({ name: 'Camila R.', phone: null });

    await http.delete(`/v1/users/${id}`).expect(204);
    const deactivated = await http.get(`/v1/users/${id}`).expect(200);
    expect(deactivated.body.active).toBe(false);

    const inactive = await http
      .get('/v1/users')
      .query({ active: 'false' })
      .expect(200);
    expect(inactive.body.map((u: { id: string }) => u.id)).toContain(id);
    const active = await http
      .get('/v1/users')
      .query({ active: 'true' })
      .expect(200);
    expect(active.body.map((u: { id: string }) => u.id)).not.toContain(id);

    await http.patch(`/v1/users/${id}`).send({ active: true }).expect(200);
  });

  it('guarda la contraseña con hash y la reemplaza en PATCH', async () => {
    const { body } = await http
      .post('/v1/users')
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
      .send({ password: 'otraClave99' })
      .expect(200);
    expect(await hasher.verify('otraClave99', await hashOf())).toBe(true);
    expect(await hasher.verify('secreta123', await hashOf())).toBe(false);
  });

  it('409 con un correo repetido, sin importar mayúsculas', async () => {
    await http.post('/v1/users').send(newUser('dup@correo.cl')).expect(201);
    await http.post('/v1/users').send(newUser('DUP@correo.cl')).expect(409);
  });

  it('400 con un rol inexistente o datos inválidos', async () => {
    await http
      .post('/v1/users')
      .send({ ...newUser('rol@correo.cl'), roleId: 999 })
      .expect(400);
    await http
      .post('/v1/users')
      .send({ ...newUser('corta@correo.cl'), password: '123' })
      .expect(400);
    await http.get('/v1/users/no-es-uuid').expect(400);
    await http.get('/v1/users').query({ active: 'quizas' }).expect(400);
  });

  it('404 con un usuario inexistente', async () => {
    const missing = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
    await http.get(`/v1/users/${missing}`).expect(404);
    await http
      .patch(`/v1/users/${missing}`)
      .send({ name: 'Nadie Aquí' })
      .expect(404);
    await http.delete(`/v1/users/${missing}`).expect(404);
    await http.get(`/v1/users/${missing}/info`).expect(404);
    await http.put(`/v1/users/${missing}/info`).send({}).expect(404);
  });

  it('ficha del alumno: vacía, guardar y reemplazar', async () => {
    const { body } = await http
      .post('/v1/users')
      .send(newUser('ficha@correo.cl'))
      .expect(201);
    const url = `/v1/users/${body.id}/info`;

    const empty = await http.get(url).expect(200);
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
    const saved = await http.put(url).send(info).expect(200);
    expect(userInfoResponseSchema.safeParse(saved.body).success).toBe(true);
    // Los numeric de Postgres vuelven como número, no como texto.
    expect(saved.body).toMatchObject(info);

    const replaced = await http.put(url).send({ heightCm: 166 }).expect(200);
    expect(replaced.body).toMatchObject({
      heightCm: 166,
      goal: null,
      level: null,
    });

    await http.put(url).send({ level: 'experto' }).expect(400);
  });

  it('un rol con usuarios no se puede borrar', async () => {
    const role = await http
      .post('/v1/roles')
      .send({ name: 'coach_users_e2e' })
      .expect(201);
    await http
      .post('/v1/users')
      .send({ ...newUser('coach@correo.cl'), roleId: role.body.id })
      .expect(201);
    await http.delete(`/v1/roles/${role.body.id}`).expect(409);
  });
});
