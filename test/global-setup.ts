/**
 * Antes de los e2e: deja la base `stronger_test` con el esquema al día.
 * Borra todas las tablas y aplica las migraciones desde cero, así cada corrida
 * parte del mismo estado y además prueba que las migraciones funcionan.
 */
import { loadEnvFile } from 'node:process';
import { DataSource } from 'typeorm';
import { envSchema } from '../src/config/env.js';
import { baseTypeOrmOptions } from '../src/database/typeorm.options.js';

export default async function setup() {
  loadEnvFile('.env.test');
  const env = envSchema.parse(process.env);
  if (!env.DATABASE_URL.endsWith('_test')) {
    throw new Error(
      `Los e2e solo corren contra una base *_test, no ${env.DATABASE_URL}`,
    );
  }
  const dataSource = new DataSource(baseTypeOrmOptions(env));
  await dataSource.initialize();
  try {
    await dataSource.dropDatabase();
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}
