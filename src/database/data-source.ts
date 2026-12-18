/**
 * DataSource para la CLI de TypeORM (migraciones). Se usa compilado:
 *   pnpm migration:run | migration:revert | migration:generate --name=<Nombre>
 * Lee el mismo .env que la app y lo valida con el mismo esquema.
 */
import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { envFilePath, envSchema } from '../config/env.js';
import { baseTypeOrmOptions, entitiesGlob } from './typeorm.options.js';

const file = envFilePath();
if (existsSync(file)) loadEnvFile(file);

const env = envSchema.parse(process.env);

export default new DataSource({
  ...baseTypeOrmOptions(env),
  entities: [entitiesGlob],
});
