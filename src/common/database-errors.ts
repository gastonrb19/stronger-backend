import { QueryFailedError } from 'typeorm';

/** Códigos de error de PostgreSQL que la API traduce a respuestas HTTP. */
export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';
/** Lo lanza una FK con ON DELETE RESTRICT (las NO ACTION lanzan 23503). */
export const PG_RESTRICT_VIOLATION = '23001';

function pgCode(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  return (error.driverError as { code?: string } | undefined)?.code;
}

/** Se intentó insertar o actualizar un valor que ya existe (índice único). */
export function isUniqueViolation(error: unknown): boolean {
  return pgCode(error) === PG_UNIQUE_VIOLATION;
}

/**
 * Se intentó borrar una fila referenciada (FK NO ACTION o RESTRICT), o
 * referenciar una que no existe.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  const code = pgCode(error);
  return code === PG_FOREIGN_KEY_VIOLATION || code === PG_RESTRICT_VIOLATION;
}
