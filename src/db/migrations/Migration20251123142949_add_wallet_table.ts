import { Migration } from "@mikro-orm/migrations";

export class Migration20251123142949_add_wallet_table extends Migration {
  async up(): Promise<void> {
    this.addSql(
      'create table "wallets" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "balance" numeric(10,2) not null default 0, "user_id" int not null);',
    );

    this.addSql(
      'alter table "wallets" add constraint "wallets_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade;',
    );

    this.addSql(
      'alter table "audit_logs" alter column "actor_id" type varchar(255) using ("actor_id"::varchar(255));',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists "wallets" cascade;');

    this.addSql(
      'alter table "audit_logs" alter column "actor_id" type int4 using ("actor_id"::int4);',
    );
  }
}
