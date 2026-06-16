import {
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";

import {
  approveWithBothMembers,
  createVaultProposal,
  executeVaultProposal,
} from "../lib/proposals.js";
import { explorerAddress, sol } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { printBalance, sendAndConfirmTransactionWithRetry } from "../lib/solana.js";
import { loadState, requireAddress, saveState } from "../lib/state.js";
import { deriveVaultPda } from "../lib/squads.js";

const SECOND_VAULT_INDEX = 1;
const SECOND_VAULT_TARGET = Math.round(0.05 * LAMPORTS_PER_SOL);
const TRANSFER_LAMPORTS = Math.round(0.01 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const recipient = await loadOrCreateKeypair(state.thirdRecipientKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const secondVaultPda = deriveVaultPda(multisigPda, SECOND_VAULT_INDEX);

console.log("Lesson 09: sub-accounts with vault index 1");
console.log(`Vault 1 PDA: ${secondVaultPda.toBase58()}`);
console.log(explorerAddress(secondVaultPda));

const secondVaultBalance = await connection.getBalance(secondVaultPda);
if (secondVaultBalance < SECOND_VAULT_TARGET) {
  const lamportsNeeded = SECOND_VAULT_TARGET - secondVaultBalance;
  console.log(`\nFunding vault 1 with ${sol(lamportsNeeded)}...`);

  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: creator.publicKey,
      toPubkey: secondVaultPda,
      lamports: lamportsNeeded,
    }),
  );
  const signature = await sendAndConfirmTransactionWithRetry(
    connection,
    transaction,
    [creator],
    "Vault 1 funding",
  );
  console.log(`Funding signature: ${signature}`);
}

const proposal = await createVaultProposal({
  connection,
  creator,
  multisigPda,
  vaultIndex: SECOND_VAULT_INDEX,
  instructions: [
    SystemProgram.transfer({
      fromPubkey: secondVaultPda,
      toPubkey: recipient.publicKey,
      lamports: TRANSFER_LAMPORTS,
    }),
  ],
  memo: "Squads sandbox: transfer from vault index 1",
});

await approveWithBothMembers({
  connection,
  feePayer: creator,
  creator,
  secondMember,
  multisigPda,
  transactionIndex: proposal.transactionIndex,
});

console.log("\nExecuting from vault index 1...");
await executeVaultProposal({
  connection,
  feePayer: creator,
  executor: creator,
  multisigPda,
  transactionIndex: proposal.transactionIndex,
});

state.secondVaultPda = secondVaultPda.toBase58();
await saveState(state);

console.log("\nBalances");
await printBalance(connection, secondVaultPda, "Vault 1");
await printBalance(connection, recipient.publicKey, "Third recipient");
console.log("\nNext: pnpm lesson:10");
