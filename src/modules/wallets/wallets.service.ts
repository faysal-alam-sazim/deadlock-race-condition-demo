import { Injectable, Logger, NotFoundException, BadRequestException } from "@nestjs/common";

import { WalletsRepository } from "./wallets.repository";

@Injectable()
export class WalletsService {
  private readonly logger = new Logger(WalletsService.name);

  constructor(private readonly walletsRepository: WalletsRepository) {}

  /**
   * RACE CONDITION: Read-Modify-Write without locking
   * Multiple concurrent deposits will read the same balance and overwrite each other
   */
  async deposit(walletId: number, amount: number) {
    this.logger.log(`[DEPOSIT START] WalletId: ${walletId}, Amount: ${amount}`);

    if (amount <= 0) {
      throw new BadRequestException("Amount must be positive");
    }

    // STEP 1: Read wallet (no lock)
    const wallet = await this.walletsRepository.findOne({ id: walletId });

    if (!wallet) {
      throw new NotFoundException(`Wallet ${walletId} not found`);
    }

    const currentBalance = Number(wallet.balance);
    this.logger.log(`[DEPOSIT READ] WalletId: ${walletId}, Current Balance: ${currentBalance}`);

    // STEP 2: Simulate some processing time (makes race condition more likely)
    await this.simulateProcessing();

    // STEP 3: Calculate new balance based on OLD data
    const newBalance = currentBalance + amount;
    this.logger.log(`[DEPOSIT CALCULATE] WalletId: ${walletId}, New Balance: ${newBalance}`);

    // STEP 4: Write back (this will overwrite concurrent updates)
    wallet.balance = newBalance;
    await this.walletsRepository.getEntityManager().flush();

    this.logger.log(`[DEPOSIT COMPLETE] WalletId: ${walletId}, Final Balance: ${wallet.balance}`);

    return {
      walletId: wallet.id,
      balance: wallet.balance,
      message: "Deposit successful",
    };
  }

  /**
   * RACE CONDITION: Insufficient balance check can be bypassed
   * Multiple withdrawals can all pass the balance check before any completes
   */
  async withdraw(walletId: number, amount: number) {
    this.logger.log(`[WITHDRAW START] WalletId: ${walletId}, Amount: ${amount}`);

    if (amount <= 0) {
      throw new BadRequestException("Amount must be positive");
    }

    // STEP 1: Read wallet (no lock)
    const wallet = await this.walletsRepository.findOne({ id: walletId });

    if (!wallet) {
      throw new NotFoundException(`Wallet ${walletId} not found`);
    }

    const currentBalance = Number(wallet.balance);
    this.logger.log(`[WITHDRAW READ] WalletId: ${walletId}, Current Balance: ${currentBalance}`);

    // STEP 2: Check balance (RACE CONDITION: multiple requests can all pass this check)
    if (currentBalance < amount) {
      throw new BadRequestException("Insufficient balance");
    }

    // STEP 3: Simulate processing
    await this.simulateProcessing();

    // STEP 4: Calculate and write (can cause negative balance)
    const newBalance = currentBalance - amount;
    this.logger.log(`[WITHDRAW CALCULATE] WalletId: ${walletId}, New Balance: ${newBalance}`);

    wallet.balance = newBalance;
    await this.walletsRepository.getEntityManager().flush();

    this.logger.log(`[WITHDRAW COMPLETE] WalletId: ${walletId}, Final Balance: ${wallet.balance}`);

    return {
      walletId: wallet.id,
      balance: wallet.balance,
      message: "Withdrawal successful",
    };
  }

  /**
   * DEADLOCK POTENTIAL: Locking wallets in different orders
   * Transfer A->B and B->A simultaneously can cause deadlock
   */
  async transfer(fromWalletId: number, toWalletId: number, amount: number) {
    this.logger.log(`[TRANSFER START] From: ${fromWalletId}, To: ${toWalletId}, Amount: ${amount}`);

    if (amount <= 0) {
      throw new BadRequestException("Amount must be positive");
    }

    if (fromWalletId === toWalletId) {
      throw new BadRequestException("Cannot transfer to the same wallet");
    }

    // DEADLOCK: Loading wallets in parameter order can cause circular wait
    // Transaction 1: locks wallet A, tries to lock wallet B
    // Transaction 2: locks wallet B, tries to lock wallet A

    this.logger.log(`[TRANSFER] Attempting to load wallet ${fromWalletId}`);
    const fromWallet = await this.walletsRepository.findOne({ id: fromWalletId });

    if (!fromWallet) {
      throw new NotFoundException(`Source wallet ${fromWalletId} not found`);
    }

    this.logger.log(`[TRANSFER] Locked wallet ${fromWalletId}, Balance: ${fromWallet.balance}`);

    // Delay increases chance of deadlock
    await this.simulateProcessing();

    this.logger.log(`[TRANSFER] Attempting to load wallet ${toWalletId}`);
    const toWallet = await this.walletsRepository.findOne({ id: toWalletId });

    if (!toWallet) {
      throw new NotFoundException(`Destination wallet ${toWalletId} not found`);
    }

    this.logger.log(`[TRANSFER] Locked wallet ${toWalletId}, Balance: ${toWallet.balance}`);

    // Check balance
    const fromBalance = Number(fromWallet.balance);
    if (fromBalance < amount) {
      throw new BadRequestException("Insufficient balance in source wallet");
    }

    // Perform transfer
    fromWallet.balance = fromBalance - amount;
    toWallet.balance = Number(toWallet.balance) + amount;

    this.logger.log(
      `[TRANSFER] Updating balances - From: ${fromWallet.balance}, To: ${toWallet.balance}`,
    );

    await this.walletsRepository.getEntityManager().flush();

    this.logger.log(`[TRANSFER COMPLETE] From: ${fromWalletId}, To: ${toWalletId}`);

    return {
      fromWalletId: fromWallet.id,
      toWalletId: toWallet.id,
      fromBalance: fromWallet.balance,
      toBalance: toWallet.balance,
      message: "Transfer successful",
    };
  }

  /**
   * Simulates processing delay to increase likelihood of race conditions
   */
  private simulateProcessing(): Promise<void> {
    const delay = Math.floor(Math.random() * 50) + 20; // 20-70ms delay
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}
