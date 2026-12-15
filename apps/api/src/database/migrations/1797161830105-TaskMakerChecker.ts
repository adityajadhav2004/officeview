import { MigrationInterface, QueryRunner } from 'typeorm';

export class TaskMakerChecker1797161830105 implements MigrationInterface {
  name = 'TaskMakerChecker1797161830105';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" ADD "createdById" uuid`);
    await queryRunner.query(`ALTER TABLE "tasks" ADD "checkerId" uuid`);
    await queryRunner.query(`ALTER TABLE "tasks" ADD "verifiedAt" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "tasks" ADD "verifiedById" uuid`);
    await queryRunner.query(
      `CREATE INDEX "IDX_905b150d2bc33f4b7e3df716ca" ON "tasks"  ("checkerId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD CONSTRAINT "FK_660898d912c6e71107e9ef8f38d" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD CONSTRAINT "FK_905b150d2bc33f4b7e3df716ca9" FOREIGN KEY ("checkerId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "FK_905b150d2bc33f4b7e3df716ca9"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "FK_660898d912c6e71107e9ef8f38d"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_905b150d2bc33f4b7e3df716ca"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "verifiedById"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "verifiedAt"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "checkerId"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "createdById"`);
  }
}
