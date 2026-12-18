import type { AuthenticatedUser } from '../interfaces/authenticated-user.js';
import { AdminPolicy } from './admin.policy.js';

const withRole = (name: string) => ({ role: { name } }) as AuthenticatedUser;

describe('AdminPolicy', () => {
  const policy = new AdminPolicy();

  it('el admin pasa antes de evaluar la habilidad', () => {
    expect(policy.before(withRole('admin'))).toBe(true);
  });

  it('un alumno, otro rol o un invitado quedan a cargo de manage(), que niega', () => {
    for (const user of [withRole('student'), withRole('coach'), null]) {
      expect(policy.before(user)).toBeUndefined();
      expect(policy.manage(user)).toBe(false);
    }
  });
});
