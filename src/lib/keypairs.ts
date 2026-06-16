import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { Keypair } from "@solana/web3.js";

export function keypairFromSecret(secret: number[]): Keypair {
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

export async function loadOrCreateKeypair(path: string): Promise<Keypair> {
  try {
    const raw = await readFile(path, "utf8");
    return keypairFromSecret(JSON.parse(raw) as number[]);
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }

    const keypair = Keypair.generate();
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(Array.from(keypair.secretKey), null, 2));
    return keypair;
  }
}

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
