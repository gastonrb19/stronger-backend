import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

/** Rol de un usuario (diagrama: ROLE). Catálogo corto: admin, student. */
@Entity({ name: 'roles' })
@Unique('uq_roles_name', ['name'])
export class Role {
  @PrimaryGeneratedColumn('identity', {
    type: 'smallint',
    primaryKeyConstraintName: 'pk_roles',
  })
  id: number;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
