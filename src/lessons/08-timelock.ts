import { LAMPORTS_PER_SOL, SystemProgram } from "@solana/web3.js";

import {
  approveWithBothMembers,
  createVaultProposal,
  executeVaultProposal,
  printProposalStatus,
  simulateVaultExecute,
} from "../lib/proposals.js";
import { line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { confirmSignature, printBalance, sleep, withRpcRetry } from "../lib/solana.js";
import { loadState, requireAddress } from "../lib/state.js";
import { multisig, VAULT_INDEX } from "../lib/squads.js";

const TIMELOCK_SECONDS = 10;
const TRANSFER_LAMPORTS = Math.round(0.005 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const recipient = await loadOrCreateKeypair(state.secondRecipientKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = requireAddress(state, "vaultPda");

console.log("Lesson 08: timelock");
console.log(`Setting multisig timelock to ${TIMELOCK_SECONDS} seconds...`);

const setSignature = await multisig.rpc.multisigSetTimeLock({
  connection,
  feePayer: creator,
  multisigPda,
  configAuthority: creator.publicKey,
  timeLock: TIMELOCK_SECONDS,
  memo: "Squads sandbox: set short timelock",
});
await confirmSignature(connection, setSignature);

try {
  const vaultBalance = await connection.getBalance(vaultPda);
  if (vaultBalance < TRANSFER_LAMPORTS) {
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
        toPubkey: recipient.publicKey,
        lamports: TRANSFER_LAMPORTS,
      }),
    ],
    memo: "Squads sandbox: timelocked transfer",
  });

  await approveWithBothMembers({
    connection,
    feePayer: creator,
    creator,
    secondMember,
    multisigPda,
    transactionIndex: proposal.transactionIndex,
  });
  await printProposalStatus(connection, proposal.proposalPda);

  const multisigAccount = await multisig.accounts.Multisig.fromAccountAddress(
    connection,
    multisigPda,
  );
  line("Active timelock", `${multisigAccount.timeLock} seconds after approval`);

  console.log("\nSimulating immediate execution. This should hit the timelock.");
  const simulation = await withRpcRetry(
    () =>
      simulateVaultExecute({
        connection,
        feePayer: creator,
        executor: creator,
        multisigPda,
        transactionIndex: proposal.transactionIndex,
      }),
    "Timelock simulation",
  );

  if (simulation.value.err) {
    console.log("Expected timelock failure:");
    console.log(JSON.stringify(simulation.value.err));
    const timelockLog = simulation.value.logs?.find((entry) =>
      entry.includes("TimeLockNotReleased"),
    );
    if (timelockLog) {
      console.log(timelockLog);
    }
  } else {
    throw new Error("Immediate execution simulation unexpectedly succeeded.");
  }

  console.log(`\nWaiting ${TIMELOCK_SECONDS + 2} seconds for the timelock to release...`);
  await sleep((TIMELOCK_SECONDS + 2) * 1000);

  console.log("\nExecuting after timelock release...");
  await executeVaultProposal({
    connection,
    feePayer: creator,
    executor: creator,
    multisigPda,
    transactionIndex: proposal.transactionIndex,
  });

  await printProposalStatus(connection, proposal.proposalPda);

  console.log("\nBalances after timelock lesson");
  await printBalance(connection, vaultPda, "Vault");
  await printBalance(connection, recipient.publicKey, "Second recipient");
} finally {
  console.log("\nResetting multisig timelock to 0 seconds for later lessons...");
  const resetSignature = await multisig.rpc.multisigSetTimeLock({
    connection,
    feePayer: creator,
    multisigPda,
    configAuthority: creator.publicKey,
    timeLock: 0,
    memo: "Squads sandbox: reset timelock",
  });
  await confirmSignature(connection, resetSignature);
}

console.log("\nNext: pnpm lesson:09");
