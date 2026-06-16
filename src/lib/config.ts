import "dotenv/config";

import { clusterApiUrl, Connection } from "@solana/web3.js";

export const CLUSTER = "devnet";
export const DEFAULT_RPC_URL = clusterApiUrl(CLUSTER);
export const RPC_URL = process.env.SOLANA_RPC_URL ?? DEFAULT_RPC_URL;

export function getConnection(): Connection {
  return new Connection(RPC_URL, "confirmed");
}
