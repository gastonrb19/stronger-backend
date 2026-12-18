import { createInvitationSchema } from './create-invitation.dto.js';
import { invitationTokenSchema } from './invitation-params.dto.js';
import { listInvitationsSchema } from './list-invitations.dto.js';
import { registerSchema } from './register.dto.js';

const TOKEN = 'a'.repeat(43);

describe('createInvitationSchema', () => {
  it('correo y nombre son opcionales (I3)', () => {
    expect(createInvitationSchema.parse({})).toEqual({});
    expect(
      createInvitationSchema.parse({ email: ' A@Test.cl ', name: 'Ana Soto' }),
    ).toEqual({
      email: 'a@test.cl',
      name: 'Ana Soto',
    });
    expect(createInvitationSchema.parse({ email: null }).email).toBeNull();
  });

  it('rechaza correo inválido y campos desconocidos', () => {
    expect(createInvitationSchema.safeParse({ email: 'x' }).success).toBe(
      false,
    );
    expect(createInvitationSchema.safeParse({ role: 'admin' }).success).toBe(
      false,
    );
  });
});

describe('listInvitationsSchema', () => {
  it('por defecto lista las pendientes', () => {
    expect(listInvitationsSchema.parse({})).toEqual({ status: 'pending' });
    expect(listInvitationsSchema.parse({ status: 'all' })).toEqual({
      status: 'all',
    });
    expect(listInvitationsSchema.safeParse({ status: 'otra' }).success).toBe(
      false,
    );
  });
});

describe('invitationTokenSchema', () => {
  it('acepta 43 caracteres base64url y rechaza el resto', () => {
    expect(
      invitationTokenSchema.safeParse('A-_' + 'b'.repeat(40)).success,
    ).toBe(true);
    for (const bad of [
      'corto',
      'a'.repeat(44),
      'a'.repeat(42) + '+',
      'a'.repeat(42) + '/',
    ]) {
      expect(invitationTokenSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe('registerSchema', () => {
  const valid = {
    token: TOKEN,
    name: 'Ana Soto',
    email: 'ANA@test.cl',
    password: 'clave-1234',
  };

  it('normaliza y acepta teléfono opcional', () => {
    expect(
      registerSchema.parse({ ...valid, phone: '+56 9 1111 2222' }),
    ).toEqual({
      ...valid,
      email: 'ana@test.cl',
      phone: '+56911112222',
    });
  });

  it('aplica las reglas de contraseña y exige el token', () => {
    expect(
      registerSchema.safeParse({ ...valid, password: 'corta' }).success,
    ).toBe(false);
    const { token: _, ...sinToken } = valid;
    expect(registerSchema.safeParse(sinToken).success).toBe(false);
  });

  it('no permite elegir el rol', () => {
    expect(registerSchema.safeParse({ ...valid, roleId: 1 }).success).toBe(
      false,
    );
  });
});
