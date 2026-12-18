import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../user/entities/user.entity.js';

/**
 * Invitación de un alumno (reglas I1–I7). Solo se guarda el SHA-256 del token:
 * el token en claro se entrega una vez, al crearla.
 */
@Entity({ name: 'invitations' })
@Unique('uq_invitations_token_hash', ['tokenHash'])
@Index('ix_invitations_expires_at', ['expiresAt'])
export class Invitation {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_invitations',
  })
  id: string;

  @Column({ name: 'token_hash', type: 'char', length: 64 })
  tokenHash: string;

  /** Si está, el registro solo se acepta con este correo (I7). */
  @Column({ type: 'varchar', length: 254, nullable: true })
  email: string | null;

  /** Nombre sugerido para prellenar el registro. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  name: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'created_by',
    foreignKeyConstraintName: 'fk_invitations_created_by',
  })
  createdBy?: User;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @Column({ name: 'used_by', type: 'uuid', nullable: true })
  usedById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'used_by',
    foreignKeyConstraintName: 'fk_invitations_used_by',
  })
  usedBy?: User;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
