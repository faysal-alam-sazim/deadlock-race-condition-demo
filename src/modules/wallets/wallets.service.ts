import { Injectable, Logger, NotFoundException, BadRequestException } from "@nestjs/common";

import { EntityManager, LockMode } from "@mikro-orm/postgresql";

import { WalletsRepository } from "./wallets.repository";
import { Wallet } from "@/common/entities/wallets.entity";

@Injectable()
export class WalletsService {
  private readonly logger = new Logger(WalletsService.name);

  constructor(
    private readonly walletsRepository: WalletsRepository,
    private readonly em: EntityManager,
  ) {}

  /**
   * FIXED: Using Pessimistic Locking (SELECT ... FOR UPDATE)
   * This locks the row until the transaction completes, preventing race conditions
   */
  deposit(walletId: number, amount: number) {
    this.logger.log(`[DEPOSIT START] WalletId: ${walletId}, Amount: ${amount}`);

    if (amount <= 0) {
      throw new BadRequestException("Amount must be positive");
    }

    // Wrap in transaction with pessimistic lock
    return this.em.transactional(async (em) => {
      this.logger.log(`[DEPOSIT] Acquiring lock on wallet ${walletId}`);

      // SELECT ... FOR UPDATE - locks the row for this transaction
      const wallet = await em.findOne(
        Wallet,
        { id: walletId },
        {
          lockMode: LockMode.PESSIMISTIC_WRITE, // This creates SELECT ... FOR UPDATE
          populate: false,
        },
      );

      if (!wallet) {
        throw new NotFoundException(`Wallet ${walletId} not found`);
      }

      const currentBalance = Number(wallet.balance);
      this.logger.log(`[DEPOSIT LOCKED] WalletId: ${walletId}, Balance: ${currentBalance}`);

      // Simulate processing (other transactions will wait here)
      await this.simulateProcessing();

      // Update balance
      const newBalance = currentBalance + amount;
      wallet.balance = newBalance;

      this.logger.log(`[DEPOSIT] Updating balance to ${newBalance}`);

      // Flush changes (commit happens automatically at end of transactional)
      await em.flush();

      this.logger.log(`[DEPOSIT COMPLETE] WalletId: ${walletId}, Final Balance: ${wallet.balance}`);

      return {
        walletId: wallet.id,
        balance: wallet.balance,
        message: "Deposit successful",
      };
    });
  }

  /**
   * FIXED: Using Pessimistic Locking
   * Prevents multiple withdrawals from bypassing balance check
   */
  withdraw(walletId: number, amount: number) {
    this.logger.log(`[WITHDRAW START] WalletId: ${walletId}, Amount: ${amount}`);

    if (amount <= 0) {
      throw new BadRequestException("Amount must be positive");
    }

    return this.em.transactional(async (em) => {
      this.logger.log(`[WITHDRAW] Acquiring lock on wallet ${walletId}`);

      // Lock the row
      const wallet = await em.findOne(
        Wallet,
        { id: walletId },
        {
          lockMode: LockMode.PESSIMISTIC_WRITE,
          populate: false,
        },
      );

      if (!wallet) {
        throw new NotFoundException(`Wallet ${walletId} not found`);
      }

      const currentBalance = Number(wallet.balance);
      this.logger.log(`[WITHDRAW LOCKED] WalletId: ${walletId}, Balance: ${currentBalance}`);

      // Check balance (now safe because row is locked)
      if (currentBalance < amount) {
        this.logger.log(`[WITHDRAW REJECTED] Insufficient balance`);
        throw new BadRequestException("Insufficient balance");
      }

      // Simulate processing
      await this.simulateProcessing();

      // Update balance
      const newBalance = currentBalance - amount;
      wallet.balance = newBalance;

      this.logger.log(`[WITHDRAW] Updating balance to ${newBalance}`);

      await em.flush();

      this.logger.log(
        `[WITHDRAW COMPLETE] WalletId: ${walletId}, Final Balance: ${wallet.balance}`,
      );

      return {
        walletId: wallet.id,
        balance: wallet.balance,
        message: "Withdrawal successful",
      };
    });
  }

  /**
   * FIXED: Deadlock Prevention using Ordered Locking
   * Always acquire locks in the same order (by ID) to prevent circular wait
   */
  transfer(fromWalletId: number, toWalletId: number, amount: number) {
    this.logger.log(`[TRANSFER START] From: ${fromWalletId}, To: ${toWalletId}, Amount: ${amount}`);

    if (amount <= 0) {
      throw new BadRequestException("Amount must be positive");
    }

    if (fromWalletId === toWalletId) {
      throw new BadRequestException("Cannot transfer to the same wallet");
    }

    return this.em.transactional(async (em) => {
      // CRITICAL: Lock wallets in ascending order by ID to prevent deadlock
      const [firstId, secondId] =
        fromWalletId < toWalletId ? [fromWalletId, toWalletId] : [toWalletId, fromWalletId];

      this.logger.log(`[TRANSFER] Locking wallets in order: ${firstId}, then ${secondId}`);

      // Lock first wallet
      this.logger.log(`[TRANSFER] Acquiring lock on wallet ${firstId}`);
      const firstWallet = await em.findOne(
        Wallet,
        { id: firstId },
        {
          lockMode: LockMode.PESSIMISTIC_WRITE,
          populate: false,
        },
      );

      if (!firstWallet) {
        throw new NotFoundException(`Wallet ${firstId} not found`);
      }

      this.logger.log(`[TRANSFER] Locked wallet ${firstId}, Balance: ${firstWallet.balance}`);

      // Lock second wallet (no deadlock because always same order)
      this.logger.log(`[TRANSFER] Acquiring lock on wallet ${secondId}`);
      const secondWallet = await em.findOne(
        Wallet,
        { id: secondId },
        {
          lockMode: LockMode.PESSIMISTIC_WRITE,
          populate: false,
        },
      );

      if (!secondWallet) {
        throw new NotFoundException(`Wallet ${secondId} not found`);
      }

      this.logger.log(`[TRANSFER] Locked wallet ${secondId}, Balance: ${secondWallet.balance}`);

      // Now determine which is from/to
      const fromWallet = firstId === fromWalletId ? firstWallet : secondWallet;
      const toWallet = firstId === toWalletId ? firstWallet : secondWallet;

      // Simulate processing
      await this.simulateProcessing();

      // Check balance
      const fromBalance = Number(fromWallet.balance);
      if (fromBalance < amount) {
        this.logger.log(`[TRANSFER REJECTED] Insufficient balance in wallet ${fromWalletId}`);
        throw new BadRequestException("Insufficient balance in source wallet");
      }

      // Perform transfer
      fromWallet.balance = fromBalance - amount;
      toWallet.balance = Number(toWallet.balance) + amount;

      this.logger.log(
        `[TRANSFER] Updating balances - Wallet ${fromWalletId}: ${fromWallet.balance}, Wallet ${toWalletId}: ${toWallet.balance}`,
      );

      await em.flush();

      this.logger.log(`[TRANSFER COMPLETE] From: ${fromWalletId}, To: ${toWalletId}`);

      return {
        fromWalletId: fromWallet.id,
        toWalletId: toWallet.id,
        fromBalance: fromWallet.balance,
        toBalance: toWallet.balance,
        message: "Transfer successful",
      };
    });
  }

  /**
   * Simulates processing delay
   */
  private simulateProcessing(): Promise<void> {
    const delay = Math.floor(Math.random() * 50) + 20;
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}
