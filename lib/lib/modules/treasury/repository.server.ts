/**
 * Treasury keypair access — the ONLY module allowed to load
 * GAME_TREASURY_PRIVATE_KEY. Signs SPL/SOL transfers for withdrawals.
 *
 * Never import this from client code, components, or non-server files.
 */
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  createTransferInstruction,
  getOrCreateAssociatedTokenAccount,
  getMint,
} from "@solana/spl-token";
import bs58 from "bs58";
import { config } from "../../config/config";

let _conn: Connection | null = null;
function conn(): Connection {
  if (!_conn) _conn = new Connection(config.solanaRpcUrl, "confirmed");
  return _conn;
}

let _keypair: Keypair | null = null;
function loadGameTreasury(): Keypair {
  if (_keypair) return _keypair;
  _keypair = loadKeypair(
    config.gameTreasuryPrivateKey,
    config.gameTreasuryAddress,
    "GAME_TREASURY",
  );
  return _keypair;
}

let _leaderboardKeypair: Keypair | null = null;
function loadLeaderboardTreasury(): Keypair {
  if (_leaderboardKeypair) return _leaderboardKeypair;
  if (!config.leaderboardTreasuryAddress || !config.leaderboardTreasuryPrivateKey) {
    throw new Error("LEADERBOARD_TREASURY is not configured");
  }
  _leaderboardKeypair = loadKeypair(
    config.leaderboardTreasuryPrivateKey,
    config.leaderboardTreasuryAddress,
    "LEADERBOARD_TREASURY",
  );
  return _leaderboardKeypair;
}

function loadKeypair(raw: string, expectedAddress: string, label: string): Keypair {
  const trimmed = raw.trim();
  let secret: Uint8Array;
  if (trimmed.startsWith("[")) {
    secret = Uint8Array.from(JSON.parse(trimmed));
  } else {
    secret = bs58.decode(trimmed);
  }
  const kp = Keypair.fromSecretKey(secret);
  if (kp.publicKey.toBase58() !== expectedAddress) {
    throw new Error(
      `Treasury keypair pubkey mismatch — env ${label}_ADDRESS does not match ${label}_PRIVATE_KEY`,
    );
  }
  return kp;
}

export async function sendSolFromTreasury(
  destination: string,
  amountSol: number,
): Promise<string> {
  const treasury = loadGameTreasury();
  const lamports = Math.round(amountSol * LAMPORTS_PER_SOL);
  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: treasury.publicKey,
      toPubkey: new PublicKey(destination),
      lamports,
    }),
  );
  return await sendAndConfirmTransaction(conn(), tx, [treasury]);
}

export async function sendPearlFromTreasury(
  destination: string,
  uiAmount: number,
): Promise<string> {
  return sendPearl(loadGameTreasury(), destination, uiAmount);
}

/**
 * Phase 12 — payout from the leaderboard treasury wallet. Throws if
 * `LEADERBOARD_TREASURY_*` env vars are unset, so callers must guard.
 */
export async function sendPearlFromLeaderboardTreasury(
  destination: string,
  uiAmount: number,
): Promise<string> {
  return sendPearl(loadLeaderboardTreasury(), destination, uiAmount);
}

async function sendPearl(
  signer: Keypair,
  destination: string,
  uiAmount: number,
): Promise<string> {
  if (!config.pearlMint) {
    throw new Error("PEARL_MINT is not configured");
  }
  const mint = new PublicKey(config.pearlMint);
  const dest = new PublicKey(destination);
  const mintInfo = await getMint(conn(), mint);
  const rawAmount = BigInt(Math.round(uiAmount * 10 ** mintInfo.decimals));
  const fromAta = await getOrCreateAssociatedTokenAccount(
    conn(),
    signer,
    mint,
    signer.publicKey,
  );
  const toAta = await getOrCreateAssociatedTokenAccount(
    conn(),
    signer,
    mint,
    dest,
  );
  const tx = new Transaction().add(
    createTransferInstruction(
      fromAta.address,
      toAta.address,
      signer.publicKey,
      rawAmount,
    ),
  );
  return await sendAndConfirmTransaction(conn(), tx, [signer]);
}
