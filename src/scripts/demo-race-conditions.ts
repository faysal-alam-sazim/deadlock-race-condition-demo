import axios from "axios";

const API_BASE_URL = "http://localhost:5000/api/v1"; // Adjust to your server URL

// Helper to make API calls
const api = {
  deposit: (walletId: number, amount: number) =>
    axios.post(`${API_BASE_URL}/wallets/deposit`, { walletId, amount }),

  withdraw: (walletId: number, amount: number) =>
    axios.post(`${API_BASE_URL}/wallets/withdraw`, { walletId, amount }),

  transfer: (fromWalletId: number, toWalletId: number, amount: number) =>
    axios.post(`${API_BASE_URL}/wallets/transfer`, { fromWalletId, toWalletId, amount }),
};

// Color codes for terminal output
const colors = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
};

function log(color: keyof typeof colors, message: string) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * DEMO 1: Concurrent Deposits - Lost Updates
 * Expected: Balance increases by $100 (10 deposits × $10)
 * Actual: Some deposits will be lost due to race condition
 */
async function demoConcurrentDeposits(walletId: number) {
  log("cyan", "\n" + "=".repeat(70));
  log("cyan", "DEMO 1: CONCURRENT DEPOSITS - LOST UPDATES");
  log("cyan", "=".repeat(70));

  const depositAmount = 10;
  const numberOfDeposits = 10;
  const expectedIncrease = depositAmount * numberOfDeposits;

  log("yellow", `\nWallet ID: ${walletId}`);
  log("yellow", `Making ${numberOfDeposits} concurrent deposits of $${depositAmount} each`);
  log("yellow", `Expected total increase: $${expectedIncrease}\n`);

  const startTime = Date.now();

  // Make concurrent deposits
  const deposits = Array.from({ length: numberOfDeposits }, (_, i) =>
    api
      .deposit(walletId, depositAmount)
      .then((res) => {
        log("green", `✓ Deposit ${i + 1} completed: Balance = $${res.data.balance}`);
        return res.data.balance;
      })
      .catch((err) => {
        log("red", `✗ Deposit ${i + 1} failed: ${err.message}`);
        return null;
      }),
  );

  const results = await Promise.all(deposits);
  const finalBalance = results.filter((b) => b !== null).pop() || 0;

  const duration = Date.now() - startTime;

  log("magenta", "\n--- RESULTS ---");
  log("magenta", `Execution time: ${duration}ms`);
  log("magenta", `Final balance: $${finalBalance}`);
  log("red", `⚠️  RACE CONDITION: Some deposits may have been lost!`);
  log("red", `    Check the individual balances above - they should increase by $10 each time,`);
  log("red", `    but you'll see some deposits don't increase the balance at all.`);
}

/**
 * DEMO 2: Concurrent Withdrawals - Overdraft
 * Expected: Only withdrawals that don't exceed balance should succeed
 * Actual: All withdrawals might pass the balance check, causing negative balance
 */
async function demoConcurrentWithdrawals(walletId: number) {
  log("cyan", "\n" + "=".repeat(70));
  log("cyan", "DEMO 2: CONCURRENT WITHDRAWALS - OVERDRAFT");
  log("cyan", "=".repeat(70));

  const withdrawAmount = 70;
  const numberOfWithdrawals = 5;

  log("yellow", `\nWallet ID: ${walletId}`);
  log("yellow", `Making ${numberOfWithdrawals} concurrent withdrawals of $${withdrawAmount} each`);
  log("yellow", `If wallet has $100, only 3 withdrawals should succeed\n`);

  const startTime = Date.now();

  const withdrawals = Array.from({ length: numberOfWithdrawals }, (_, i) =>
    api
      .withdraw(walletId, withdrawAmount)
      .then((res) => {
        log("green", `✓ Withdrawal ${i + 1} completed: Balance = $${res.data.balance}`);
        return { success: true, balance: res.data.balance };
      })
      .catch((err) => {
        log("red", `✗ Withdrawal ${i + 1} failed: ${err.response?.data?.message || err.message}`);
        return { success: false, balance: null };
      }),
  );

  const results = await Promise.all(withdrawals);
  const successCount = results.filter((r) => r.success).length;
  const finalBalance = results.find((r) => r.success)?.balance;

  const duration = Date.now() - startTime;

  log("magenta", "\n--- RESULTS ---");
  log("magenta", `Execution time: ${duration}ms`);
  log("magenta", `Successful withdrawals: ${successCount}/${numberOfWithdrawals}`);
  log("magenta", `Final balance: $${finalBalance}`);

  if (finalBalance !== null && finalBalance < 0) {
    log("red", `🚨 CRITICAL: OVERDRAFT DETECTED! Balance is negative: $${finalBalance}`);
  } else if (successCount > 3) {
    log("red", `⚠️  RACE CONDITION: More withdrawals succeeded than should have!`);
  }
}

/**
 * DEMO 3: Bidirectional Transfers - Deadlock
 * Expected: One transfer waits for the other, or deadlock is detected
 * Actual: May cause deadlock or race conditions on both wallets
 */
async function demoBidirectionalTransfers(walletA: number, walletB: number) {
  log("cyan", "\n" + "=".repeat(70));
  log("cyan", "DEMO 3: BIDIRECTIONAL TRANSFERS - DEADLOCK POTENTIAL");
  log("cyan", "=".repeat(70));

  const transferAmount = 50;

  log("yellow", `\nWallet A ID: ${walletA}`);
  log("yellow", `Wallet B ID: ${walletB}`);
  log("yellow", `Transfer 1: A → B ($${transferAmount})`);
  log("yellow", `Transfer 2: B → A ($${transferAmount})`);
  log("yellow", `These happen simultaneously...\n`);

  const startTime = Date.now();

  const transfers = await Promise.allSettled([
    api
      .transfer(walletA, walletB, transferAmount)
      .then((res) => {
        log(
          "green",
          `✓ Transfer A→B completed: A=$${res.data.fromBalance}, B=$${res.data.toBalance}`,
        );
        return res.data;
      })
      .catch((err) => {
        log("red", `✗ Transfer A→B failed: ${err.response?.data?.message || err.message}`);
        throw err;
      }),

    api
      .transfer(walletB, walletA, transferAmount)
      .then((res) => {
        log(
          "green",
          `✓ Transfer B→A completed: B=$${res.data.fromBalance}, A=$${res.data.toBalance}`,
        );
        return res.data;
      })
      .catch((err) => {
        log("red", `✗ Transfer B→A failed: ${err.response?.data?.message || err.message}`);
        throw err;
      }),
  ]);

  const duration = Date.now() - startTime;

  log("magenta", "\n--- RESULTS ---");
  log("magenta", `Execution time: ${duration}ms`);
  log("magenta", `Transfer 1 (A→B): ${transfers[0].status}`);
  log("magenta", `Transfer 2 (B→A): ${transfers[1].status}`);

  log("red", `⚠️  DEADLOCK POTENTIAL: In production with database locks,`);
  log("red", `    these transfers could deadlock if they lock rows in different orders.`);
  log("red", `    One transaction locks A and waits for B, while the other`);
  log("red", `    locks B and waits for A - creating a circular dependency.`);
}

/**
 * DEMO 4: High Concurrency Stress Test
 */
async function demoHighConcurrency(walletId: number) {
  log("cyan", "\n" + "=".repeat(70));
  log("cyan", "DEMO 4: HIGH CONCURRENCY STRESS TEST");
  log("cyan", "=".repeat(70));

  const operations = 50;
  log("yellow", `\nWallet ID: ${walletId}`);
  log("yellow", `Making ${operations} concurrent operations (25 deposits + 25 withdrawals of $5)`);
  log("yellow", `Expected: Balance should remain unchanged`);
  log("yellow", `Actual: Race conditions will cause discrepancies\n`);

  const startTime = Date.now();

  const promises = [
    ...Array.from({ length: 25 }, (_, i) =>
      api
        .deposit(walletId, 5)
        .then((res) => ({ type: "deposit", index: i, balance: res.data.balance }))
        .catch((err) => ({ type: "deposit", index: i, error: err.message })),
    ),
    ...Array.from({ length: 25 }, (_, i) =>
      api
        .withdraw(walletId, 5)
        .then((res) => ({ type: "withdraw", index: i, balance: res.data.balance }))
        .catch((err) => ({ type: "withdraw", index: i, error: err.message })),
    ),
  ];

  const results = await Promise.all(promises);
  const duration = Date.now() - startTime;

  const balances = results
    .filter((r): r is { type: string; index: number; balance: number } => "balance" in r)
    .map((r) => r.balance);

  const finalBalance = balances[balances.length - 1] || 0;

  log("magenta", "\n--- RESULTS ---");
  log("magenta", `Execution time: ${duration}ms`);
  log(
    "magenta",
    `Completed operations: ${results.filter((r) => "balance" in r).length}/${operations}`,
  );
  log("magenta", `Final balance: $${finalBalance}`);
  log("red", `⚠️  Check server logs to see the race conditions in action!`);
}

// Main execution
async function main() {
  log("blue", "\n╔════════════════════════════════════════════════════════════════════╗");
  log("blue", "║     WALLET RACE CONDITIONS & DEADLOCK DEMONSTRATION SCRIPT         ║");
  log("blue", "╚════════════════════════════════════════════════════════════════════╝\n");

  log("yellow", "Prerequisites:");
  log("yellow", "1. Ensure your NestJS server is running");
  log("yellow", "2. Create test wallets in the database with initial balance");
  log("yellow", "3. Update the wallet IDs below\n");

  // TODO: Update these with your actual wallet IDs
  const testWalletId = 1; // Wallet for deposits/withdrawals
  const walletA = 1; // Wallet A for transfers
  const walletB = 2; // Wallet B for transfers

  try {
    // Run demos sequentially
    await demoConcurrentDeposits(testWalletId);
    await delay(2000);

    await demoConcurrentWithdrawals(testWalletId);
    await delay(2000);

    await demoBidirectionalTransfers(walletA, walletB);
    await delay(2000);

    await demoHighConcurrency(testWalletId);

    log("green", "\n✅ All demos completed! Check the results above and server logs.\n");
  } catch (error) {
    log("red", `\n❌ Demo failed: ${error}\n`);
    log("yellow", "Make sure your server is running and wallet IDs exist in database.\n");
  }
}

// Run the script
main().catch(console.error);
