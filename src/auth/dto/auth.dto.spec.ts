import { changePasswordSchema } from './change-password.dto.js';
import { loginSchema } from './login.dto.js';
import { refreshTokenSchema } from './refresh-token.dto.js';
import { updateMeSchema } from './update-me.dto.js';

describe('loginSchema', () => {
  it('normaliza el correo y no aplica las reglas de creación a la contraseña', () => {
    expect(loginSchema.parse({ email: ' A@Test.CL ', password: 'x' })).toEqual({
      email: 'a@test.cl',
      password: 'x',
    });
  });

  it('rechaza contraseña vacía o demasiado larga, y campos desconocidos', () => {
    expect(
      loginSchema.safeParse({ email: 'a@test.cl', password: '' }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: 'a@test.cl', password: 'x'.repeat(129) })
        .success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({
        email: 'a@test.cl',
        password: 'x',
        remember: true,
      }).success,
    ).toBe(false);
  });
});

describe('refreshTokenSchema', () => {
  it('exige un token', () => {
    expect(refreshTokenSchema.safeParse({ refreshToken: '' }).success).toBe(
      false,
    );
    expect(refreshTokenSchema.safeParse({ refreshToken: 'abc' }).success).toBe(
      true,
    );
  });
});

describe('updateMeSchema (A6)', () => {
  it('acepta nombre y teléfono', () => {
    expect(updateMeSchema.parse({ name: ' Cami ', phone: null })).toEqual({
      name: 'Cami',
      phone: null,
    });
  });

  it('rechaza correo, rol, estado, contraseña y body vacío', () => {
    for (const body of [
      { email: 'a@test.cl' },
      { roleId: 1 },
      { active: false },
      { password: 'x'.repeat(8) },
      {},
    ]) {
      expect(updateMeSchema.safeParse(body).success).toBe(false);
    }
  });
});

describe('changePasswordSchema (A7)', () => {
  it('aplica las reglas de creación solo a la nueva contraseña', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'x',
        newPassword: 'nueva-1234',
      }).success,
    ).toBe(true);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'x',
        newPassword: 'corta',
      }).success,
    ).toBe(false);
  });
});
