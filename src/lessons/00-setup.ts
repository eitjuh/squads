import { explorerAddress, line } from "../lib/format.js";
import { loadOrCreateKeypair } from "../lib/keypairs.js";
import { getConnection, RPC_URL } from "../lib/config.js";
import { ensureDevnetSol, printBalance } from "../lib/solana.js";
import { loadState, saveState } from "../lib/state.js";

const connection = getConnection();
const state = await loadState();

const creator = await loadOrCreateKeypair(state.creatorKeypairPath);
const secondMember = await loadOrCreateKeypair(state.secondMemberKeypairPath);
const recipient = await loadOrCreateKeypair(state.recipientKeypairPath);
const secondRecipient = await loadOrCreateKeypair(state.secondRecipientKeypairPath);
const thirdRecipient = await loadOrCreateKeypair(state.thirdRecipientKeypairPath);
const createKey = await loadOrCreateKeypair(state.createKeypairPath);
const spendingLimitCreateKey = await loadOrCreateKeypair(
  state.spendingLimitCreateKeypairPath,
);

await saveState(state);

console.log("Lesson 00: setup");
line("RPC URL", RPC_URL);
line("Creator", creator.publicKey.toBase58());
line("Second member", secondMember.publicKey.toBase58());
line("Recipient", recipient.publicKey.toBase58());
line("Second recipient", secondRecipient.publicKey.toBase58());
line("Third recipient", thirdRecipient.publicKey.toBase58());
line("Create key", createKey.publicKey.toBase58());
line("Spending limit seed", spendingLimitCreateKey.publicKey.toBase58());

console.log("\nExplorer links");
console.log(explorerAddress(creator.publicKey));
console.log(explorerAddress(secondMember.publicKey));
console.log(explorerAddress(recipient.publicKey));
console.log(explorerAddress(secondRecipient.publicKey));
console.log(explorerAddress(thirdRecipient.publicKey));

console.log("\nFunding fee payers with devnet SOL");
await ensureDevnetSol(connection, creator, "creator");
await ensureDevnetSol(connection, secondMember, "second member");

console.log("\nBalances");
await printBalance(connection, creator.publicKey, "Creator");
await printBalance(connection, secondMember.publicKey, "Second member");
await printBalance(connection, recipient.publicKey, "Recipient");

console.log("\nNext: pnpm lesson:01");
