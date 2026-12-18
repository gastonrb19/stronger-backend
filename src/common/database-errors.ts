import { QueryFailedError } from 'typeorm';

/** Códigos de error de PostgreSQL que la API traduce a respuestas HTTP. */
export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';

function pgCode(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  return (error.driverError as { code?: string } | undefined)?.code;
}

/** Se intentó insertar o actualizar un valor que ya existe (índice único). */
export function isUniqueViolation(error: unknown): boolean {
  return pgCode(error) === PG_UNIQUE_VIOLATION;
}

/** Se intentó borrar una fila referenciada, o referenciar una que no existe. */
export function isForeignKeyViolation(error: unknown): boolean {
  return pgCode(error) === PG_FOREIGN_KEY_VIOLATION;
}
