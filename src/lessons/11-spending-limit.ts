import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

import { explorerAddress, line, sol } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { confirmSignature, printBalance } from "../lib/solana.js";
import { loadState, requireAddress, saveState } from "../lib/state.js";
import {
  bignumToBigInt,
  deriveSpendingLimitPda,
  getSpendingLimitAccount,
  multisig,
  VAULT_INDEX,
} from "../lib/squads.js";

const LIMIT_LAMPORTS = Math.round(0.03 * LAMPORTS_PER_SOL);
const SPEND_LAMPORTS = Math.round(0.01 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const recipient = await loadOrCreateKeypair(state.recipientKeypairPath);
const spendingLimitCreateKey = await loadOrCreateKeypair(
  state.spendingLimitCreateKeypairPath,
);
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = requireAddress(state, "vaultPda");
const spendingLimitPda = deriveSpendingLimitPda(
  multisigPda,
  spendingLimitCreateKey.publicKey,
);

console.log("Lesson 11: spending limit");
line("Spending limit PDA", spendingLimitPda.toBase58());
line("Allowed member", secondMember.publicKey.toBase58());
line("Allowed destination", recipient.publicKey.toBase58());
line("Daily limit", sol(LIMIT_LAMPORTS));
line("Spend amount", sol(SPEND_LAMPORTS));

const vaultBalance = await connection.getBalance(vaultPda);
if (vaultBalance < SPEND_LAMPORTS) {
  throw new Error("Vault needs more SOL. Run pnpm lesson:03 first.");
}

const existingLimit = await connection.getAccountInfo(spendingLimitPda);
if (!existingLimit) {
  console.log("\nCreating SOL spending limit...");
  const signature = await multisig.rpc.multisigAddSpendingLimit({
    connection,
    feePayer: creator,
    multisigPda,
    configAuthority: creator.publicKey,
    spendingLimit: spendingLimitPda,
    rentPayer: creator,
    createKey: spendingLimitCreateKey.publicKey,
    vaultIndex: VAULT_INDEX,
    mint: PublicKey.default,
    amount: BigInt(LIMIT_LAMPORTS),
    period: multisig.generated.Period.Day,
    members: [secondMember.publicKey],
    destinations: [recipient.publicKey],
    memo: "Squads sandbox: add SOL spending limit",
  });
  await confirmSignature(connection, signature);
} else {
  console.log("\nSpending limit already exists. Reusing it.");
}

const before = await getSpendingLimitAccount(connection, spendingLimitPda);
line("Remaining before", sol(Number(bignumToBigInt(before.remainingAmount))));

console.log("\nUsing the spending limit without creating a proposal...");
const useSignature = await multisig.rpc.spendingLimitUse({
  connection,
  feePayer: creator,
  member: secondMember,
  multisigPda,
  spendingLimit: spendingLimitPda,
  vaultIndex: VAULT_INDEX,
  amount: SPEND_LAMPORTS,
  decimals: 9,
  destination: recipient.publicKey,
  memo: "Squads sandbox: use SOL spending limit",
});
await confirmSignature(connection, useSignature);

const after = await getSpendingLimitAccount(connection, spendingLimitPda);

console.log("\nSpending limit state");
line("Remaining after", sol(Number(bignumToBigInt(after.remainingAmount))));
console.log(`Explorer: ${explorerAddress(spendingLimitPda)}`);

console.log("\nBalances");
await printBalance(connection, vaultPda, "Vault 0");
await printBalance(connection, recipient.publicKey, "Recipient");

state.spendingLimitPda = spendingLimitPda.toBase58();
await saveState(state);

console.log("\nNext: pnpm lesson:12");
