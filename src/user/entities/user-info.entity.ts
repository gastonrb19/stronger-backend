import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../../common/numeric.transformer.js';
import type { UserLevel } from '../user.constants.js';
import { User } from './user.entity.js';

/**
 * Datos iniciales del alumno para el perfil de carga (diagrama: INFO).
 * Una fila por usuario; todos los campos son opcionales porque el entrenador
 * los completa de a poco.
 */
@Entity({ name: 'user_info' })
@Check(
  'ck_user_info_level',
  `"level" IN ('beginner', 'intermediate', 'advanced')`,
)
@Check('ck_user_info_days_per_week', `"days_per_week" BETWEEN 1 AND 7`)
export class UserInfo {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
    primaryKeyConstraintName: 'pk_user_info',
  })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_user_info_user',
  })
  user: User;

  @Column({ name: 'height_cm', type: 'smallint', nullable: true })
  heightCm: number | null;

  @Column({
    name: 'initial_weight_kg',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  initialWeightKg: number | null;

  @Column({
    name: 'initial_fat_pct',
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: numericTransformer,
  })
  initialFatPct: number | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  goal: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  level: UserLevel | null;

  @Column({ name: 'days_per_week', type: 'smallint', nullable: true })
  daysPerWeek: number | null;

  /** Fecha de ingreso al gimnasio (YYYY-MM-DD). */
  @Column({ name: 'joined_at', type: 'date', nullable: true })
  joinedAt: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
