import assert from "node:assert/strict";
import test from "node:test";
import { validateArtwork } from "./store";
import { ARTWORK_MAX_BYTES, artworkFileError } from "./artwork-file";

// Upload validation reads PNG dimensions from the IHDR header.
function artwork(width: number, height: number) {
  const header = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header);
  header.write("IHDR", 12, "ascii");
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return new File([header], "cover.png", { type: "image/png" });
}

test("artwork accepts the minimum size and larger square images", async () => {
  for (const size of [3000, 3001, 4000, 6000]) {
    assert.equal((await validateArtwork(artwork(size, size))).filename, "cover.png");
  }
});

test("artwork rejects undersized and nonsquare images even when both sides exceed the minimum", async () => {
  for (const [width, height] of [[2999, 2999], [3000, 2999], [4000, 3000], [3000, 4000]]) {
    await assert.rejects(validateArtwork(artwork(width, height)), /square and at least 3000×3000px/);
  }
});

test("browser and server reject oversized artwork even when its dimensions are valid", async () => {
  const header = await artwork(3000, 3000).arrayBuffer();
  const file = new File([header, new Uint8Array(ARTWORK_MAX_BYTES)], "large-cover.png", { type: "image/png" });
  const error = artworkFileError(file);
  assert.match(error!, /10 MB or smaller/);
  await assert.rejects(validateArtwork(file), { message: error! });
});

test("file selection accepts the size limit and rejects empty or unsupported artwork", () => {
  assert.equal(artworkFileError({ type: "image/jpeg", size: ARTWORK_MAX_BYTES }), null);
  assert.match(artworkFileError({ type: "image/png", size: 0 })!, /empty/);
  assert.match(artworkFileError({ type: "image/gif", size: 100 })!, /JPEG, PNG, or WebP/);
});
