import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { PublicKey } from "@solana/web3.js";

const STATE_DIR = join(process.cwd(), "squads-state");
const STATE_PATH = join(STATE_DIR, "devnet.json");

export type SandboxState = {
  creatorKeypairPath: string;
  secondMemberKeypairPath: string;
  recipientKeypairPath: string;
  secondRecipientKeypairPath: string;
  thirdRecipientKeypairPath: string;
  createKeypairPath: string;
  spendingLimitCreateKeypairPath: string;
  multisigPda?: string;
  vaultPda?: string;
  secondVaultPda?: string;
  proposalPda?: string;
  transactionPda?: string;
  transactionIndex?: string;
  spendingLimitPda?: string;
  addressLookupTable?: string;
  lastSignature?: string;
};

export const DEFAULT_STATE: SandboxState = {
  creatorKeypairPath: join(STATE_DIR, "creator.json"),
  secondMemberKeypairPath: join(STATE_DIR, "second-member.json"),
  recipientKeypairPath: join(STATE_DIR, "recipient.json"),
  secondRecipientKeypairPath: join(STATE_DIR, "second-recipient.json"),
  thirdRecipientKeypairPath: join(STATE_DIR, "third-recipient.json"),
  createKeypairPath: join(STATE_DIR, "create-key.json"),
  spendingLimitCreateKeypairPath: join(STATE_DIR, "spending-limit-create-key.json"),
};

export async function loadState(): Promise<SandboxState> {
  try {
    const raw = await readFile(STATE_PATH, "utf8");
    return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<SandboxState>) };
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }

    return DEFAULT_STATE;
  }
}

export async function saveState(state: SandboxState): Promise<void> {
  await mkdir(dirname(STATE_PATH), { recursive: true });
  await writeFile(STATE_PATH, `${JSON.stringify(state, null, 2)}\n`);
}

export function requireAddress(state: SandboxState, key: keyof SandboxState): PublicKey {
  const value = state[key];
  if (typeof value !== "string") {
    throw new Error(`Missing ${String(key)}. Run the earlier lesson first.`);
  }

  return new PublicKey(value);
}

export function requireBigInt(state: SandboxState, key: keyof SandboxState): bigint {
  const value = state[key];
  if (typeof value !== "string") {
    throw new Error(`Missing ${String(key)}. Run the earlier lesson first.`);
  }

  return BigInt(value);
}

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
