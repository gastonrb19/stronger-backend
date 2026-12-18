import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInvitations1797562997857 implements MigrationInterface {
  name = 'CreateInvitations1797562997857';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "invitations" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "token_hash" character(64) NOT NULL,
                "email" character varying(254),
                "name" character varying(120),
                "created_by" uuid,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "used_at" TIMESTAMP WITH TIME ZONE,
                "used_by" uuid,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "uq_invitations_token_hash" UNIQUE ("token_hash"),
                CONSTRAINT "pk_invitations" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "ix_invitations_expires_at" ON "invitations" ("expires_at")
        `);
    await queryRunner.query(`
            ALTER TABLE "invitations"
            ADD CONSTRAINT "fk_invitations_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "invitations"
            ADD CONSTRAINT "fk_invitations_used_by" FOREIGN KEY ("used_by") REFERENCES "users"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    // Cierra la Data API de Supabase sobre esta tabla (ver CreateRoles).
    await queryRunner.query(
      `ALTER TABLE "invitations" ENABLE ROW LEVEL SECURITY`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "invitations" DROP CONSTRAINT "fk_invitations_used_by"
        `);
    await queryRunner.query(`
            ALTER TABLE "invitations" DROP CONSTRAINT "fk_invitations_created_by"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."ix_invitations_expires_at"
        `);
    await queryRunner.query(`
            DROP TABLE "invitations"
        `);
  }
}
