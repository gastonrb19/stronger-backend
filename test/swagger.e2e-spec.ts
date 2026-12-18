import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { setupSwagger } from '../src/swagger.js';
import { createTestApp } from './utils/create-test-app.js';

describe('Swagger (e2e)', () => {
  let app: INestApplication<App>;
  let document: {
    paths: Record<string, Record<string, any>>;
    components: { schemas: Record<string, any> };
  };

  beforeAll(async () => {
    app = await createTestApp({ beforeInit: setupSwagger });
    const res = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    document = res.body;
  });

  afterAll(async () => {
    await app.close();
  });

  it('sirve la UI en /docs', async () => {
    await request(app.getHttpServer()).get('/docs').expect(200);
  });

  it('documenta su propia ruta /docs-json', () => {
    expect(document.paths['/docs-json']).toBeDefined();
  });

  it('documenta el CRUD de roles bajo /v1', () => {
    expect(Object.keys(document.paths['/v1/roles'])).toEqual(
      expect.arrayContaining(['get', 'post']),
    );
    expect(Object.keys(document.paths['/v1/roles/{id}'])).toEqual(
      expect.arrayContaining(['get', 'patch', 'delete']),
    );
  });

  it('documenta usuarios y la ficha del alumno', () => {
    expect(Object.keys(document.paths['/v1/users'])).toEqual(
      expect.arrayContaining(['get', 'post']),
    );
    expect(Object.keys(document.paths['/v1/users/{id}'])).toEqual(
      expect.arrayContaining(['get', 'patch', 'delete']),
    );
    expect(Object.keys(document.paths['/v1/users/{id}/info'])).toEqual(
      expect.arrayContaining(['get', 'put']),
    );
    const params = document.paths['/v1/users'].get.parameters.map(
      (p: { name: string }) => p.name,
    );
    expect(params).toEqual(
      expect.arrayContaining(['roleId', 'active', 'search']),
    );
    expect(document.components.schemas).toHaveProperty('UserResponse');
    expect(document.components.schemas).toHaveProperty('UserInfoResponse');
    // El hash de la contraseña nunca aparece en la respuesta documentada.
    expect(
      JSON.stringify(document.components.schemas.UserResponse),
    ).not.toContain('password');
  });

  it('documenta login, renovación, logout y mi perfil', () => {
    for (const path of [
      '/v1/auth/login',
      '/v1/auth/refresh',
      '/v1/auth/logout',
      '/v1/me/password',
    ]) {
      expect(document.paths[path]?.post).toBeDefined();
    }
    expect(Object.keys(document.paths['/v1/me'])).toEqual(
      expect.arrayContaining(['get', 'patch']),
    );
    expect(
      Object.keys(document.paths['/v1/auth/login'].post.responses),
    ).toEqual(expect.arrayContaining(['200', '400', '401', '429']));
    expect(document.components.schemas).toHaveProperty('LoginResponse');
    expect(document.components.schemas).toHaveProperty('TokensResponse');
  });

  it('documenta las invitaciones y el registro', () => {
    expect(Object.keys(document.paths['/v1/invitations'])).toEqual(
      expect.arrayContaining(['get', 'post']),
    );
    expect(document.paths['/v1/invitations/{id}'].delete).toBeDefined();
    expect(
      document.paths['/v1/invitations/{token}'].get.security,
    ).toBeUndefined();
    const register = document.paths['/v1/auth/register'].post;
    expect(register.security).toBeUndefined();
    expect(Object.keys(register.responses)).toEqual(
      expect.arrayContaining(['201', '400', '404', '409', '410', '429']),
    );
    expect(document.components.schemas).toHaveProperty(
      'CreatedInvitationResponse',
    );
    expect(document.components.schemas).toHaveProperty(
      'PublicInvitationResponse',
    );
  });

  it('marca con token Bearer las rutas protegidas, y no el login', () => {
    expect(document.components).toHaveProperty('securitySchemes.bearer');
    expect(document.paths['/v1/roles'].get.security).toEqual([{ bearer: [] }]);
    expect(document.paths['/v1/users/{id}/info'].put.security).toEqual([
      { bearer: [] },
    ]);
    expect(document.paths['/v1/me'].get.security).toEqual([{ bearer: [] }]);
    expect(document.paths['/v1/auth/login'].post.security).toBeUndefined();
    expect(Object.keys(document.paths['/v1/roles'].get.responses)).toEqual(
      expect.arrayContaining(['401', '403']),
    );
  });

  it('describe el body de creación desde el esquema Zod', () => {
    const post = document.paths['/v1/roles'].post;
    const body = JSON.stringify(post.requestBody);
    expect(body).toContain('name');
    expect(body).toContain('description');
  });

  it('documenta las respuestas, incluidos los errores', () => {
    const responses = document.paths['/v1/roles/{id}'].patch.responses;
    expect(Object.keys(responses)).toEqual(
      expect.arrayContaining(['200', '400', '404', '409']),
    );
    expect(document.components.schemas).toHaveProperty('RoleResponse');
    expect(document.components.schemas).toHaveProperty('ErrorResponse');
  });
});
