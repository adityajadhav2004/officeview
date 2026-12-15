import { MigrationInterface, QueryRunner } from 'typeorm';

// Reviewed: added a backfill so existing orgs get a "Sales" department holding every current employee.
// Note: down() cannot remove the ADMIN role value while users still have it.

export class Departments1797147705966 implements MigrationInterface {
  name = 'Departments1797147705966';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "departments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "name" character varying NOT NULL, "color" character varying NOT NULL DEFAULT '#5b5bf0', "tracksRevenue" boolean NOT NULL DEFAULT true, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "UQ_8d4c3cf55a590015ceee33241c2" UNIQUE ("organizationId", "name"), CONSTRAINT "PK_839517a681a86bb84cbcc6a1e9d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9c12b32b01521c1c3595a55b10" ON "departments"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_scope" AS ENUM('OWN', 'TEAM', 'DEPARTMENT', 'ALL')`,
    );
    await queryRunner.query(`ALTER TABLE "users" ADD "scope" "public"."user_scope"`);
    await queryRunner.query(`ALTER TABLE "users" ADD "permissions" text array`);
    await queryRunner.query(`ALTER TABLE "employees" ADD "departmentId" uuid`);
    await queryRunner.query(`ALTER TYPE "public"."user_role" ADD VALUE 'ADMIN'`);
    await queryRunner.query(
      `CREATE INDEX "IDX_4edfe103ebf2fcb98dbb582554" ON "employees"  ("departmentId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD CONSTRAINT "FK_4edfe103ebf2fcb98dbb582554b" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    // Backfill: one "Sales" department per organization, holding every existing employee.
    await queryRunner.query(
      `INSERT INTO "departments" ("organizationId", "name", "color", "tracksRevenue", "position") SELECT "id", 'Sales', '#5b5bf0', true, 0 FROM "organizations"`,
    );
    await queryRunner.query(
      `UPDATE "employees" e SET "departmentId" = d."id" FROM "departments" d WHERE d."organizationId" = e."organizationId" AND d."name" = 'Sales'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "employees" DROP CONSTRAINT "FK_4edfe103ebf2fcb98dbb582554b"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_4edfe103ebf2fcb98dbb582554"`);
    await queryRunner.query(
      `CREATE TYPE "public"."user_role_old" AS ENUM('CEO', 'MANAGER', 'EMPLOYEE')`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "role" TYPE "public"."user_role_old" USING "role"::"text"::"public"."user_role_old"`,
    );
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
    await queryRunner.query(`ALTER TYPE "public"."user_role_old" RENAME TO "user_role"`);
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN "departmentId"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "permissions"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "scope"`);
    await queryRunner.query(`DROP TYPE "public"."user_scope"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_9c12b32b01521c1c3595a55b10"`);
    await queryRunner.query(`DROP TABLE "departments"`);
  }
}
