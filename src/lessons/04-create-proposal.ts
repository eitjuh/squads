import {
  LAMPORTS_PER_SOL,
  SystemProgram,
  TransactionMessage,
} from "@solana/web3.js";

import { explorerAddress } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { confirmSignature } from "../lib/solana.js";
import { loadState, requireAddress, saveState } from "../lib/state.js";
import {
  bignumToBigInt,
  deriveProposalPda,
  deriveTransactionPda,
  getMultisigAccount,
  multisig,
  VAULT_INDEX,
} from "../lib/squads.js";

const TRANSFER_LAMPORTS = Math.round(0.05 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const recipient = await loadOrCreateKeypair(state.recipientKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = requireAddress(state, "vaultPda");

console.log("Lesson 04: create a vault transaction and proposal");

if (state.proposalPda) {
  const existingProposal = await connection.getAccountInfo(requireAddress(state, "proposalPda"));
  if (existingProposal) {
    console.log("Proposal already exists. Keeping the current proposal.");
    console.log(`Proposal: ${explorerAddress(state.proposalPda)}`);
    console.log("\nNext: pnpm lesson:05");
    process.exit(0);
  }
}

const vaultBalance = await connection.getBalance(vaultPda);
if (vaultBalance < TRANSFER_LAMPORTS) {
  throw new Error("Vault needs more SOL. Run pnpm lesson:03 first.");
}

const multisigAccount = await getMultisigAccount(connection, multisigPda);
const transactionIndex = bignumToBigInt(multisigAccount.transactionIndex) + 1n;
const transactionPda = deriveTransactionPda(multisigPda, transactionIndex);
const proposalPda = deriveProposalPda(multisigPda, transactionIndex);

const transferInstruction = SystemProgram.transfer({
  fromPubkey: vaultPda,
  toPubkey: recipient.publicKey,
  lamports: TRANSFER_LAMPORTS,
});

const { blockhash } = await connection.getLatestBlockhash();
const transactionMessage = new TransactionMessage({
  payerKey: vaultPda,
  recentBlockhash: blockhash,
  instructions: [transferInstruction],
});

console.log(`Creating transaction index ${transactionIndex.toString()}...`);
const transactionSignature = await multisig.rpc.vaultTransactionCreate({
  connection,
  feePayer: creator,
  multisigPda,
  transactionIndex,
  creator: creator.publicKey,
  vaultIndex: VAULT_INDEX,
  ephemeralSigners: 0,
  transactionMessage,
  memo: "Squads sandbox: transfer devnet SOL from vault",
});
await confirmSignature(connection, transactionSignature);

console.log("\nCreating proposal for that transaction...");
const proposalSignature = await multisig.rpc.proposalCreate({
  connection,
  feePayer: creator,
  multisigPda,
  transactionIndex,
  creator,
});
await confirmSignature(connection, proposalSignature);

state.transactionIndex = transactionIndex.toString();
state.transactionPda = transactionPda.toBase58();
state.proposalPda = proposalPda.toBase58();
state.lastSignature = proposalSignature;
await saveState(state);

console.log("\nCreated accounts");
console.log(`Transaction: ${transactionPda.toBase58()}`);
console.log(`Proposal:    ${proposalPda.toBase58()}`);
console.log(`Recipient:   ${recipient.publicKey.toBase58()}`);
console.log(`Proposal explorer: ${explorerAddress(proposalPda)}`);
console.log("\nNext: pnpm lesson:05");
