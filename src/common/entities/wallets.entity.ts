import {
  Entity,
  EntityRepositoryType,
  ManyToOne,
  PrimaryKey,
  Property,
} from "@mikro-orm/postgresql";

import { CustomBaseEntity } from "./custom-base.entity";
import { User } from "./users.entity";
import { WalletsRepository } from "@/modules/wallets/wallets.repository";

@Entity({
  tableName: "wallets",
  repository: () => WalletsRepository,
})
export class Wallet extends CustomBaseEntity {
  [EntityRepositoryType]?: WalletsRepository;

  @PrimaryKey({ autoincrement: true })
  id!: number;

  @Property({
    type: "decimal",
    precision: 10,
    scale: 2,
    default: 0,
  })
  balance!: number;

  @ManyToOne(() => User, {
    nullable: false,
    deleteRule: "cascade",
  })
  user!: User;
}
