#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

SPEC_PATH="${1:-${REPO_ROOT}/templates/sample-mcp-spec.json}"
TARGET="${2:-python}"
OUT_DIR="${3:-${REPO_ROOT}/out}"
DRY_RUN="${4:-false}"

PY_BIN="python3"
if ! command -v "${PY_BIN}" >/dev/null 2>&1; then
  PY_BIN="python"
fi

ARGS=("--spec" "${SPEC_PATH}" "--target" "${TARGET}" "--out" "${OUT_DIR}")
if [[ "${DRY_RUN}" == "true" || "${DRY_RUN}" == "--dry-run" ]]; then
  ARGS+=("--dry-run")
fi

"${PY_BIN}" "${SCRIPT_DIR}/scaffold_mcp_server.py" "${ARGS[@]}"
node "${SCRIPT_DIR}/mcp_conformance_tester.ts" --cmd "node ${SCRIPT_DIR}/demo_stdio_server.js"
