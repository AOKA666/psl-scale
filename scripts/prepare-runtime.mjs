// Postbuild: put the on-device face model and the MediaPipe wasm runtime
// into dist/runtime/mediapipe/, served from the site's own origin so no
// cross-origin host can refuse the request (hosts answer a workers.dev
// Referer with 404 — see worker.mjs). The model download is pinned by
// checksum; nothing large lives in the source tree.
import { mkdirSync, copyFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task";
// sha256 of the file at MODEL_URL (float16/latest at pin time).
const MODEL_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff";
const out = path.resolve("dist", "runtime", "mediapipe");

mkdirSync(path.join(out, "wasm"), { recursive: true });

// 1. Copy the wasm runtime from the installed package.
const wasmDir = path.resolve("node_modules", "@mediapipe", "tasks-vision", "wasm");
for (const f of readdirSync(wasmDir)) copyFileSync(path.join(wasmDir, f), path.join(out, "wasm", f));

// 2. Fetch the model and verify its checksum.
const res = await fetch(MODEL_URL);
if (!res.ok) throw new Error(`model download failed: ${res.status}`);
const bytes = Buffer.from(await res.arrayBuffer());
const sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== MODEL_SHA256) throw new Error(`model checksum mismatch: got ${sha}, expected ${MODEL_SHA256}`);
writeFileSync(path.join(out, "face_landmarker.task"), bytes);

console.log(`runtime ready: dist/runtime/mediapipe (${(bytes.length / 1e6).toFixed(1)} MB model, ${readdirSync(path.join(out, "wasm")).length} wasm files)`);
