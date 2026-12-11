# Dev container image for GitHub Codespaces (spec 036). Tools that need pinned versions live here;
# Node, Docker, gh and Claude Code come from features in devcontainer.json.
# `pnpm gate devcontainer` checks these versions against what CI uses.
FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

# Supabase CLI: the version .github/workflows/deploy-dev.yml pins.
ARG SUPABASE_CLI_VERSION=3.5.0
# Python: the version in .python-version, installed by uv the way CI gets it (CI has no setup-python).
ARG PYTHON_VERSION=3.11
# uv: the Python package manager the repo uses (uv.lock).
COPY --from=ghcr.io/astral-sh/uv:0.11.32 /uv /uvx /usr/local/bin/
ENV UV_PYTHON_INSTALL_DIR=/opt/uv/python
RUN UV_PYTHON_BIN_DIR=/usr/local/bin uv python install "${PYTHON_VERSION}" --default

RUN apt-get update \
  && export DEBIAN_FRONTEND=noninteractive \
  && apt-get install -y --no-install-recommends ffmpeg \
  && curl -fsSL -o /tmp/supabase.deb \
    "https://github.com/supabase/cli/releases/download/v${SUPABASE_CLI_VERSION}/supabase_${SUPABASE_CLI_VERSION}_linux_amd64.deb" \
  && apt-get install -y /tmp/supabase.deb \
  && rm -f /tmp/supabase.deb \
  && rm -rf /var/lib/apt/lists/*
