import { Module } from "@nestjs/common";

import { MikroOrmModule } from "@mikro-orm/nestjs";

import { Wallet } from "@/common/entities/wallets.entity";

import { WalletsController } from "./wallets.controller";
// import { WalletsRepository } from "./wallets.repository";
import { WalletsService } from "./wallets.service";

@Module({
  imports: [MikroOrmModule.forFeature([Wallet])],
  controllers: [WalletsController],
  providers: [WalletsService],
})
export class WalletsModule {}
