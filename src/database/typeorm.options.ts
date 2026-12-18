import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import type { Env } from '../config/env.js';

/**
 * Extensión de los archivos de este directorio: `.js` compilado en dist/,
 * `.ts` cuando Vitest carga el código fuente. Evita cargar los `.d.ts` de dist/.
 */
const ext = import.meta.filename.endsWith('.ts') ? 'ts' : 'js';

export const migrationsGlob = join(
  import.meta.dirname,
  'migrations',
  `*.${ext}`,
);
export const entitiesGlob = join(
  import.meta.dirname,
  '..',
  '**',
  `*.entity.${ext}`,
);

/**
 * Opciones de conexión comunes a la app (TypeOrmModule) y a la CLI de
 * migraciones (data-source.ts). El esquema solo cambia con migraciones:
 * `synchronize` queda siempre apagado.
 */
export function baseTypeOrmOptions(
  env: Pick<Env, 'DATABASE_URL' | 'DATABASE_SSL'>,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    // Supabase exige TLS; su certificado no está en el almacén de Node por defecto.
    ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : false,
    synchronize: false,
    // gen_random_uuid() viene en Postgres 13+ (y en Supabase): sin extensiones extra.
    uuidExtension: 'pgcrypto',
    migrations: [migrationsGlob],
    migrationsTableName: 'typeorm_migrations',
  };
}
