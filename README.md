# Solana Squads Sandbox

This repository is a devnet testing ground for learning the basics of
[Squads Protocol](https://squads.so/) on Solana. It uses the Squads v4
TypeScript SDK, `@sqds/multisig`, and small `pnpm` scripts so every step is
easy to inspect and rerun.

The sandbox creates throwaway devnet keys under `squads-state/`, creates a
2-of-2 controlled multisig, funds its vaults, proposes transfers, approves
them, and executes them. The later lessons branch into account abstraction,
timelocks, spending limits, sub-accounts, multi-party payments, and address
lookup tables.

## What You Will Learn

Squads Protocol is smart-account infrastructure for Solana. Instead of a
single key directly controlling funds, a Squads multisig defines members,
permissions, an approval threshold, and vault PDAs that execute approved
transactions.

- The multisig account stores global configuration: members, permissions,
  threshold, time lock, and the current transaction index.
- Members can have `initiate`, `vote`, and `execute` permissions.
- The vault PDA is the smart-account boundary: it holds assets, but member keys
  cannot directly sign for it.
- A vault transaction stores the Solana instructions the vault should execute.
- A proposal wraps that transaction in the approval workflow.
- Once enough members approve the proposal, an executor can execute the vault
  transaction.
- Timelocks delay execution after approval.
- Spending limits allow bounded transfers without a fresh proposal each time.
- Additional vault indexes act as sub-accounts under the same multisig.
- Multi-party payments are just multiple Solana instructions inside one Squads
  vault transaction.
- Address lookup tables let larger v0 transactions reference addresses outside
  the message body.

This sandbox uses the creator as `configAuthority` so advanced configuration
lessons can be tested directly. In production, many Squads are configured with
no config authority and make config changes through governed config
transactions instead.

## Prerequisites

- Node.js 20 or newer.
- `pnpm`.
- Internet access to Solana devnet.

Install dependencies:

```sh
pnpm install
```

The scripts default to Solana devnet. You can override the RPC endpoint:

```sh
cp .env.example .env
```

Then edit `SOLANA_RPC_URL` if you want to use a custom devnet RPC.

## Walk Through The Lessons

Run the lessons in order.

```sh
pnpm lesson:00
```

Creates or loads throwaway local keypairs, connects to devnet, and requests
devnet SOL for the fee-paying members.

```sh
pnpm lesson:01
```

Creates a 2-of-2 Squads multisig. The creator gets all permissions. The second
member gets vote permission so you can see the approval threshold in action.
The creator is also set as config authority for the advanced lessons.

```sh
pnpm lesson:02
```

Reads the multisig account from devnet and prints the members, permissions,
threshold, transaction index, and vault PDA.

```sh
pnpm lesson:03
```

Funds the vault PDA with devnet SOL. This vault is the account that will sign
the proposed transfer once the multisig approves it.

```sh
pnpm lesson:04
```

Creates a vault transaction that transfers devnet SOL from the vault to the
recipient keypair. Then it creates a proposal for that transaction.

```sh
pnpm lesson:05
```

Casts both approvals required by the 2-of-2 multisig: one from the creator and
one from the second member.

```sh
pnpm lesson:06
```

Executes the approved vault transaction and prints the final vault and
recipient balances.

```sh
pnpm lesson:07
```

Demonstrates account abstraction by attempting a direct vault spend with a
member key. It should fail because the vault PDA is the required signer; member
approval only matters through the Squads program.

```sh
pnpm lesson:08
```

Sets a short timelock, creates and approves a transfer, shows that immediate
execution is blocked, waits for the lock to release, executes, and resets the
timelock to zero.

```sh
pnpm lesson:09
```

Uses vault index `1` as a second Squads-controlled sub-account, funds it, and
executes a proposal from that vault.

```sh
pnpm lesson:10
```

Creates one vault transaction with two transfer instructions, demonstrating a
multi-party payment.

```sh
pnpm lesson:11
```

Creates a daily SOL spending limit for one member and one destination, then
uses that limit without creating a new proposal.

```sh
pnpm lesson:12
```

Creates and extends an address lookup table, then creates and executes an
ALT-backed Squads vault transaction.

You can also run grouped flows:

```sh
pnpm lesson:core
pnpm lesson:advanced
pnpm lesson:all
```

## How The Flow Fits Together

```mermaid
flowchart TD
  setup["Create Local Dev Keys"] --> createMultisig["Create Squads Multisig"]
  createMultisig --> readState["Read Members And Vault"]
  readState --> fundVault["Fund Vault PDA"]
  fundVault --> createProposal["Create Vault Transfer Proposal"]
  createProposal --> approveProposal["Members Approve"]
  approveProposal --> executeProposal["Execute From Vault"]
  executeProposal --> accountAbstraction["Show Vault PDA Boundary"]
  accountAbstraction --> timelock["Test Timelock"]
  timelock --> subAccount["Use Vault Index 1"]
  subAccount --> multiParty["Pay Multiple Recipients"]
  multiParty --> spendingLimit["Use Spending Limit"]
  spendingLimit --> alt["Use Address Lookup Table"]
```

## Generated Local State

The sandbox writes generated devnet-only state to `squads-state/`:

- `creator.json`
- `second-member.json`
- `recipient.json`
- `second-recipient.json`
- `third-recipient.json`
- `create-key.json`
- `spending-limit-create-key.json`
- `devnet.json`

These files are ignored by Git. Treat them as disposable learning keys. Never
reuse them for real funds.

To reset the sandbox:

```sh
rm -rf squads-state
pnpm lesson:00
```

Then continue from `pnpm lesson:01`.

## Useful Commands

```sh
pnpm typecheck
pnpm lesson:00
pnpm lesson:01
pnpm lesson:02
pnpm lesson:03
pnpm lesson:04
pnpm lesson:05
pnpm lesson:06
pnpm lesson:07
pnpm lesson:08
pnpm lesson:09
pnpm lesson:10
pnpm lesson:11
pnpm lesson:12
```

If devnet airdrops are rate limited, wait a few minutes and rerun
`pnpm lesson:00`, or fund the printed creator and second-member addresses from
another devnet wallet. The official Solana faucet is
<https://faucet.solana.com>.

If lessons fail with `429 Too Many Requests`, the public devnet RPC is throttling
your connection. Set a custom endpoint in `.env`:

```sh
SOLANA_RPC_URL=https://your-devnet-rpc-provider.example
```

## Safety Notes

This project is for devnet only. The generated keypairs are stored locally in
plain JSON files so the scripts can teach the Squads lifecycle without wallet
setup. Do not use these keys or this state layout for mainnet funds.
