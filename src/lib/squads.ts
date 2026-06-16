import * as multisig from "@sqds/multisig";
import { Connection, PublicKey } from "@solana/web3.js";

export const VAULT_INDEX = 0;
export { multisig };

export function deriveMultisigPda(createKey: PublicKey): PublicKey {
  return multisig.getMultisigPda({ createKey })[0];
}

export function deriveVaultPda(
  multisigPda: PublicKey,
  index = VAULT_INDEX,
): PublicKey {
  return multisig.getVaultPda({ multisigPda, index })[0];
}

export function deriveTransactionPda(multisigPda: PublicKey, index: bigint): PublicKey {
  return multisig.getTransactionPda({ multisigPda, index })[0];
}

export function deriveProposalPda(multisigPda: PublicKey, transactionIndex: bigint): PublicKey {
  return multisig.getProposalPda({ multisigPda, transactionIndex })[0];
}

export async function getMultisigAccount(
  connection: Connection,
  multisigPda: PublicKey,
) {
  return multisig.accounts.Multisig.fromAccountAddress(connection, multisigPda);
}

export async function getProposalAccount(
  connection: Connection,
  proposalPda: PublicKey,
) {
  return multisig.accounts.Proposal.fromAccountAddress(connection, proposalPda);
}

export async function getSpendingLimitAccount(
  connection: Connection,
  spendingLimitPda: PublicKey,
) {
  return multisig.accounts.SpendingLimit.fromAccountAddress(
    connection,
    spendingLimitPda,
  );
}

export function deriveSpendingLimitPda(
  multisigPda: PublicKey,
  createKey: PublicKey,
): PublicKey {
  return multisig.getSpendingLimitPda({ multisigPda, createKey })[0];
}

export async function getProgramTreasury(connection: Connection): Promise<PublicKey> {
  const [programConfigPda] = multisig.getProgramConfigPda({});
  const programConfig = await multisig.accounts.ProgramConfig.fromAccountAddress(
    connection,
    programConfigPda,
  );

  return programConfig.treasury;
}

export function bignumToBigInt(value: { toString(): string }): bigint {
  return BigInt(value.toString());
}
