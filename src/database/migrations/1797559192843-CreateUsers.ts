import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsers1797559192843 implements MigrationInterface {
  name = 'CreateUsers1797559192843';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "role_id" smallint NOT NULL,
                "name" character varying(120) NOT NULL,
                "email" character varying(254) NOT NULL,
                "phone" character varying(30),
                "password_hash" character varying(255) NOT NULL,
                "active" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "uq_users_email" UNIQUE ("email"),
                CONSTRAINT "pk_users" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "ix_users_role_id" ON "users" ("role_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "user_info" (
                "user_id" uuid NOT NULL,
                "height_cm" smallint,
                "initial_weight_kg" numeric(5, 2),
                "initial_fat_pct" numeric(4, 1),
                "goal" character varying(120),
                "level" character varying(20),
                "days_per_week" smallint,
                "joined_at" date,
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "ck_user_info_days_per_week" CHECK (
                    "days_per_week" BETWEEN 1 AND 7
                ),
                CONSTRAINT "ck_user_info_level" CHECK (
                    "level" IN ('beginner', 'intermediate', 'advanced')
                ),
                CONSTRAINT "pk_user_info" PRIMARY KEY ("user_id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "users"
            ADD CONSTRAINT "fk_users_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "user_info"
            ADD CONSTRAINT "fk_user_info_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    // Cierra la Data API de Supabase sobre estas tablas (ver CreateRoles).
    await queryRunner.query(`ALTER TABLE "users" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(
      `ALTER TABLE "user_info" ENABLE ROW LEVEL SECURITY`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "user_info" DROP CONSTRAINT "fk_user_info_user"
        `);
    await queryRunner.query(`
            ALTER TABLE "users" DROP CONSTRAINT "fk_users_role"
        `);
    await queryRunner.query(`
            DROP TABLE "user_info"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."ix_users_role_id"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
  }
}
