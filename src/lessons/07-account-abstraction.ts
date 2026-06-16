import {
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";

import { line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { printBalance } from "../lib/solana.js";
import { loadState, requireAddress } from "../lib/state.js";

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const recipient = await loadOrCreateKeypair(state.recipientKeypairPath);
const vaultPda = requireAddress(state, "vaultPda");

console.log("Lesson 07: account abstraction");
line("Member key", creator.publicKey.toBase58());
line("Vault PDA", vaultPda.toBase58());

console.log("\nBalances");
await printBalance(connection, creator.publicKey, "Creator");
await printBalance(connection, vaultPda, "Vault");
await printBalance(connection, recipient.publicKey, "Recipient");

console.log(
  "\nTrying to spend from the vault directly with the creator key. This should fail before it reaches the chain because the vault PDA is the required signer, not the member.",
);

const directSpend = new Transaction().add(
  SystemProgram.transfer({
    fromPubkey: vaultPda,
    toPubkey: recipient.publicKey,
    lamports: Math.round(0.001 * LAMPORTS_PER_SOL),
  }),
);

try {
  await connection.sendTransaction(directSpend, [creator]);
  throw new Error("Unexpectedly sent a direct vault spend.");
} catch (error) {
  console.log("\nExpected failure:");
  console.log(error instanceof Error ? error.message : String(error));
}

console.log(
  "\nThat is the account-abstraction boundary: members approve intent, and the Squads program executes from the vault PDA after consensus.",
);
console.log("\nNext: pnpm lesson:08");
