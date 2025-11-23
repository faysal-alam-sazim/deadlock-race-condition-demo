import type { EntityManager } from "@mikro-orm/core";
import { Seeder } from "@mikro-orm/seeder";

import { User } from "@/common/entities/users.entity";
import { Wallet } from "@/common/entities/wallets.entity";

export class CreateWalletSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const user = await em.findOneOrFail(User, { email: "test@test.app" });

    const wallet = em.create(Wallet, {
      user,
      balance: 1000,
    });

    em.persist(wallet);

    const secondUser = await em.findOneOrFail(User, { email: "test2@test.app" });

    const secondWallet = em.create(Wallet, {
      user: secondUser,
      balance: 1000,
    });

    em.persist(secondWallet);

    await em.flush();
  }
}
