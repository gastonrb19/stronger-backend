import { createRoleSchema } from './create-role.dto.js';
import { roleIdSchema } from './role-id.dto.js';
import { updateRoleSchema } from './update-role.dto.js';

describe('createRoleSchema', () => {
  it('normaliza el nombre (trim + minúsculas)', () => {
    expect(createRoleSchema.parse({ name: '  Coach_2 ' })).toEqual({
      name: 'coach_2',
    });
  });

  it('acepta descripción opcional o null', () => {
    expect(
      createRoleSchema.parse({ name: 'coach', description: ' Asistente ' }),
    ).toEqual({
      name: 'coach',
      description: 'Asistente',
    });
    expect(
      createRoleSchema.parse({ name: 'coach', description: null }).description,
    ).toBeNull();
  });

  it.each([
    ['vacío', ''],
    ['muy corto', 'a'],
    ['con espacios', 'mi rol'],
    ['empieza con número', '1rol'],
    ['con guion', 'mi-rol'],
    ['muy largo', 'a'.repeat(51)],
  ])('rechaza un nombre %s', (_, name) => {
    expect(createRoleSchema.safeParse({ name }).success).toBe(false);
  });

  it('rechaza name ausente o null', () => {
    expect(createRoleSchema.safeParse({}).success).toBe(false);
    expect(createRoleSchema.safeParse({ name: null }).success).toBe(false);
  });

  it('rechaza campos desconocidos', () => {
    expect(
      createRoleSchema.safeParse({ name: 'coach', nmae: 'x' }).success,
    ).toBe(false);
  });

  it('rechaza una descripción de más de 255 caracteres', () => {
    expect(
      createRoleSchema.safeParse({
        name: 'coach',
        description: 'x'.repeat(256),
      }).success,
    ).toBe(false);
  });
});

describe('updateRoleSchema', () => {
  it('acepta un subconjunto de campos', () => {
    expect(updateRoleSchema.parse({ description: 'Nueva' })).toEqual({
      description: 'Nueva',
    });
    expect(updateRoleSchema.parse({ name: 'Coach' })).toEqual({
      name: 'coach',
    });
  });

  it('permite borrar la descripción con null', () => {
    expect(updateRoleSchema.parse({ description: null })).toEqual({
      description: null,
    });
  });

  it('rechaza un body vacío', () => {
    expect(updateRoleSchema.safeParse({}).success).toBe(false);
  });

  it('rechaza name null y campos desconocidos', () => {
    expect(updateRoleSchema.safeParse({ name: null }).success).toBe(false);
    expect(updateRoleSchema.safeParse({ id: 3 }).success).toBe(false);
  });
});

describe('roleIdSchema', () => {
  it('convierte el texto de la ruta a número', () => {
    expect(roleIdSchema.parse('7')).toBe(7);
  });

  it.each(['0', '-1', '1.5', 'abc', '40000'])('rechaza %s', (value) => {
    expect(roleIdSchema.safeParse(value).success).toBe(false);
  });
});
