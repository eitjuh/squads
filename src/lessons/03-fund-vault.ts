import {
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";

import { explorerAddress, sol } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { printBalance } from "../lib/solana.js";
import { loadState, requireAddress } from "../lib/state.js";

const VAULT_TARGET_LAMPORTS = Math.round(0.2 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const vaultPda = requireAddress(state, "vaultPda");

console.log("Lesson 03: fund the Squads vault");
console.log(`Vault: ${vaultPda.toBase58()}`);
console.log(explorerAddress(vaultPda));

const currentVaultBalance = await connection.getBalance(vaultPda);
if (currentVaultBalance >= VAULT_TARGET_LAMPORTS) {
  console.log(`\nVault already has ${sol(currentVaultBalance)}.`);
} else {
  const lamportsNeeded = VAULT_TARGET_LAMPORTS - currentVaultBalance;
  console.log(`\nSending ${sol(lamportsNeeded)} from creator to vault...`);

  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: creator.publicKey,
      toPubkey: vaultPda,
      lamports: lamportsNeeded,
    }),
  );

  const signature = await sendAndConfirmTransaction(connection, transaction, [creator], {
    commitment: "confirmed",
  });

  console.log(`Signature: ${signature}`);
}

console.log("\nBalances");
await printBalance(connection, creator.publicKey, "Creator");
await printBalance(connection, vaultPda, "Vault");

console.log("\nNext: pnpm lesson:04");
