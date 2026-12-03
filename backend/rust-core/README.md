# jat-core (Rust scoring core)

Optional native module that replaces the hottest CPU loop in discovery:
scanning every listing title and description for every known skill phrase.

It is **not** a rewrite of the backend. Express, MongoDB, auth, caching, and
Gemini stay in Node. Rust only receives the skill groups that JavaScript already
built and returns a score per listing.

## Why the split is safe

`backend/src/skills.js` remains the single source of truth for the vocabulary
and aliases (`LLM` / `large language models`, `Pro Tools` / `protools`, and so
on). `backend/src/scoringEngine.js` sends those groups to Rust in order, and the
native side scans them in the same order. That keeps `matchedSkills` and
`missingSkills` identical to the JavaScript implementation.

Boundary behavior also matches `containsPhrase` in `skills.js`: a phrase only
counts when it is not glued to an ASCII letter or digit. So `java` does not
match inside `javascript`, and `sql` does not match inside `mysql`. Symbols such
as `c++`, `c#`, `.net`, and `node.js` are matched literally.

## Build locally

Install Rust once:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Then:

```bash
cd backend
npm run build:native
```

`npm run build:native` also finds `~/.cargo/bin/cargo` when `cargo` is not on
`PATH`. For direct Cargo commands, run `source "$HOME/.cargo/env"` first.

This runs `cargo build --release` and copies the platform library to
`backend/native/jat_core.node`. The `native/` directory is gitignored; each
machine and each deployment target builds its own binary.

## Use it

Once the module is built, the app uses it automatically:

```bash
npm start
```

Force the original JavaScript scorer instead:

```bash
USE_RUST_SCORING=0 npm start
```

If the native module is missing or throws, scoring falls back to JavaScript, so
a request never fails because of the Rust layer.

Check the active engine:

```bash
curl -s http://localhost:5003/api/discover/status
```

The response includes:

```json
{
  "scoring": {
    "engine": "rust",
    "rustEnabled": true,
    "nativeAvailable": true,
    "loadError": null
  }
}
```

## Verify parity

```bash
cd backend
npm test                 # JS baseline always runs; Rust parity runs if built
npm run test:native      # fails if the native module is not built
```

The fixtures cover vocabulary ordering, the 3-skill minimum, one-decimal
rounding, `java`/`javascript`, `sql`/`mysql`, `c++` / `c#` / `.net`, audio
aliases, and case/whitespace normalization.

Rust unit tests for the boundary and rounding rules:

```bash
cd backend/rust-core
cargo test
```

## Benchmark before and after

Quick synthetic comparison of just the scoring loop:

```bash
cd backend
npm run bench:scoring
LISTINGS=800 RUNS=30 npm run bench:scoring
```

On this project's 400–800 listing fixtures, the native path was about 2–3×
faster than the JavaScript scorer with identical output. That is the scoring
step only; it does not make the network-bound discovery refresh faster.

For an end-to-end check, use a warm cache so the timed request is not dominated
by source downloads:

```bash
npx autocannon -c 20 -d 20 \
  "http://localhost:5003/api/discover/remote?track=software&skills=react,node.js,sql,python"
```

Compare with `USE_RUST_SCORING=0`. Keep the native path only if p95 latency or
CPU usage improves without any parity mismatch.

## Deploy on Render

Render's native Node runtime does not include Cargo, and a macOS `.node` file
will not load on Linux. Use the included `backend/Dockerfile`, which builds the
Rust artifact on `linux/amd64` and copies it into the Node runtime image.

In the Render dashboard for the backend service:

1. Set **Environment** to **Docker**.
2. Set **Dockerfile Path** to `backend/Dockerfile`.
3. Set **Docker Context** to `backend`.
4. Keep the same environment variables and port (`5003`).

The Dockerfile sets `USE_RUST_SCORING=1`. If the image build fails, the service
does not start; that is deliberate, because a silently missing native module in
production would make the deployment look converted when it is not.

## Notes

- Commit `rust-core/Cargo.lock` after the first successful build so deployments
  resolve the same dependency versions. It is generated locally by Cargo.
- Do not commit `native/` or `rust-core/target/`.
- The napi version uses the N-API 8 ABI, which Node 18+ supports.
- If a future scoring change is made, update the JS implementation first, then
  mirror it in `src/lib.rs`, and rerun `npm test`.
