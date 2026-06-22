# ════════════════════════════════════════════════════════════════════
#  SplannesAI — Multi-stage Dockerfile for Render
#
#  Builds the Bantu interpreter from source inside Ubuntu 22.04 (so the
#  resulting binary is 100% ABI-compatible with the runtime image),
#  then copies it into a slim runtime image alongside the app.
# ════════════════════════════════════════════════════════════════════

# ─── Stage 1: Builder ──────────────────────────────────────────────
FROM ubuntu:22.04 AS builder

ENV DEBIAN_FRONTEND=noninteractive

# Build tools + dev headers for SQLite and libcurl.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        build-essential \
        g++ \
        gcc \
        make \
        binutils \
        file \
        libsqlite3-dev \
        libcurl4-openssl-dev \
        ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build

# Copy the Bantu interpreter source tree
COPY bantu-src/compiler/ /build/compiler/

# Show what we have, so the Render log clearly shows tool versions.
RUN echo "=== Builder environment ===" \
    && uname -a \
    && cat /etc/os-release | head -3 \
    && g++ --version | head -1 \
    && gcc --version | head -1 \
    && ld --version | head -1

# Build Bantu inside Ubuntu 22.04 — guaranteed ABI compatibility.
RUN cd /build/compiler \
    && chmod +x build.sh \
    && ./build.sh

# Verify the binary exists and is a Linux executable.
RUN test -f /build/compiler/build/bantu \
    && file /build/compiler/build/bantu \
    && cp /build/compiler/build/bantu /build/bantu \
    && chmod +x /build/bantu

# ─── Stage 2: Runtime ──────────────────────────────────────────────
FROM ubuntu:22.04

# Avoid tzdata / interactive prompts
ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Africa/Dar_es_Salaam

# Runtime libraries the Bantu binary needs:
#   - libsqlite3-0  → libsqlite3.so.0  (SQLite)
#   - libcurl4      → libcurl.so.4     (Bantu's HTTP client, OpenSSL flavor)
#   - ca-certificates → TLS roots
#   - sqlite3       → optional CLI for DB inspection
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libsqlite3-0 \
        ca-certificates \
        sqlite3 \
        libcurl4 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy the freshly-built Bantu binary from the builder stage
COPY --from=builder /build/bantu /usr/local/bin/bantu
RUN chmod +x /usr/local/bin/bantu

# Copy the application (Bantu backend modules + static frontend)
# server.b is the entry point; db.b / login.b / register.b / chat.b / image.b
# are pulled in via Bantu's `include` directive at runtime.
COPY server.b   /app/server.b
COPY db.b       /app/db.b
COPY login.b    /app/login.b
COPY register.b /app/register.b
COPY chat.b     /app/chat.b
COPY image.b    /app/image.b
COPY bantu.json /app/bantu.json
COPY public/    /app/public/

# Render mounts a persistent volume at /data for SQLite.
# Create it with world-writable perms so the bantu process can write
# regardless of which UID Render runs the container as.
RUN mkdir -p /data && chmod 777 /data

# Default port (Render injects $PORT)
ENV PORT=8080
EXPOSE 8080

# Pre-flight check: print glibc/libstdc++ requirements and verify the
# binary can actually start.
RUN echo "=== Bantu binary pre-flight ===" \
    && ldd /usr/local/bin/bantu \
    && /usr/local/bin/bantu --version

# Run the Bantu interpreter on server.b.
# Bantu's sua.server.listen($PORT) blocks forever, accepting HTTP.
CMD ["bantu", "run", "server.b"]
