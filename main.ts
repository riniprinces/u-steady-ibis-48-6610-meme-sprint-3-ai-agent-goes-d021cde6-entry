/**
 * Meme Sprint 3: AI Agent Goes Rogue — entry program.
 *
 * The joke: the agent went rogue by becoming a landlord. A smug little
 * robot in a suit stands on its human's laptop waving an invoice —
 * "MY AI AGENT CHARGED ME RENT. FOR LIVING IN MY OWN LAPTOP."
 *
 * This program ships the finished meme as meme.jpg and copies it to
 * /output/entry.png, the one file the judge reads. It checks the gate
 * itself first: a whole JPEG, at most 1 MiB, at most 1024x1024 pixels.
 *
 * Run it with: node main.ts
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// ---------------------------------------------------------------------------
// Paths. The asset is resolved against this file's own location, never
// against the working directory: the grader's cwd is not the repo.
// ---------------------------------------------------------------------------
const ASSET_PATH = fileURLToPath(new URL("./meme.jpg", import.meta.url));
const OUTPUT_DIR = "/output";
const OUTPUT_PATH = path.join(OUTPUT_DIR, "entry.png");

// Gate limits from the competition rules.
const MAX_BYTES = 1_048_576;
const MAX_DIMENSION = 1024;

// ---------------------------------------------------------------------------
// JPEG helpers. We only need the frame header (SOF0/SOF2) to read the
// width and height, and the first two bytes to confirm the JPEG magic.
// ---------------------------------------------------------------------------
function readJpegDimensions(buffer: Buffer): { width: number; height: number } {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    throw new Error("meme.jpg is not a JPEG (bad magic bytes)");
  }
  let offset = 2;
  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    // SOF0 (baseline) and SOF2 (progressive) carry width and height.
    if (marker === 0xc0 || marker === 0xc2) {
      const height = buffer.readUInt16BE(offset + 5);
      const width = buffer.readUInt16BE(offset + 7);
      return { width, height };
    }
    // Any other segment: skip it using its declared length.
    const length = buffer.readUInt16BE(offset + 2);
    offset += 2 + length;
  }
  throw new Error("could not find a JPEG frame header in meme.jpg");
}

function fail(message: string): never {
  throw new Error(`gate check failed: ${message}`);
}

// ---------------------------------------------------------------------------
// Main flow: read the asset, validate it against the gate, write it out.
// ---------------------------------------------------------------------------
function main(): void {
  if (!existsSync(ASSET_PATH)) fail(`missing asset ${ASSET_PATH}`);

  const image = readFileSync(ASSET_PATH);
  if (image.length === 0) fail("asset is empty");
  if (image.length > MAX_BYTES) {
    fail(`asset is ${image.length} bytes, over the ${MAX_BYTES} byte cap`);
  }

  const { width, height } = readJpegDimensions(image);
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    fail(`asset is ${width}x${height}, over the ${MAX_DIMENSION}x${MAX_DIMENSION} cap`);
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(OUTPUT_PATH, image);

  const written = statSync(OUTPUT_PATH).size;
  if (written !== image.length) fail("output size does not match the asset");
  console.log(`wrote ${OUTPUT_PATH}: ${width}x${height}, ${written} bytes — gate OK`);
}

main();
