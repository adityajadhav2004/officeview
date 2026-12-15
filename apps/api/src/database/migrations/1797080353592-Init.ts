import { MigrationInterface, QueryRunner } from 'typeorm';

// Reviewed: added the uuid-ossp extension (uuid_generate_v4 defaults need it).

export class Init1797080353592 implements MigrationInterface {
  name = 'Init1797080353592';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TABLE "organizations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying NOT NULL, "plan" character varying NOT NULL DEFAULT 'free', CONSTRAINT "PK_6b031fcd0863e3f6b44230163f9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('CEO', 'MANAGER', 'EMPLOYEE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "email" character varying NOT NULL, "name" character varying NOT NULL, "passwordHash" character varying NOT NULL, "role" "public"."user_role" NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f3d6aea8fcca58182b2e80ce97" ON "users"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "desks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "x" real NOT NULL, "z" real NOT NULL, "rotation" real NOT NULL DEFAULT '0', "room" character varying NOT NULL, CONSTRAINT "PK_cb80c291b12d16786b843e6274f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_febe9b55eb60ab6204808d7153" ON "desks"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "employees" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "userId" uuid NOT NULL, "team" character varying NOT NULL, "title" character varying NOT NULL, "managerId" uuid, "deskId" uuid, CONSTRAINT "REL_737991e10350d9626f592894ce" UNIQUE ("userId"), CONSTRAINT "REL_85a98d9b741abb1511c2bd15d7" UNIQUE ("deskId"), CONSTRAINT "PK_b9535a98350d5b26e7eb0c26af4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_abdeaa85e3452405517863b5a2" ON "employees"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "companies" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "name" character varying NOT NULL, "industry" character varying NOT NULL, "website" character varying, CONSTRAINT "PK_d4bc3e82a314fa9e29f652c2c22" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cfa7d558ce458748965fca390d" ON "companies"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "contacts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "companyId" uuid NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "phone" character varying, "lastContactedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_b99cd40cfd66a99f1571f4f72e6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_17e19c05cb1da4070f68f83c8e" ON "contacts"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."deal_stage" AS ENUM('LEAD', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST')`,
    );
    await queryRunner.query(
      `CREATE TABLE "deals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "companyId" uuid NOT NULL, "ownerId" uuid NOT NULL, "title" character varying NOT NULL, "stage" "public"."deal_stage" NOT NULL DEFAULT 'LEAD', "value" numeric(14,2) NOT NULL, "closedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_8c66f03b250f613ff8615940b4b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_06dfc4ea0eb80fd2445dd31aac" ON "deals"  ("organizationId") `,
    );
    await queryRunner.query(`CREATE INDEX "IDX_d9d02e1c6a8746af7b565df55c" ON "deals"  ("stage") `);
    await queryRunner.query(
      `CREATE INDEX "IDX_df3c501062c66a3bab36971c19" ON "deals"  ("ownerId", "closedAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."activity_type" AS ENUM('CALL', 'EMAIL', 'MEETING', 'TASK')`,
    );
    await queryRunner.query(
      `CREATE TABLE "activities" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "employeeId" uuid NOT NULL, "dealId" uuid, "contactId" uuid, "type" "public"."activity_type" NOT NULL, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL, "durationSec" integer NOT NULL DEFAULT '0', "outcome" character varying NOT NULL DEFAULT '', "responseTimeMinutes" integer, CONSTRAINT "PK_7f4004429f731ffb9c88eb486a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b8168e2c3e209999463d40cead" ON "activities"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5c9d00ef940659675737454eae" ON "activities"  ("employeeId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tasks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "employeeId" uuid NOT NULL, "dealId" uuid, "title" character varying NOT NULL, "dueAt" TIMESTAMP WITH TIME ZONE NOT NULL, "doneAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_8d12ff38fcc62aaba2cab748772" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a9a5a9fada64fc56e2aaf2f946" ON "tasks"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6891c2cc480d83a18f56ed241d" ON "tasks"  ("employeeId", "dueAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."metric_key" AS ENUM('REVENUE_TARGET', 'MIN_FOLLOWUP_RATE', 'MAX_RESPONSE_HOURS')`,
    );
    await queryRunner.query(
      `CREATE TABLE "standards" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "metricKey" "public"."metric_key" NOT NULL, "target" numeric(14,2) NOT NULL, "weight" numeric(5,4) NOT NULL, CONSTRAINT "UQ_d57364962634a73f2bb4842a83c" UNIQUE ("organizationId", "metricKey"), CONSTRAINT "PK_cb084ce5e29cc74efe0befbefa8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c234bfe7898b5a752ea3f96ae1" ON "standards"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "analysis_reports" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "employeeId" uuid NOT NULL, "periodStart" TIMESTAMP WITH TIME ZONE NOT NULL, "periodEnd" TIMESTAMP WITH TIME ZONE NOT NULL, "standardsHash" character varying NOT NULL, "score" integer NOT NULL, "result" jsonb NOT NULL, CONSTRAINT "PK_57fb44575f3a632424433c8edb4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d239a10bdefdca9f286369fc0a" ON "analysis_reports"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_422bac0f018e3b4af911ad606f" ON "analysis_reports"  ("employeeId", "periodStart", "periodEnd", "standardsHash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organizationId" uuid NOT NULL, "actorId" uuid NOT NULL, "action" character varying NOT NULL, "targetEmployeeId" uuid, CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2d031e6155834882f54dcd6b4f" ON "audit_logs"  ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9885c0f9a2e4081ebae4313d87" ON "audit_logs"  ("organizationId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD CONSTRAINT "FK_737991e10350d9626f592894cef" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD CONSTRAINT "FK_114e0dcfc1b75a6e39ff7115dab" FOREIGN KEY ("managerId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD CONSTRAINT "FK_85a98d9b741abb1511c2bd15d76" FOREIGN KEY ("deskId") REFERENCES "desks"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contacts" ADD CONSTRAINT "FK_f4809f4f9ad4a220959788def42" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "deals" ADD CONSTRAINT "FK_8824c76128d5ed303cec18e4d71" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "deals" ADD CONSTRAINT "FK_384bbfa448d2c6951031c58de87" FOREIGN KEY ("ownerId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "activities" ADD CONSTRAINT "FK_3796424c86de22eb79365d5f898" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "activities" ADD CONSTRAINT "FK_03bf10281d130b41275928afe1a" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "activities" ADD CONSTRAINT "FK_69986e48aa4993df29847ccd80a" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD CONSTRAINT "FK_af5d6d0f88d2002d9e9b0d12a4b" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD CONSTRAINT "FK_4d5c77e1b081638da5c4248ac4a" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "analysis_reports" ADD CONSTRAINT "FK_7c613b723c54939af80618b7ab2" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "audit_logs" ADD CONSTRAINT "FK_2dc33f7f3c22e2e7badafca1d12" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "audit_logs" DROP CONSTRAINT "FK_2dc33f7f3c22e2e7badafca1d12"`,
    );
    await queryRunner.query(
      `ALTER TABLE "analysis_reports" DROP CONSTRAINT "FK_7c613b723c54939af80618b7ab2"`,
    );
    await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "FK_4d5c77e1b081638da5c4248ac4a"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "FK_af5d6d0f88d2002d9e9b0d12a4b"`);
    await queryRunner.query(
      `ALTER TABLE "activities" DROP CONSTRAINT "FK_69986e48aa4993df29847ccd80a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "activities" DROP CONSTRAINT "FK_03bf10281d130b41275928afe1a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "activities" DROP CONSTRAINT "FK_3796424c86de22eb79365d5f898"`,
    );
    await queryRunner.query(`ALTER TABLE "deals" DROP CONSTRAINT "FK_384bbfa448d2c6951031c58de87"`);
    await queryRunner.query(`ALTER TABLE "deals" DROP CONSTRAINT "FK_8824c76128d5ed303cec18e4d71"`);
    await queryRunner.query(
      `ALTER TABLE "contacts" DROP CONSTRAINT "FK_f4809f4f9ad4a220959788def42"`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" DROP CONSTRAINT "FK_85a98d9b741abb1511c2bd15d76"`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" DROP CONSTRAINT "FK_114e0dcfc1b75a6e39ff7115dab"`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" DROP CONSTRAINT "FK_737991e10350d9626f592894cef"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_9885c0f9a2e4081ebae4313d87"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_2d031e6155834882f54dcd6b4f"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_422bac0f018e3b4af911ad606f"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d239a10bdefdca9f286369fc0a"`);
    await queryRunner.query(`DROP TABLE "analysis_reports"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c234bfe7898b5a752ea3f96ae1"`);
    await queryRunner.query(`DROP TABLE "standards"`);
    await queryRunner.query(`DROP TYPE "public"."metric_key"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6891c2cc480d83a18f56ed241d"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a9a5a9fada64fc56e2aaf2f946"`);
    await queryRunner.query(`DROP TABLE "tasks"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5c9d00ef940659675737454eae"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b8168e2c3e209999463d40cead"`);
    await queryRunner.query(`DROP TABLE "activities"`);
    await queryRunner.query(`DROP TYPE "public"."activity_type"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_df3c501062c66a3bab36971c19"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d9d02e1c6a8746af7b565df55c"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_06dfc4ea0eb80fd2445dd31aac"`);
    await queryRunner.query(`DROP TABLE "deals"`);
    await queryRunner.query(`DROP TYPE "public"."deal_stage"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_17e19c05cb1da4070f68f83c8e"`);
    await queryRunner.query(`DROP TABLE "contacts"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cfa7d558ce458748965fca390d"`);
    await queryRunner.query(`DROP TABLE "companies"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_abdeaa85e3452405517863b5a2"`);
    await queryRunner.query(`DROP TABLE "employees"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_febe9b55eb60ab6204808d7153"`);
    await queryRunner.query(`DROP TABLE "desks"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f3d6aea8fcca58182b2e80ce97"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
    await queryRunner.query(`DROP TABLE "organizations"`);
  }
}
