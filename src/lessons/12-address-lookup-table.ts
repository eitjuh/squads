import {
  AddressLookupTableAccount,
  AddressLookupTableProgram,
  LAMPORTS_PER_SOL,
  PublicKey,
  sendAndConfirmTransaction,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";

import {
  approveWithBothMembers,
  createVaultProposal,
  executeVaultProposal,
} from "../lib/proposals.js";
import { explorerAddress, line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { printBalance } from "../lib/solana.js";
import { loadState, requireAddress, saveState } from "../lib/state.js";
import { VAULT_INDEX } from "../lib/squads.js";

const FIRST_PAYMENT = Math.round(0.003 * LAMPORTS_PER_SOL);
const SECOND_PAYMENT = Math.round(0.004 * LAMPORTS_PER_SOL);

const connection = getConnection();
const state = await loadState();
const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const firstRecipient = await loadOrCreateKeypair(state.secondRecipientKeypairPath);
const secondRecipient = await loadOrCreateKeypair(state.thirdRecipientKeypairPath);
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = requireAddress(state, "vaultPda");

console.log("Lesson 12: address lookup tables");

const vaultBalance = await connection.getBalance(vaultPda);
if (vaultBalance < FIRST_PAYMENT + SECOND_PAYMENT) {
  throw new Error("Vault needs more SOL. Run pnpm lesson:03 first.");
}

const lookupTableAccount = await loadOrCreateLookupTable([
  vaultPda,
  firstRecipient.publicKey,
  secondRecipient.publicKey,
  SystemProgram.programId,
]);

line("ALT address", lookupTableAccount.key.toBase58());
line("ALT entries", lookupTableAccount.state.addresses.length);
console.log(explorerAddress(lookupTableAccount.key));

const proposal = await createVaultProposal({
  connection,
  creator,
  multisigPda,
  vaultIndex: VAULT_INDEX,
  addressLookupTableAccounts: [lookupTableAccount],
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
  memo: "Squads sandbox: vault transaction using an ALT",
});

await approveWithBothMembers({
  connection,
  feePayer: creator,
  creator,
  secondMember,
  multisigPda,
  transactionIndex: proposal.transactionIndex,
});

console.log("\nExecuting ALT-backed vault transaction...");
await executeVaultProposal({
  connection,
  feePayer: creator,
  executor: creator,
  multisigPda,
  transactionIndex: proposal.transactionIndex,
});

state.addressLookupTable = lookupTableAccount.key.toBase58();
await saveState(state);

console.log("\nBalances");
await printBalance(connection, vaultPda, "Vault 0");
await printBalance(connection, firstRecipient.publicKey, "Second recipient");
await printBalance(connection, secondRecipient.publicKey, "Third recipient");
console.log("\nDone. You have now tested the main Squads v4 building blocks.");

async function loadOrCreateLookupTable(
  addresses: PublicKey[],
): Promise<AddressLookupTableAccount> {
  if (state.addressLookupTable) {
    const existing = await fetchLookupTable(new PublicKey(state.addressLookupTable));
    if (existing) {
      console.log("\nReusing existing address lookup table.");
      return existing;
    }
  }

  console.log("\nCreating address lookup table...");
  const recentSlot = await connection.getSlot("finalized");
  const [createInstruction, lookupTableAddress] =
    AddressLookupTableProgram.createLookupTable({
      authority: creator.publicKey,
      payer: creator.publicKey,
      recentSlot,
    });

  const createSignature = await sendAndConfirmTransaction(
    connection,
    new Transaction().add(createInstruction),
    [creator],
  );
  console.log(`Create ALT signature: ${createSignature}`);

  console.log("Extending address lookup table...");
  const extendInstruction = AddressLookupTableProgram.extendLookupTable({
    authority: creator.publicKey,
    payer: creator.publicKey,
    lookupTable: lookupTableAddress,
    addresses,
  });
  const extendSignature = await sendAndConfirmTransaction(
    connection,
    new Transaction().add(extendInstruction),
    [creator],
  );
  console.log(`Extend ALT signature: ${extendSignature}`);

  state.addressLookupTable = lookupTableAddress.toBase58();
  await saveState(state);

  const created = await waitForLookupTable(lookupTableAddress);
  if (!created) {
    throw new Error("Address lookup table was not available after creation.");
  }

  return created;
}

async function fetchLookupTable(
  address: PublicKey,
): Promise<AddressLookupTableAccount | null> {
  const response = await connection.getAddressLookupTable(address);
  return response.value;
}

async function waitForLookupTable(
  address: PublicKey,
): Promise<AddressLookupTableAccount | null> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const lookupTable = await fetchLookupTable(address);
    if (lookupTable) {
      return lookupTable;
    }

    await sleep(1_000);
  }

  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
