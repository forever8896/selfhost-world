#!/usr/bin/env bash
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

REQUESTED=("$@")
FAILED=0

should_run() {
  local id="$1"
  if [[ ${#REQUESTED[@]} -eq 0 ]]; then
    return 0
  fi
  for req in "${REQUESTED[@]}"; do
    if [[ "$req" == "$id" ]]; then
      return 0
    fi
  done
  return 1
}

report() {
  local status="$1"
  local id="$2"
  local text="$3"
  echo "${status} ${id} ${text}"
  if [[ "$status" == "FAIL" ]]; then
    FAILED=1
  fi
}

if should_run "01"; then
  if npm run typecheck >/dev/null 2>&1; then
    report "PASS" "01" "Typecheck passes (npm run typecheck)"
  else
    report "FAIL" "01" "Typecheck passes (npm run typecheck)"
  fi
fi

if should_run "02"; then
  if npm run build >/dev/null 2>&1 && [[ -f dist/index.html ]]; then
    report "PASS" "02" "Production build succeeds (dist/index.html generated)"
  else
    report "FAIL" "02" "Production build succeeds (dist/index.html generated)"
  fi
fi

if should_run "03"; then
  if npx vitest run src/lib/__tests__/pairing.test.ts >/dev/null 2>&1; then
    report "PASS" "03" "Pairing engine & command generator eval suite (18/18 cases)"
  else
    report "FAIL" "03" "Pairing engine & command generator eval suite (18/18 cases)"
  fi
fi

if should_run "04"; then
  if npx vitest run src/data/__tests__/catalog.test.ts -t "contains at least 48 unique models|covers every one of the 9 modalities" >/dev/null 2>&1; then
    report "PASS" "04" "All 9 modalities populated (>= 48 models with valid quants & explainers)"
  else
    report "FAIL" "04" "All 9 modalities populated (>= 48 models with valid quants & explainers)"
  fi
fi

if should_run "05"; then
  if npx vitest run src/data/__tests__/catalog.test.ts -t "contains all 6 complete self-hosting guides" >/dev/null 2>&1; then
    report "PASS" "05" "All 6 self-hosting guides populated with valid model cross-links"
  else
    report "FAIL" "05" "All 6 self-hosting guides populated with valid model cross-links"
  fi
fi

if should_run "06"; then
  if npx vitest run src/lib/__tests__/pairing.test.ts -t "Apple 16 GB|RTX 4090|CPU-only 16 GB" >/dev/null 2>&1; then
    report "PASS" "06" "Hardware pairing engine accuracy across Apple Silicon, NVIDIA, and CPU"
  else
    report "FAIL" "06" "Hardware pairing engine accuracy across Apple Silicon, NVIDIA, and CPU"
  fi
fi

if should_run "07"; then
  if npx vitest run src/lib/__tests__/pairing.test.ts -t "Dynamic command generator" >/dev/null 2>&1; then
    report "PASS" "07" "Dynamic multi-runtime command generator (MLX, vLLM TP, ROCm, CPU)"
  else
    report "FAIL" "07" "Dynamic multi-runtime command generator (MLX, vLLM TP, ROCm, CPU)"
  fi
fi

if should_run "08" || should_run "09" || should_run "10"; then
  if [[ -f tools/e2e-verify.mjs ]]; then
    if node tools/e2e-verify.mjs >/dev/null 2>&1; then
      should_run "08" && report "PASS" "08" "Core routes render without console/page errors"
      should_run "09" && report "PASS" "09" "Instant search, modality filter & hardware preset switching work"
      should_run "10" && report "PASS" "10" "Desktop 1440px & Mobile 390px layout + light/dark mode + zero overflow"
    else
      should_run "08" && report "FAIL" "08" "Core routes render without console/page errors"
      should_run "09" && report "FAIL" "09" "Instant search, modality filter & hardware preset switching work"
      should_run "10" && report "FAIL" "10" "Desktop 1440px & Mobile 390px layout + light/dark mode + zero overflow"
    fi
  else
    should_run "08" && report "FAIL" "08" "Core routes render without console/page errors (tools/e2e-verify.mjs not built yet)"
    should_run "09" && report "FAIL" "09" "Instant search, modality filter & hardware preset switching work"
    should_run "10" && report "FAIL" "10" "Desktop 1440px & Mobile 390px layout + light/dark mode + zero overflow"
  fi
fi

exit "$FAILED"
