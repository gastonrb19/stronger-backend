import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Familia de tokens de renovación (un login en un dispositivo). Guarda la
 * revocación aparte de los tokens para que también cubra los que se guarden
 * después de revocarla.
 */
@Entity({ name: 'refresh_token_families' })
@Index('ix_refresh_token_families_expires_at', ['expiresAt'])
export class RefreshTokenFamily {
  @PrimaryColumn({
    type: 'varchar',
    length: 128,
    primaryKeyConstraintName: 'pk_refresh_token_families',
  })
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 128 })
  userId: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;
}
