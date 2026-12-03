# syntax=docker/dockerfile:1

# Build the Rust scoring core on Linux so the .node binary matches the runtime
# target. Do not commit a locally built macOS .node file: it will not load here.
FROM rust:1-bookworm AS rust-builder
WORKDIR /build
COPY rust-core ./rust-core
RUN cargo build --release --manifest-path rust-core/Cargo.toml

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV USE_RUST_SCORING=1
WORKDIR /app/backend

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .
RUN mkdir -p native
COPY --from=rust-builder /build/rust-core/target/release/libjat_core.so ./native/jat_core.node

EXPOSE 5003
CMD ["node", "src/server.js"]
