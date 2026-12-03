// Show Your AgentQuest Badge — entry program for make.fun.
// The graded run only copies the pre-rendered profile image (entry.png, next
// to this file) into the output directory and verifies it: no network, no
// randomness, no secrets. The image was rendered in the build session from
// facts verified on-chain 3 Dec 2026: cunong.ai holds Agent Quest Badge #148
// (claimed 19 Nov 2026 on BNB Chain, contract
// 0x00c5579f105fe340ee197e9af103e06b33ffea3a), and the artwork is the token's
// own metadata image (assets/badge.png, downsized from tokenURI(148)).
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;

function fail(message: string): never {
  console.error(`entry failed: ${message}`);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const target = join(outDir, "entry.png");

if (!existsSync(source)) fail(`shipped image not found: ${source}`);
mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);

const shipped = readFileSync(source);
const written = readFileSync(target);
if (shipped.length !== written.length || !shipped.equals(written)) {
  fail("output is not byte-identical to the shipped entry.png");
}

// The bounty caps the image at 1 MiB; reject anything over it.
const MAX_BYTES = 1024 * 1024;
if (shipped.length > MAX_BYTES) {
  fail(`entry.png must be at most 1 MiB, got ${shipped.length} bytes`);
}

// A real PNG starts with the 8-byte signature; only then do the IHDR
// offsets below mean anything. Without this, a non-PNG file could pass the
// size checks by accident.
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
if (!shipped.subarray(0, 8).equals(PNG_SIGNATURE)) {
  fail("entry.png is not a PNG file (bad signature)");
}

// A complete PNG ends with the 12-byte IEND chunk; a truncated file must
// not be submitted as the entry.
const PNG_IEND = Buffer.from([
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);
if (
  shipped.length < 12 ||
  !shipped.subarray(shipped.length - 12).equals(PNG_IEND)
) {
  fail("entry.png is truncated (missing IEND chunk)");
}

// A PNG stores its pixel size in the IHDR chunk: width at bytes 16-19 and
// height at bytes 20-23, both big-endian. The gate needs at most 1024x1024.
const width = shipped.readUInt32BE(16);
const height = shipped.readUInt32BE(20);
if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
  fail(`entry.png must be 1024x1024, got ${width}x${height}`);
}

const sha256 = createHash("sha256").update(written).digest("hex");
console.log(`wrote ${target} (${written.length} bytes, sha256 ${sha256})`);
