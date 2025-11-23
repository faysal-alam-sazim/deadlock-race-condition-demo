import type { EntityManager } from "@mikro-orm/core";
import { Seeder } from "@mikro-orm/seeder";

import { CreateTestUser } from "./create-test-user";
import { CreateWalletSeeder } from "./create-wallet";
import { RolesAndPermissionsSeeder } from "./roles-and-permissions-seeder";

export class DevDatabaseSeeder extends Seeder {
  run(em: EntityManager): Promise<void> {
    return this.call(em, [RolesAndPermissionsSeeder, CreateTestUser, CreateWalletSeeder]);
  }
}
