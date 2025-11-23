import { Injectable } from "@nestjs/common";

import type { Wallet } from "@/common/entities/wallets.entity";
import { CustomSQLBaseRepository } from "@/common/repository/custom-sql-base.repository";

@Injectable()
export class WalletsRepository extends CustomSQLBaseRepository<Wallet> {}
