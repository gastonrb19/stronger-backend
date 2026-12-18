import type { ValueTransformer } from 'typeorm';

/**
 * Las columnas `numeric` de Postgres llegan como texto desde `pg` (para no perder
 * precisión). Para pesos y porcentajes con 1–2 decimales un `number` alcanza.
 */
export const numericTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};
