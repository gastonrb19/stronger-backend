import { z } from 'zod';

/** "true"/"1" → true; "false"/"0"/"" → false. `z.coerce.boolean()` would turn "false" into true. */
const booleanFromString = z
  .enum(['true', 'false', '1', '0', ''])
  .default('false')
  .transform((value) => value === 'true' || value === '1');

/** Variables de entorno que la app necesita, validadas al arrancar. */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL debe ser una URL postgres://'),
  DATABASE_SSL: booleanFromString,
  APP_TZ: z.string().min(1).default('America/Santiago'),
  /** Secreto HS256 de los tokens de acceso: al menos 32 bytes (`openssl rand -base64 32`). */
  JWT_ACCESS_SECRET: z
    .string()
    .refine(
      (value) => Buffer.byteLength(value) >= 32,
      'JWT_ACCESS_SECRET debe tener al menos 32 bytes',
    ),
  /**
   * Base del enlace de invitación que abre la app. En Expo Go el esquema es
   * distinto (ej. exp://192.168.x.x:8081/--/invite).
   */
  INVITE_LINK_BASE: z.string().min(1).default('stronger://invite'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

export type Env = z.infer<typeof envSchema>;

/** Archivo .env según el entorno: Vitest corre con NODE_ENV=test. */
export function envFilePath(nodeEnv = process.env.NODE_ENV): string {
  return nodeEnv === 'test' ? '.env.test' : '.env';
}
