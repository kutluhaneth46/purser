use anchor_lang::prelude::*;

#[constant]
pub const VAULT_SEED: &[u8] = b"vault";

#[constant]
pub const RECEIPT_SEED: &[u8] = b"receipt";

/// Maximum number of mints an owner can allow in one policy.
pub const MAX_ALLOWED_MINTS: usize = 8;

/// Basis points in one whole.
pub const BPS: u64 = 10_000;

/// USD amounts are stored with six decimals, so 1_000_000 means one dollar.
pub const USD_DECIMALS: u32 = 6;

pub const SECONDS_PER_DAY: i64 = 86_400;

/// A snapshot may be at most this far in the future of the cluster clock.
pub const MAX_CLOCK_SKEW_SECS: i64 = 30;
