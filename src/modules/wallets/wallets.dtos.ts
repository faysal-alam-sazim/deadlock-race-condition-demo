import { IsNotEmpty, IsNumber } from "class-validator";

export class DepositDto {
  @IsNotEmpty()
  @IsNumber() // Changed from @IsString()
  walletId!: number;

  @IsNotEmpty()
  @IsNumber()
  amount!: number;
}

export class WithdrawDto {
  @IsNotEmpty()
  @IsNumber() // Changed from @IsString()
  walletId!: number;

  @IsNotEmpty()
  @IsNumber()
  amount!: number;
}

export class TransferDto {
  @IsNotEmpty()
  @IsNumber() // Changed from @IsString()
  fromWalletId!: number;

  @IsNotEmpty()
  @IsNumber() // Changed from @IsString()
  toWalletId!: number;

  @IsNotEmpty()
  @IsNumber()
  amount!: number;
}
