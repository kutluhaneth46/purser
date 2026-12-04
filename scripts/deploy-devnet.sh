#!/usr/bin/env bash
# Builds Purser and deploys it to Solana devnet.
# Usage: PAYER=path/to/payer.json PROGRAM_KEYPAIR=path/to/program-keypair.json scripts/deploy-devnet.sh
set -euo pipefail
: "${PAYER:?set PAYER to the fee payer keypair}"
: "${PROGRAM_KEYPAIR:?set PROGRAM_KEYPAIR to the program keypair}"
anchor build
cp target/idl/purser.json idl/purser.json
solana program deploy target/deploy/purser.so \
  --program-id "$PROGRAM_KEYPAIR" \
  --keypair "$PAYER" \
  --url devnet
solana program show "$(solana-keygen pubkey "$PROGRAM_KEYPAIR")" --url devnet
