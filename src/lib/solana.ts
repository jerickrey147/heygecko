import "server-only";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";

const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const RPCS = [process.env.SOLANA_RPC_URL, "https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"].filter(Boolean) as string[];

async function latestBlockhash(): Promise<string> {
  for (const url of RPCS) {
    try {
      const r = await fetch(url, {
        method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getLatestBlockhash", params: [{ commitment: "confirmed" }] }),
      });
      const hash = (await r.json())?.result?.value?.blockhash;
      if (typeof hash === "string") return hash;
    } catch {} // try the next endpoint
  }
  throw new Error("Solana network is busy. Try again in a moment.");
}

/**
 * An unsigned transaction holding one memo, paid and signed by `account`.
 * It moves no tokens and grants no permissions; the only cost is the network fee.
 */
export async function memoTransaction(account: string, memo: string): Promise<string> {
  const signer = new PublicKey(account); // throws on a bad address
  const tx = new Transaction({ feePayer: signer, recentBlockhash: await latestBlockhash() }).add(
    new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: signer, isSigner: true, isWritable: false }], data: Buffer.from(memo, "utf8") }),
  );
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}
