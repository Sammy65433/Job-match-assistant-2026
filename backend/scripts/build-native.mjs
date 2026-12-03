/**
 * Build the Rust scoring core and place the shared library where Node expects
 * it (`backend/native/jat_core.node`).
 *
 * Cargo itself knows how to produce a cdylib; this script only handles the
 * platform-specific file name and the final copy. That avoids adding
 * @napi-rs/cli as another dependency.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const manifestPath = path.join(backendDir, "rust-core", "Cargo.toml");
const profile = process.env.RUST_PROFILE === "debug" ? "debug" : "release";

// The rustup installer used in this environment was run with --no-modify-path.
// Fall back to the standard install location so `npm run build:native` works
// from a fresh shell without editing the user's dotfiles.
function cargoBinary() {
  if (process.env.CARGO) return process.env.CARGO;

  const executable = process.platform === "win32" ? "cargo.exe" : "cargo";
  const rustupCargo = path.join(os.homedir(), ".cargo", "bin", executable);
  return existsSync(rustupCargo) ? rustupCargo : "cargo";
}

const args = ["build", "--manifest-path", manifestPath];
if (profile === "release") args.push("--release");

console.log(`Building Rust scoring core (${profile})...`);

const result = spawnSync(cargoBinary(), args, {
  cwd: backendDir,
  stdio: "inherit"
});

if (result.error) {
  if (result.error.code === "ENOENT") {
    console.error(
      "cargo was not found. Install Rust from https://rustup.rs and run npm run build:native again."
    );
  } else {
    console.error("Could not run cargo:", result.error.message);
  }
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const artifactName =
  process.platform === "win32"
    ? "jat_core.dll"
    : process.platform === "darwin"
      ? "libjat_core.dylib"
      : "libjat_core.so";

const builtPath = path.join(
  backendDir,
  "rust-core",
  "target",
  profile,
  artifactName
);

if (!existsSync(builtPath)) {
  console.error(`Cargo finished but ${builtPath} was not found.`);
  process.exit(1);
}

const outputDir = path.join(backendDir, "native");
mkdirSync(outputDir, { recursive: true });

const outputPath = path.join(outputDir, "jat_core.node");
copyFileSync(builtPath, outputPath);

console.log(`Rust scoring core ready: ${outputPath}`);
console.log(
  "Native scoring is used automatically when this file is present. Set USE_RUST_SCORING=0 to force JavaScript."
);
