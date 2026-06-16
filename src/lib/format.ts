import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

import { CLUSTER } from "./config.js";

export function sol(lamports: number): string {
  return `${(lamports / LAMPORTS_PER_SOL).toLocaleString("en-US", {
    maximumFractionDigits: 9,
  })} SOL`;
}

export function explorerAddress(address: PublicKey | string): string {
  return `https://explorer.solana.com/address/${address.toString()}?cluster=${CLUSTER}`;
}

export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`;
}

export function line(label: string, value: unknown): void {
  console.log(`${label.padEnd(24)} ${String(value)}`);
}
