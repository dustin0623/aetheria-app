/**
 * PEARL SPL token repository.
 *
 * The ONLY module allowed to call SPL `burn`, `transfer`, or ATA-creation
 * instructions for $PEARL. All game flows that move PEARL on chain
 * (claim payout, upgrade-burn, chest-burn, quest-burn, depth-blessing-burn,
 * staking, etc.) MUST funnel through these functions.
 *
 * Funding model (post-pump.fun): the PEARL mint is created externally on
 * pump.fun and the entire game-side supply is pre-funded to the treasury
 * wallet by transferring tokens in. We never call `mintTo` from this code —
 * the treasury can only hand out what it already holds. Withdrawals are
 * treasury → player ATA transfers; deposits are player → treasury transfers
 * detected by the Helius webhook.
 *
 * Server-only — never import from client code.
 *
 * BIOLUMEN is intentionally NOT handled here. It is a Mongo-only counter on
 * `players.biolumen` — see `./biolumen.repository.server.ts`.
 */
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  createBurnInstruction,
  createTransferInstruction,
  getAccount,
  getMint,
  getOrCreateAssociatedTokenAccount,
  type Mint,
} from "@solana/spl-token";
import bs58 from "bs58";
import { config } from "../../config/config";

let _conn: Connection | null = null;
function conn(): Connection {
  if (!_conn) _conn = new Connection(config.solanaRpcUrl, "confirmed");
  return _conn;
}

let _treasury: Keypair | null = null;
function treasury(): Keypair {
  if (_treasury) return _treasury;
  const raw = config.gameTreasuryPrivateKey.trim();
  const secret = raw.startsWith("[")
    ? Uint8Array.from(JSON.parse(raw))
    : bs58.decode(raw);
  const kp = Keypair.fromSecretKey(secret);
  if (kp.publicKey.toBase58() !== config.gameTreasuryAddress) {
    throw new Error(
      "Treasury keypair pubkey mismatch — GAME_TREASURY_ADDRESS does not match GAME_TREASURY_PRIVATE_KEY",
    );
  }
  _treasury = kp;
  return _treasury;
}

let _pearlMint: PublicKey | null = null;
function pearlMint(): PublicKey {
  if (_pearlMint) return _pearlMint;
  if (!config.pearlMint) throw new Error("PEARL_MINT is not configured");
  _pearlMint = new PublicKey(config.pearlMint);
  return _pearlMint;
}

let _mintInfo: Mint | null = null;
async function pearlMintInfo(): Promise<Mint> {
  if (_mintInfo) return _mintInfo;
  _mintInfo = await getMint(conn(), pearlMint());
  return _mintInfo;
}

/**
 * Convert a UI amount (e.g. `12.5` PEARL) to the raw on-chain bigint
 * using the live mint decimals. Exposed for tests and for callers that
 * need to compose their own transactions.
 */
export function toRawAmount(uiAmount: number, decimals: number): bigint {
  if (!Number.isFinite(uiAmount) || uiAmount < 0) {
    throw new Error(`Invalid PEARL amount: ${uiAmount}`);
  }
  // Scale through string-rounded math to avoid float drift at 6 decimals.
  const scaled = Math.round(uiAmount * 10 ** decimals);
  return BigInt(scaled);
}

/** Ensure the destination wallet has an ATA for PEARL; create if missing. */
export async function ensurePearlAta(owner: string): Promise<PublicKey> {
  const ata = await getOrCreateAssociatedTokenAccount(
    conn(),
    treasury(),
    pearlMint(),
    new PublicKey(owner),
  );
  return ata.address;
}

/**
 * Read the treasury's current PEARL balance (UI units). Used by withdraw
 * flows to fail fast before signing a transfer the treasury can't cover.
 */
export async function getTreasuryPearlBalance(): Promise<number> {
  const info = await pearlMintInfo();
  const ata = await getOrCreateAssociatedTokenAccount(
    conn(),
    treasury(),
    pearlMint(),
    treasury().publicKey,
  );
  const acct = await getAccount(conn(), ata.address);
  return Number(acct.amount) / 10 ** info.decimals;
}

/** Transfer PEARL from treasury's ATA into `destination` wallet's ATA. */
export async function transferPearl(
  destination: string,
  uiAmount: number,
): Promise<string> {
  const info = await pearlMintInfo();
  const raw = toRawAmount(uiAmount, info.decimals);
  const dest = new PublicKey(destination);
  const fromAta = await getOrCreateAssociatedTokenAccount(
    conn(),
    treasury(),
    pearlMint(),
    treasury().publicKey,
  );
  const toAta = await getOrCreateAssociatedTokenAccount(
    conn(),
    treasury(),
    pearlMint(),
    dest,
  );
  const tx = new Transaction().add(
    createTransferInstruction(
      fromAta.address,
      toAta.address,
      treasury().publicKey,
      raw,
    ),
  );
  return await sendAndConfirmTransaction(conn(), tx, [treasury()]);
}

/**
 * Burn PEARL from the treasury's own ATA. Used for sinks where the player
 * has already paid PEARL into treasury (upgrades, chests, quests, depth
 * blessings) and we want the supply genuinely destroyed.
 */
export async function burnPearlFromTreasury(uiAmount: number): Promise<string> {
  const info = await pearlMintInfo();
  const raw = toRawAmount(uiAmount, info.decimals);
  const fromAta = await getOrCreateAssociatedTokenAccount(
    conn(),
    treasury(),
    pearlMint(),
    treasury().publicKey,
  );
  const tx = new Transaction().add(
    createBurnInstruction(
      fromAta.address,
      pearlMint(),
      treasury().publicKey,
      raw,
    ),
  );
  return await sendAndConfirmTransaction(conn(), tx, [treasury()]);
}
