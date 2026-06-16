import { PublicKey } from "@solana/web3.js";

import { explorerAddress, line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { confirmSignature } from "../lib/solana.js";
import { loadState, requireAddress, requireBigInt, saveState } from "../lib/state.js";
import { getProposalAccount, multisig } from "../lib/squads.js";

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const proposalPda = requireAddress(state, "proposalPda");
const transactionIndex = requireBigInt(state, "transactionIndex");

console.log("Lesson 05: approve the proposal");
line("Proposal", proposalPda.toBase58());
line("Transaction index", transactionIndex);

let proposal = await getProposalAccount(connection, proposalPda);
let approved = proposal.approved;

if (!hasApproved(approved, creator.publicKey)) {
  console.log("\nCreator casts the first vote...");
  const signature = await multisig.rpc.proposalApprove({
    connection,
    feePayer: creator,
    member: creator,
    multisigPda,
    transactionIndex,
    memo: "Squads sandbox: creator approval",
  });
  await confirmSignature(connection, signature);
} else {
  console.log("\nCreator has already approved.");
}

proposal = await getProposalAccount(connection, proposalPda);
approved = proposal.approved;

if (!hasApproved(approved, secondMember.publicKey)) {
  console.log("\nSecond member casts the second vote...");
  const signature = await multisig.rpc.proposalApprove({
    connection,
    feePayer: creator,
    member: secondMember,
    multisigPda,
    transactionIndex,
    memo: "Squads sandbox: second member approval",
  });
  await confirmSignature(connection, signature);
  state.lastSignature = signature;
  await saveState(state);
} else {
  console.log("\nSecond member has already approved.");
}

proposal = await getProposalAccount(connection, proposalPda);
const pretty = proposal.pretty();

console.log("\nProposal status");
line("Status", pretty.status);
line("Approvals", proposal.approved.map((key) => key.toBase58()).join(", "));
console.log(`Explorer: ${explorerAddress(proposalPda)}`);
console.log("\nNext: pnpm lesson:06");

function hasApproved(approvedMembers: PublicKey[], member: PublicKey): boolean {
  return approvedMembers.some((approvedMember) => approvedMember.equals(member));
}
