import { LAMPORTS_PER_SOL, SystemProgram } from "@solana/web3.js";

import {
  approveWithBothMembers,
  createVaultProposal,
  executeVaultProposal,
} from "../lib/proposals.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { printBalance } from "../lib/solana.js";
import { loadState, requireAddress } from "../lib/state.js";
import { VAULT_INDEX } from "../lib/squads.js";

const FIRST_PAYMENT = Math.round(0.005 * LAMPORTS_PER_SOL);
const SECOND_PAYMENT = Math.round(0.007 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const firstRecipient = await loadOrCreateKeypair(state.secondRecipientKeypairPath);
const secondRecipient = await loadOrCreateKeypair(state.thirdRecipientKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = requireAddress(state, "vaultPda");

console.log("Lesson 10: multi-party payment");

const neededLamports = FIRST_PAYMENT + SECOND_PAYMENT;
const vaultBalance = await connection.getBalance(vaultPda);
if (vaultBalance < neededLamports) {
  throw new Error("Vault needs more SOL. Run pnpm lesson:03 first.");
}

const proposal = await createVaultProposal({
  connection,
  creator,
  multisigPda,
  vaultIndex: VAULT_INDEX,
  instructions: [
    SystemProgram.transfer({
      fromPubkey: vaultPda,
      toPubkey: firstRecipient.publicKey,
      lamports: FIRST_PAYMENT,
    }),
    SystemProgram.transfer({
      fromPubkey: vaultPda,
      toPubkey: secondRecipient.publicKey,
      lamports: SECOND_PAYMENT,
    }),
  ],
  memo: "Squads sandbox: one proposal paying two recipients",
});

await approveWithBothMembers({
  connection,
  feePayer: creator,
  creator,
  secondMember,
  multisigPda,
  transactionIndex: proposal.transactionIndex,
});

console.log("\nExecuting multi-party payment...");
await executeVaultProposal({
  connection,
  feePayer: creator,
  executor: creator,
  multisigPda,
  transactionIndex: proposal.transactionIndex,
});

console.log("\nBalances");
await printBalance(connection, vaultPda, "Vault 0");
await printBalance(connection, firstRecipient.publicKey, "Second recipient");
await printBalance(connection, secondRecipient.publicKey, "Third recipient");
console.log("\nNext: pnpm lesson:11");
