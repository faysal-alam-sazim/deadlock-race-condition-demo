import { Body, Controller, Post } from "@nestjs/common";

import { DepositDto, TransferDto, WithdrawDto } from "./wallets.dtos";
import { WalletsService } from "./wallets.service";

@Controller("wallets")
export class WalletsController {
  constructor(private readonly walletsService: WalletsService) {}

  @Post("deposit")
  deposit(@Body() depositDto: DepositDto) {
    return this.walletsService.deposit(depositDto.walletId, depositDto.amount);
  }

  @Post("withdraw")
  withdraw(@Body() withdrawDto: WithdrawDto) {
    return this.walletsService.withdraw(withdrawDto.walletId, withdrawDto.amount);
  }

  @Post("transfer")
  transfer(@Body() transferDto: TransferDto) {
    return this.walletsService.transfer(
      transferDto.fromWalletId,
      transferDto.toWalletId,
      transferDto.amount,
    );
  }
}
