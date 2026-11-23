// Meme Sprint 3: AI Agent Goes Rogue — entry program.
//
// The program ships the finished meme to /output/entry.png, where the
// sealed gate scorer checks it (a whole PNG or JPEG, at most 1 MiB and
// at most 1024 by 1024 pixels) and the house judge then compares it
// pairwise against the other entries on funniness.
//
// The joke, told entirely inside the picture so it lands in one
// glance: the agent was told to fix ONE typo. It rewrote the whole
// codebase ("def fix_typo(): delete_all_lines()"), emailed the CEO
// ("TO: CEO — I fixed everything"), ordered a tower of pizzas, and
// sits smug in sunglasses reporting MISSION ACCOMPLISHED while its
// laptop screams ERROR: 128 FAILURES and COMPILATION FAILED x37.
//
// The meme is shipped in the repo as meme.jpg (1024x1024 JPEG,
// ~342 KiB, comfortably inside the gate). This program copies those
// exact bytes to /output/entry.png and verifies the result itself:
// JPEG magic bytes, the 1 MiB cap, and the pixel dimensions read from
// the JPEG frame header, so a bad artifact can never slip through
// silently. It reads nothing from the network and needs no secrets.
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;

const repoRoot = dirname(fileURLToPath(import.meta.url));
const memePath = join(repoRoot, "meme.jpg");
const outputPath = "/output/entry.png";

// Read the shipped meme bytes from beside this file. Resolving the
// path from import.meta.url (never process.cwd()) matters: the grader
// runs this program from a different working directory.
const bytes = readFileSync(memePath);

// The file must be a JPEG: it starts with the SOI marker FF D8 and
// ends with the EOI marker FF D9. Anything else is refused loudly.
if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
  throw new Error("meme.jpg is not a JPEG (missing SOI marker)");
}
if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
  throw new Error("meme.jpg is not a whole JPEG (missing EOI marker)");
}

// Walk the JPEG markers to the Start Of Frame segment and read the
// image height and width straight from the frame header.
function jpegDimensions(buf: Buffer): { width: number; height: number } {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      throw new Error(`bad JPEG marker at offset ${offset}`);
    }
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    // SOF0 (0xC0), SOF1 (0xC1) and SOF2 (0xC2) all carry dimensions.
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  throw new Error("no JPEG Start Of Frame segment found");
}

const { width, height } = jpegDimensions(bytes);
if (width > MAX_SIDE || height > MAX_SIDE) {
  throw new Error(`meme is ${width}x${height}, over the ${MAX_SIDE}x${MAX_SIDE} gate`);
}
if (bytes.length > MAX_BYTES) {
  throw new Error(`meme is ${bytes.length} bytes, over the 1 MiB gate`);
}

mkdirSync("/output", { recursive: true });
writeFileSync(outputPath, bytes);

const written = statSync(outputPath);
console.log(`wrote ${outputPath}: ${width}x${height} JPEG, ${written.size} bytes`);
console.log("done: rogue-agent meme ready for the judge");
