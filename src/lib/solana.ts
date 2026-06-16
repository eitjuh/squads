import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  TransactionSignature,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

import { explorerTx, sol } from "./format.js";

const AIRDROP_TARGET_SOL = 1;
const AIRDROP_REQUEST_SOL = 1;
const RPC_RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000];

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isRateLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("429") || message.toLowerCase().includes("rate limit");
}

export async function withRpcRetry<T>(
  operation: () => Promise<T>,
  label = "RPC request",
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= RPC_RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRateLimitError(error) || attempt === RPC_RETRY_DELAYS_MS.length) {
        throw error;
      }

      const delay = RPC_RETRY_DELAYS_MS[attempt];
      console.log(`${label} hit RPC rate limit. Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }

  throw lastError;
}

export async function confirmSignature(
  connection: Connection,
  signature: TransactionSignature,
): Promise<void> {
  await withRpcRetry(async () => {
    const latestBlockhash = await connection.getLatestBlockhash();
    await connection.confirmTransaction(
      {
        signature,
        ...latestBlockhash,
      },
      "confirmed",
    );
  }, "Transaction confirmation");

  await withRpcRetry(async () => {
    const { value } = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = value[0];

    if (!status) {
      throw new Error(`Missing status for transaction ${signature}.`);
    }

    if (status.err) {
      throw new Error(
        `Transaction ${signature} was confirmed but failed on-chain: ${JSON.stringify(status.err)}`,
      );
    }
  }, "Transaction status check");

  console.log(`Signature: ${signature}`);
  console.log(`Explorer:  ${explorerTx(signature)}`);
}

export async function sendAndConfirmTransactionWithRetry(
  connection: Connection,
  transaction: Transaction,
  signers: Keypair[],
  label = "Transaction",
): Promise<string> {
  return withRpcRetry(
    () =>
      sendAndConfirmTransaction(connection, transaction, signers, {
        commitment: "confirmed",
      }),
    label,
  );
}

export async function ensureDevnetSol(
  connection: Connection,
  keypair: Keypair,
  label: string,
): Promise<void> {
  const balance = await connection.getBalance(keypair.publicKey);
  if (balance >= AIRDROP_TARGET_SOL * LAMPORTS_PER_SOL) {
    console.log(`${label} already has ${sol(balance)}.`);
    return;
  }

  console.log(`Requesting ${AIRDROP_REQUEST_SOL} devnet SOL for ${label}...`);
  try {
    const signature = await connection.requestAirdrop(
      keypair.publicKey,
      AIRDROP_REQUEST_SOL * LAMPORTS_PER_SOL,
    );
    await confirmSignature(connection, signature);
  } catch (error) {
    throw new Error(
      [
        `Devnet airdrop failed for ${label} (${keypair.publicKey.toBase58()}).`,
        "Devnet faucets are often rate limited or temporarily unavailable.",
        "Fund this address with devnet SOL from https://faucet.solana.com, then rerun pnpm lesson:00.",
      ].join(" "),
      { cause: error },
    );
  }
}

export async function printBalance(
  connection: Connection,
  address: PublicKey,
  label: string,
): Promise<void> {
  const balance = await connection.getBalance(address);
  console.log(`${label}: ${sol(balance)}`);
}
