import { createUserSchema } from './create-user.dto.js';
import { listUsersSchema } from './list-users.dto.js';
import { updateUserSchema } from './update-user.dto.js';
import { upsertUserInfoSchema } from './upsert-user-info.dto.js';
import { userIdSchema } from './user-id.dto.js';

const valid = {
  roleId: 2,
  name: ' Camila Rojas ',
  email: ' Camila@Correo.CL ',
  phone: '+56 9 1234-5678',
  password: 'secreta123',
};

describe('createUserSchema', () => {
  it('normaliza nombre, correo y teléfono', () => {
    expect(createUserSchema.parse(valid)).toEqual({
      roleId: 2,
      name: 'Camila Rojas',
      email: 'camila@correo.cl',
      phone: '+56912345678',
      password: 'secreta123',
    });
  });

  it('el teléfono es opcional y acepta null', () => {
    const { phone: _, ...sinTelefono } = valid;
    expect(createUserSchema.parse(sinTelefono).phone).toBeUndefined();
    expect(createUserSchema.parse({ ...valid, phone: null }).phone).toBeNull();
  });

  it.each([
    ['contraseña corta', { password: '1234567' }],
    ['contraseña larga', { password: 'x'.repeat(129) }],
    ['correo inválido', { email: 'no-es-correo' }],
    ['teléfono inválido', { phone: 'abc' }],
    ['nombre corto', { name: 'A' }],
    ['roleId no numérico', { roleId: '2' }],
    ['campo desconocido', { isAdmin: true }],
  ])('rechaza %s', (_, override) => {
    expect(createUserSchema.safeParse({ ...valid, ...override }).success).toBe(
      false,
    );
  });

  it('acepta contraseñas de 8 y 128 caracteres, con espacios', () => {
    expect(
      createUserSchema.safeParse({ ...valid, password: 'a b c d ' }).success,
    ).toBe(true);
    expect(
      createUserSchema.safeParse({ ...valid, password: 'x'.repeat(128) })
        .success,
    ).toBe(true);
  });

  it('rechaza campos obligatorios ausentes', () => {
    for (const key of ['roleId', 'name', 'email', 'password'] as const) {
      const { [key]: _, ...rest } = valid;
      expect(createUserSchema.safeParse(rest).success).toBe(false);
    }
  });
});

describe('updateUserSchema', () => {
  it('acepta un subconjunto y phone null', () => {
    expect(updateUserSchema.parse({ phone: null, active: true })).toEqual({
      phone: null,
      active: true,
    });
  });

  it('rechaza body vacío, null en campos obligatorios y campos desconocidos', () => {
    expect(updateUserSchema.safeParse({}).success).toBe(false);
    expect(updateUserSchema.safeParse({ name: null }).success).toBe(false);
    expect(updateUserSchema.safeParse({ passwordHash: 'x' }).success).toBe(
      false,
    );
  });
});

describe('listUsersSchema', () => {
  it('convierte los filtros desde la query string', () => {
    expect(
      listUsersSchema.parse({ roleId: '2', active: 'false', search: ' cami ' }),
    ).toEqual({
      roleId: 2,
      active: false,
      search: 'cami',
    });
    expect(listUsersSchema.parse({})).toEqual({});
  });

  it('rechaza un active que no es booleano', () => {
    expect(listUsersSchema.safeParse({ active: 'quizas' }).success).toBe(false);
  });
});

describe('upsertUserInfoSchema', () => {
  it('acepta una ficha completa', () => {
    const info = {
      heightCm: 165,
      initialWeightKg: 68.4,
      initialFatPct: 29,
      goal: 'Hipertrofia',
      level: 'intermediate',
      daysPerWeek: 3,
      joinedAt: '2026-03-01',
    };
    expect(upsertUserInfoSchema.parse(info)).toEqual(info);
  });

  it('acepta una ficha vacía o con nulls', () => {
    expect(upsertUserInfoSchema.parse({})).toEqual({});
    expect(upsertUserInfoSchema.parse({ goal: null }).goal).toBeNull();
  });

  it.each([
    ['talla fuera de rango', { heightCm: 50 }],
    ['talla con decimales', { heightCm: 165.5 }],
    ['nivel desconocido', { level: 'experto' }],
    ['días por semana 0', { daysPerWeek: 0 }],
    ['días por semana 8', { daysPerWeek: 8 }],
    ['fecha inválida', { joinedAt: '01-03-2026' }],
    ['grasa sobre 80', { initialFatPct: 90 }],
  ])('rechaza %s', (_, value) => {
    expect(upsertUserInfoSchema.safeParse(value).success).toBe(false);
  });
});

describe('userIdSchema', () => {
  it('acepta un UUID y rechaza otros textos', () => {
    expect(
      userIdSchema.safeParse('3f2504e0-4f89-41d3-9a0c-0305e82c3301').success,
    ).toBe(true);
    expect(userIdSchema.safeParse('123').success).toBe(false);
  });
});
