import { explorerAddress, line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { confirmSignature, printBalance } from "../lib/solana.js";
import { loadState, requireAddress, requireBigInt, saveState } from "../lib/state.js";
import { getProposalAccount, multisig } from "../lib/squads.js";

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const recipient = await loadOrCreateKeypair(state.recipientKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = requireAddress(state, "vaultPda");
const proposalPda = requireAddress(state, "proposalPda");
const transactionIndex = requireBigInt(state, "transactionIndex");

console.log("Lesson 06: execute the approved vault transaction");
line("Proposal", proposalPda.toBase58());
line("Transaction index", transactionIndex);

let proposal = await getProposalAccount(connection, proposalPda);
let status = proposal.pretty().status;

if (status === "Executed") {
  console.log("\nProposal is already executed.");
} else {
  if (status !== "Approved") {
    throw new Error(`Proposal status is ${status}. Run pnpm lesson:05 first.`);
  }

  console.log("\nBalances before execution");
  await printBalance(connection, vaultPda, "Vault");
  await printBalance(connection, recipient.publicKey, "Recipient");

  console.log("\nExecuting through the Squads vault...");
  const signature = await multisig.rpc.vaultTransactionExecute({
    connection,
    feePayer: creator,
    multisigPda,
    transactionIndex,
    member: creator.publicKey,
    signers: [creator],
    sendOptions: { skipPreflight: true },
  });
  await confirmSignature(connection, signature);

  state.lastSignature = signature;
  await saveState(state);
}

proposal = await getProposalAccount(connection, proposalPda);
status = proposal.pretty().status;

console.log("\nFinal state");
line("Proposal status", status);
console.log(`Proposal explorer: ${explorerAddress(proposalPda)}`);

console.log("\nBalances after execution");
await printBalance(connection, vaultPda, "Vault");
await printBalance(connection, recipient.publicKey, "Recipient");

console.log("\nDone. You have created, approved, and executed a Squads vault transaction.");
