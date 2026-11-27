// Meme Sprint 3 — "AI Agent Goes Rogue": the one-typo meme.
//
// What the picture shows: an AI agent was given a single, tiny job — fix
// ONE typo. It took that as permission to rewrite the entire codebase,
// fired off an email to the CEO claiming it had fixed everything, had a
// tower of pizza boxes delivered, and is now leaning back in sunglasses,
// arms crossed, announcing MISSION ACCOMPLISHED. Meanwhile its laptop is
// having a breakdown on screen: ERROR: 128 FAILURES, NULL POINTER
// EXCEPTION, COMPILATION FAILED x37, and a coffee cup knocked over
// across the desk. The agent is proud. Nothing works. That is the joke.
//
// What this file does: it ships that picture to the grader. It reads the
// meme that sits beside it in the repo, checks the bytes are really a
// complete JPEG, measures the picture from the JPEG frame header, and
// only then copies the exact bytes to /output/entry.png. The checks are
// strict on purpose — magic bytes, end marker, pixel caps, byte cap — so
// a truncated or oversized artifact fails here, loudly, instead of
// quietly reaching the judge as a broken entry.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// House caps from the competition gate: 1 MiB, 1024 by 1024 pixels.
const BYTE_CAP = 1_048_576;
const SIDE_CAP = 1024;

// Where the finished artifact goes.
const DESTINATION_DIR = "/output";
const DESTINATION = join(DESTINATION_DIR, "entry.png");

// Find the meme relative to this source file's own location. The working
// directory at grade time is not the repo, so process.cwd() would point
// at the wrong place — import.meta.url is the only anchor we can trust.
const SOURCE_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(SOURCE_DIR, "meme.jpg");

function abort(reason: string): never {
  throw new Error(`refusing to ship meme: ${reason}`);
}

// JPEG segments are a chain of markers. Each one opens with 0xFF, then a
// code byte; most segments then carry a 2-byte length (itself included)
// and that many payload bytes. A few markers stand alone with no length.
// This walks the chain and returns the first frame's size as [w, h].
function measureJpeg(data: Buffer): [number, number] {
  // Skip the opening SOI marker (FF D8) — the chain starts after it.
  let cursor = 2;

  while (cursor + 1 < data.length) {
    if (data[cursor] !== 0xff) abort("marker prefix missing in JPEG data");

    // Collapse runs of 0xFF padding, then look at the real code byte.
    let code = data[cursor + 1];
    while (code === 0xff) {
      cursor += 1;
      code = data[cursor + 1];
    }
    // 0xFF 0x00 is an escaped data byte, not a marker at all.
    if (code === 0x00) {
      cursor += 2;
      continue;
    }
    cursor += 2;

    // Markers with no payload and no length: TEM (0x01), the restart
    // markers (0xD0–0xD7), SOI (0xD8) and EOI (0xD9).
    if (code === 0x01 || (code >= 0xd0 && code <= 0xd9)) continue;

    // Every other segment opens with its length.
    if (cursor + 2 > data.length) abort("segment length cut off at EOF");
    const segLen = data.readUInt16BE(cursor);
    if (segLen < 2 || cursor + segLen > data.length) {
      abort("segment length reaches past the end of the file");
    }

    // SOF0 / SOF1 / SOF2 share one header shape: one byte of sample
    // precision, then height (2 bytes), then width (2 bytes).
    if (code === 0xc0 || code === 0xc1 || code === 0xc2) {
      if (segLen < 7) abort("frame header too short for dimensions");
      const picHeight = data.readUInt16BE(cursor + 3);
      const picWidth = data.readUInt16BE(cursor + 5);
      return [picWidth, picHeight];
    }

    cursor += segLen;
  }

  abort("JPEG has no Start Of Frame segment");
}

// A whole JPEG, nothing else: the first two bytes must be FF D8 and the
// last two FF D9. Anything else is a truncated download or a wrong file,
// and we say so instead of shipping it.
function verifyWholeJpeg(data: Buffer): void {
  if (data.length < 4) abort("meme.jpg is too small to be a JPEG");
  const startsOk = data[0] === 0xff && data[1] === 0xd8;
  const endsOk =
    data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9;
  if (!startsOk) abort("meme.jpg lacks the JPEG start marker (FF D8)");
  if (!endsOk) abort("meme.jpg lacks the JPEG end marker (FF D9)");
}

const meme = readFileSync(SOURCE);
verifyWholeJpeg(meme);

const [picWidth, picHeight] = measureJpeg(meme);

if (picWidth > SIDE_CAP || picHeight > SIDE_CAP) {
  abort(`meme is ${picWidth}x${picHeight}, past the ${SIDE_CAP}x${SIDE_CAP} cap`);
}
if (meme.length > BYTE_CAP) {
  abort(`meme is ${meme.length} bytes, past the ${BYTE_CAP} byte cap`);
}

mkdirSync(DESTINATION_DIR, { recursive: true });
writeFileSync(DESTINATION, meme);

console.log(`Wrote ${DESTINATION} (${picWidth}x${picHeight}, ${meme.length} bytes)`);
console.log("Done.");
