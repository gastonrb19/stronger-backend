import { QueryFailedError } from 'typeorm';
import { isForeignKeyViolation, isUniqueViolation } from './database-errors.js';

const pgError = (code: string) =>
  new QueryFailedError('SQL', [], Object.assign(new Error('pg'), { code }));

describe('database-errors', () => {
  it('reconoce la violación de índice único', () => {
    expect(isUniqueViolation(pgError('23505'))).toBe(true);
    expect(isUniqueViolation(pgError('23503'))).toBe(false);
  });

  it('reconoce las violaciones de FK, incluida ON DELETE RESTRICT', () => {
    expect(isForeignKeyViolation(pgError('23503'))).toBe(true);
    expect(isForeignKeyViolation(pgError('23001'))).toBe(true);
    expect(isForeignKeyViolation(pgError('23505'))).toBe(false);
  });

  it('ignora errores que no vienen de Postgres', () => {
    expect(isUniqueViolation(new Error('x'))).toBe(false);
    expect(isForeignKeyViolation(undefined)).toBe(false);
  });
});
