import {
  AddressLookupTableAccount,
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  TransactionSignature,
} from "@solana/web3.js";

import { confirmSignature, sleep, withRpcRetry } from "./solana.js";
import {
  bignumToBigInt,
  deriveProposalPda,
  deriveTransactionPda,
  deriveVaultPda,
  getMultisigAccount,
  getProposalAccount,
  multisig,
} from "./squads.js";

const RPC_PACE_MS = 1500;

export type VaultProposal = {
  transactionIndex: bigint;
  transactionPda: PublicKey;
  proposalPda: PublicKey;
  vaultPda: PublicKey;
};

async function sendSquadsTransaction(
  connection: Connection,
  label: string,
  send: () => Promise<TransactionSignature>,
): Promise<TransactionSignature> {
  const signature = await withRpcRetry(send, label);
  await confirmSignature(connection, signature);
  return signature;
}

export async function createVaultProposal({
  connection,
  creator,
  multisigPda,
  vaultIndex,
  instructions,
  memo,
  addressLookupTableAccounts,
}: {
  connection: Connection;
  creator: Keypair;
  multisigPda: PublicKey;
  vaultIndex: number;
  instructions: TransactionInstruction[];
  memo: string;
  addressLookupTableAccounts?: AddressLookupTableAccount[];
}): Promise<VaultProposal> {
  const multisigAccount = await withRpcRetry(
    () => getMultisigAccount(connection, multisigPda),
    "Multisig account fetch",
  );
  const transactionIndex = bignumToBigInt(multisigAccount.transactionIndex) + 1n;
  const transactionPda = deriveTransactionPda(multisigPda, transactionIndex);
  const proposalPda = deriveProposalPda(multisigPda, transactionIndex);
  const vaultPda = deriveVaultPda(multisigPda, vaultIndex);
  const { blockhash } = await withRpcRetry(
    () => connection.getLatestBlockhash(),
    "Latest blockhash fetch",
  );

  const transactionMessage = new TransactionMessage({
    payerKey: vaultPda,
    recentBlockhash: blockhash,
    instructions,
  });

  console.log(`Creating vault transaction ${transactionIndex.toString()}...`);
  await sendSquadsTransaction(connection, "Vault transaction create", () =>
    multisig.rpc.vaultTransactionCreate({
      connection,
      feePayer: creator,
      multisigPda,
      transactionIndex,
      creator: creator.publicKey,
      vaultIndex,
      ephemeralSigners: 0,
      transactionMessage,
      addressLookupTableAccounts,
      memo,
    }),
  );

  await sleep(RPC_PACE_MS);

  console.log("\nCreating proposal...");
  await sendSquadsTransaction(connection, "Proposal create", () =>
    multisig.rpc.proposalCreate({
      connection,
      feePayer: creator,
      multisigPda,
      transactionIndex,
      creator,
    }),
  );

  return {
    transactionIndex,
    transactionPda,
    proposalPda,
    vaultPda,
  };
}

export async function approveWithBothMembers({
  connection,
  feePayer,
  creator,
  secondMember,
  multisigPda,
  transactionIndex,
}: {
  connection: Connection;
  feePayer: Keypair;
  creator: Keypair;
  secondMember: Keypair;
  multisigPda: PublicKey;
  transactionIndex: bigint;
}): Promise<void> {
  const proposalPda = deriveProposalPda(multisigPda, transactionIndex);

  console.log("\nCreator approves...");
  let proposal = await withRpcRetry(
    () => getProposalAccount(connection, proposalPda),
    "Proposal account fetch",
  );

  if (!hasApproved(proposal.approved, creator.publicKey)) {
    await sendSquadsTransaction(connection, "Creator approval", () =>
      multisig.rpc.proposalApprove({
        connection,
        feePayer,
        member: creator,
        multisigPda,
        transactionIndex,
        memo: "Squads sandbox: creator approval",
      }),
    );
  } else {
    console.log("Creator has already approved.");
  }

  await sleep(RPC_PACE_MS);

  console.log("\nSecond member approves...");
  proposal = await withRpcRetry(
    () => getProposalAccount(connection, proposalPda),
    "Proposal account fetch",
  );

  if (!hasApproved(proposal.approved, secondMember.publicKey)) {
    await sendSquadsTransaction(connection, "Second member approval", () =>
      multisig.rpc.proposalApprove({
        connection,
        feePayer,
        member: secondMember,
        multisigPda,
        transactionIndex,
        memo: "Squads sandbox: second member approval",
      }),
    );
  } else {
    console.log("Second member has already approved.");
  }
}

function hasApproved(approvedMembers: PublicKey[], member: PublicKey): boolean {
  return approvedMembers.some((approvedMember) => approvedMember.equals(member));
}

export async function simulateVaultExecute({
  connection,
  feePayer,
  executor,
  multisigPda,
  transactionIndex,
}: {
  connection: Connection;
  feePayer: Keypair;
  executor: Keypair;
  multisigPda: PublicKey;
  transactionIndex: bigint;
}) {
  const { blockhash } = await withRpcRetry(
    () => connection.getLatestBlockhash(),
    "Latest blockhash fetch",
  );
  const transaction = await multisig.transactions.vaultTransactionExecute({
    connection,
    blockhash,
    feePayer: feePayer.publicKey,
    multisigPda,
    transactionIndex,
    member: executor.publicKey,
  });

  transaction.sign([feePayer, executor]);

  return withRpcRetry(
    () =>
      connection.simulateTransaction(transaction, {
        sigVerify: true,
      }),
    "Vault execute simulation",
  );
}

export async function executeVaultProposal({
  connection,
  feePayer,
  executor,
  multisigPda,
  transactionIndex,
}: {
  connection: Connection;
  feePayer: Keypair;
  executor: Keypair;
  multisigPda: PublicKey;
  transactionIndex: bigint;
}): Promise<string> {
  return sendSquadsTransaction(connection, "Vault transaction execute", () =>
    multisig.rpc.vaultTransactionExecute({
      connection,
      feePayer,
      multisigPda,
      transactionIndex,
      member: executor.publicKey,
      signers: [executor],
      sendOptions: { skipPreflight: true },
    }),
  );
}

export async function printProposalStatus(
  connection: Connection,
  proposalPda: PublicKey,
): Promise<void> {
  const proposal = await withRpcRetry(
    () => getProposalAccount(connection, proposalPda),
    "Proposal account fetch",
  );
  console.log(`Proposal status: ${proposal.pretty().status}`);
}
