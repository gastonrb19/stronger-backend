import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { z } from 'zod';
import { roleResponseSchema } from '../src/role/dto/role-response.dto.js';
import { createTestApp } from './utils/create-test-app.js';

describe('Roles (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  it('la migración dejó los roles de sistema', async () => {
    const res = await http.get('/v1/roles').expect(200);
    expect(res.body.map((r: { name: string }) => r.name)).toEqual([
      'admin',
      'student',
    ]);
    // La respuesta real cumple el esquema que documenta Swagger.
    expect(z.array(roleResponseSchema).safeParse(res.body).success).toBe(true);
  });

  it('CRUD completo de un rol', async () => {
    const created = await http
      .post('/v1/roles')
      .send({ name: ' Coach ', description: 'Ayudante' })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'coach',
      description: 'Ayudante',
    });
    expect(roleResponseSchema.safeParse(created.body).success).toBe(true);
    const id = created.body.id as number;

    await http
      .get(`/v1/roles/${id}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.name).toBe('coach');
      });

    const updated = await http
      .patch(`/v1/roles/${id}`)
      .send({ name: 'assistant', description: null })
      .expect(200);
    expect(updated.body).toMatchObject({
      id,
      name: 'assistant',
      description: null,
    });

    await http.delete(`/v1/roles/${id}`).expect(204);
    await http.get(`/v1/roles/${id}`).expect(404);
    await http.delete(`/v1/roles/${id}`).expect(404);
  });

  it('409 con un nombre repetido', async () => {
    await http.post('/v1/roles').send({ name: 'admin' }).expect(409);
  });

  it('409 al renombrar o borrar un rol de sistema', async () => {
    const { body } = await http.get('/v1/roles');
    const admin = body.find((r: { name: string }) => r.name === 'admin');
    await http
      .patch(`/v1/roles/${admin.id}`)
      .send({ name: 'boss' })
      .expect(409);
    await http.delete(`/v1/roles/${admin.id}`).expect(409);
    // Cambiar solo la descripción sí está permitido.
    await http
      .patch(`/v1/roles/${admin.id}`)
      .send({ description: 'Entrenador' })
      .expect(200);
  });

  it('400 con datos inválidos, con mensajes en español', async () => {
    const res = await http
      .post('/v1/roles')
      .send({ name: 'x', extra: true })
      .expect(400);
    expect(Array.isArray(res.body.message)).toBe(true);
    await http.patch('/v1/roles/1').send({}).expect(400);
    await http.get('/v1/roles/abc').expect(400);
  });
});
