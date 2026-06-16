import { explorerAddress, line } from "../lib/format.js";
import { getConnection } from "../lib/config.js";
import { loadState, requireAddress } from "../lib/state.js";
import {
  bignumToBigInt,
  deriveVaultPda,
  getMultisigAccount,
  multisig,
} from "../lib/squads.js";

const { Permission, Permissions } = multisig.types;

const connection = getConnection();
const state = await loadState();
const multisigPda = requireAddress(state, "multisigPda");
const vaultPda = deriveVaultPda(multisigPda);
const account = await getMultisigAccount(connection, multisigPda);

console.log("Lesson 02: read the Squads multisig");
line("Multisig PDA", multisigPda.toBase58());
line("Vault PDA", vaultPda.toBase58());
line("Config authority", account.configAuthority.toBase58());
line("Threshold", account.threshold);
line("Time lock", account.timeLock);
line("Transaction index", bignumToBigInt(account.transactionIndex));

console.log("\nMembers");
for (const member of account.members) {
  const permissions = [
    Permissions.has(member.permissions, Permission.Initiate) ? "initiate" : null,
    Permissions.has(member.permissions, Permission.Vote) ? "vote" : null,
    Permissions.has(member.permissions, Permission.Execute) ? "execute" : null,
  ].filter(Boolean);

  console.log(`- ${member.key.toBase58()} (${permissions.join(", ")})`);
}

console.log("\nExplorer links");
console.log(`Multisig: ${explorerAddress(multisigPda)}`);
console.log(`Vault:    ${explorerAddress(vaultPda)}`);
console.log("\nNext: pnpm lesson:03");
