import { explorerAddress, line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection } from "../lib/config.js";
import { confirmSignature } from "../lib/solana.js";
import { loadState, saveState } from "../lib/state.js";
import {
  deriveMultisigPda,
  deriveVaultPda,
  getProgramTreasury,
  multisig,
} from "../lib/squads.js";

const { Permission, Permissions } = multisig.types;

const connection = getConnection();
const state = await loadState();

const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const createKey = await loadOrCreateKeypair(state.createKeypairPath);

const multisigPda = deriveMultisigPda(createKey.publicKey);
const vaultPda = deriveVaultPda(multisigPda);

console.log("Lesson 01: create a 2-of-2 Squads multisig");
line("Multisig PDA", multisigPda.toBase58());
line("Vault PDA", vaultPda.toBase58());
line("Threshold", "2 approvals");
line("Config authority", creator.publicKey.toBase58());

const existingMultisig = await connection.getAccountInfo(multisigPda);
if (existingMultisig) {
  console.log("\nMultisig already exists. Keeping current devnet account.");
  console.log(
    "Advanced lessons expect the creator to be config authority. If this account was created before that change, reset squads-state and rerun from lesson:00.",
  );
} else {
  const treasury = await getProgramTreasury(connection);
  const signature = await multisig.rpc.multisigCreateV2({
    connection,
    treasury,
    createKey,
    creator,
    multisigPda,
    configAuthority: creator.publicKey,
    threshold: 2,
    members: [
      {
        key: creator.publicKey,
        permissions: Permissions.all(),
      },
      {
        key: secondMember.publicKey,
        permissions: Permissions.fromPermissions([Permission.Vote]),
      },
    ],
    timeLock: 0,
    rentCollector: null,
    memo: "Squads sandbox: create controlled multisig",
    sendOptions: { skipPreflight: true },
  });

  await confirmSignature(connection, signature);
}

state.multisigPda = multisigPda.toBase58();
state.vaultPda = vaultPda.toBase58();
await saveState(state);

console.log("\nExplorer links");
console.log(`Multisig: ${explorerAddress(multisigPda)}`);
console.log(`Vault:    ${explorerAddress(vaultPda)}`);
console.log("\nNext: pnpm lesson:02");
