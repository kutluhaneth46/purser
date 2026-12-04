#!/usr/bin/env bash
# Builds Purser as SBPF v3, the only format devnet accepts for new deployments, and deploys it.
# Usage: PAYER=path/to/payer.json PROGRAM_KEYPAIR=path/to/program-keypair.json scripts/deploy-devnet.sh
set -euo pipefail
: "${PAYER:?set PAYER to the fee payer keypair}"
: "${PROGRAM_KEYPAIR:?set PROGRAM_KEYPAIR to the program keypair}"
anchor build
test "$(readelf -h target/deploy/purser.so | grep -c 'Flags: *0x3')" = 1 || { echo 'build is not SBPF v3'; exit 1; }
cp target/idl/purser.json idl/purser.json
solana program deploy target/deploy/purser.so \
  --program-id "$PROGRAM_KEYPAIR" \
  --keypair "$PAYER" \
  --url devnet
solana program show "$(solana-keygen pubkey "$PROGRAM_KEYPAIR")" --url devnet
