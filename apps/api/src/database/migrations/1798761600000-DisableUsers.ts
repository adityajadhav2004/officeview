import { MigrationInterface, QueryRunner } from 'typeorm';

export class DisableUsers1798761600000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "disabled" boolean NOT NULL DEFAULT false`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" DROP COLUMN "disabled"`);
  }
}
