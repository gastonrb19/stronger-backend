import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Token de renovación emitido por TokenService (@nestjs/authentication).
 * `id` es el SHA-256 del token: el token en claro nunca se guarda.
 * `userId` y `familyId` son texto (no FK) porque los define el paquete.
 */
@Entity({ name: 'refresh_tokens' })
@Index('ix_refresh_tokens_user_id', ['userId'])
@Index('ix_refresh_tokens_family_expires_at', ['familyExpiresAt'])
export class RefreshToken {
  @PrimaryColumn({
    type: 'varchar',
    length: 128,
    primaryKeyConstraintName: 'pk_refresh_tokens',
  })
  id: string;

  @Column({ name: 'family_id', type: 'varchar', length: 128 })
  familyId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 128 })
  userId: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'family_expires_at', type: 'timestamptz' })
  familyExpiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  claims: Record<string, unknown> | null;
}
