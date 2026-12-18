import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { DataSource } from 'typeorm';

interface RefreshTokenRow {
  id: string;
  family_id: string;
  user_id: string;
  created_at: Date;
  expires_at: Date;
  family_expires_at: Date;
  used_at: Date | null;
  claims: Record<string, unknown> | null;
}

/**
 * Tokens de renovación en Postgres, para que las sesiones sobrevivan a un
 * reinicio y funcionen con varias instancias. Cumple el contrato de
 * `RefreshTokenStore` (lo verifica `authenticationStoreContract()` en los e2e).
 */
@Injectable()
export class TypeOrmRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db.query<RefreshTokenRow[]>(
      'SELECT * FROM refresh_tokens WHERE id = $1',
      [id],
    );
    if (!row) return undefined;
    const record: RefreshTokenRecord = {
      id: row.id,
      familyId: row.family_id,
      userId: row.user_id,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      familyExpiresAt: row.family_expires_at,
    };
    // Los campos opcionales van ausentes, nunca en null (lo exige el contrato).
    if (row.used_at) record.usedAt = row.used_at;
    if (row.claims) record.claims = row.claims;
    return record;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Limpieza: familias y tokens cuyo plazo absoluto ya pasó (la hora la da TokenService).
      await tx.query(
        'DELETE FROM refresh_tokens WHERE family_expires_at < $1',
        [record.createdAt],
      );
      await tx.query(
        'DELETE FROM refresh_token_families WHERE expires_at < $1',
        [record.createdAt],
      );
      await tx.query(
        `INSERT INTO refresh_token_families (id, user_id, expires_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           expires_at = LEAST(refresh_token_families.expires_at, EXCLUDED.expires_at)`,
        [record.familyId, record.userId, record.familyExpiresAt],
      );
      await tx.query(
        `INSERT INTO refresh_tokens
           (id, family_id, user_id, created_at, expires_at, family_expires_at, used_at, claims)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          record.id,
          record.familyId,
          record.userId,
          record.createdAt,
          record.expiresAt,
          record.familyExpiresAt,
          record.usedAt ?? null,
          record.claims ? JSON.stringify(record.claims) : null,
        ],
      );
    });
  }

  /** Una sola escritura condicional: de dos usos simultáneos, solo uno gana. */
  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const [, affected] = await this.db.query<[unknown, number]>(
      'UPDATE refresh_tokens SET used_at = $2 WHERE id = $1 AND used_at IS NULL',
      [id, at],
    );
    return affected === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    // La fila de la familia puede no existir aún: se crea ya revocada, y así
    // cubre también los tokens que se guarden después.
    await this.db.query(
      `INSERT INTO refresh_token_families (id, user_id, expires_at, revoked_at)
       VALUES ($1, '', 'infinity', now())
       ON CONFLICT (id) DO UPDATE SET revoked_at = COALESCE(refresh_token_families.revoked_at, now())`,
      [familyId],
    );
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const [row] = await this.db.query<{ revoked: boolean }[]>(
      'SELECT revoked_at IS NOT NULL AS revoked FROM refresh_token_families WHERE id = $1',
      [familyId],
    );
    return row?.revoked ?? false;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO refresh_token_families (id, user_id, expires_at, revoked_at)
       SELECT family_id, user_id, MAX(family_expires_at), now()
       FROM refresh_tokens WHERE user_id = $1 GROUP BY family_id, user_id
       ON CONFLICT (id) DO UPDATE SET revoked_at = COALESCE(refresh_token_families.revoked_at, now())`,
      [userId],
    );
  }
}
