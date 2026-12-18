import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRefreshTokens1797560100755 implements MigrationInterface {
  name = 'CreateRefreshTokens1797560100755';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "refresh_token_families" (
                "id" character varying(128) NOT NULL,
                "user_id" character varying(128) NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "revoked_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "pk_refresh_token_families" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "ix_refresh_token_families_expires_at" ON "refresh_token_families" ("expires_at")
        `);
    await queryRunner.query(`
            CREATE TABLE "refresh_tokens" (
                "id" character varying(128) NOT NULL,
                "family_id" character varying(128) NOT NULL,
                "user_id" character varying(128) NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "family_expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "used_at" TIMESTAMP WITH TIME ZONE,
                "claims" jsonb,
                CONSTRAINT "pk_refresh_tokens" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "ix_refresh_tokens_family_expires_at" ON "refresh_tokens" ("family_expires_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "ix_refresh_tokens_user_id" ON "refresh_tokens" ("user_id")
        `);
    // Cierra la Data API de Supabase sobre estas tablas (ver CreateRoles).
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ENABLE ROW LEVEL SECURITY`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_token_families" ENABLE ROW LEVEL SECURITY`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "public"."ix_refresh_tokens_user_id"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."ix_refresh_tokens_family_expires_at"
        `);
    await queryRunner.query(`
            DROP TABLE "refresh_tokens"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."ix_refresh_token_families_expires_at"
        `);
    await queryRunner.query(`
            DROP TABLE "refresh_token_families"
        `);
  }
}
