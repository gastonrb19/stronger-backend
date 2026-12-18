/**
 * Crea el primer admin (entrenador) con ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD
 * del .env:   pnpm seed:admin
 * Si ya existe un usuario con ese correo, no hace nada (se puede correr de nuevo).
 */
import '../config/zod.js';
import { PasswordHasher } from '@nestjs/authentication';
import { z } from 'zod';
import dataSource from '../database/data-source.js';
import {
  userEmailSchema,
  userNameSchema,
  userPasswordSchema,
} from '../user/dto/user-fields.schema.js';

const adminEnv = z.object({
  ADMIN_NAME: userNameSchema.default('Entrenador'),
  ADMIN_EMAIL: userEmailSchema,
  ADMIN_PASSWORD: userPasswordSchema,
});

const parsed = adminEnv.safeParse(process.env);
if (!parsed.success) {
  console.error('Faltan o son inválidas las variables del admin en .env:');
  for (const issue of parsed.error.issues)
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}
const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;

await dataSource.initialize();
try {
  const passwordHash = await new PasswordHasher().hash(ADMIN_PASSWORD);
  const rows = await dataSource.query<{ id: string }[]>(
    `INSERT INTO users (role_id, name, email, password_hash)
     SELECT id, $1, $2, $3 FROM roles WHERE name = 'admin'
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [ADMIN_NAME, ADMIN_EMAIL, passwordHash],
  );
  console.log(
    rows.length > 0
      ? `Admin creado: ${ADMIN_EMAIL}`
      : `Ya existe un usuario con el correo ${ADMIN_EMAIL}: no se cambió nada.`,
  );
} finally {
  await dataSource.destroy();
}
