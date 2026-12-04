//! Pure decision logic, kept apart from account handling so it can be unit tested.

use anchor_lang::prelude::*;

use crate::{constants::*, error::PurserError, state::*};

pub fn validate_policy(policy: &Policy) -> Result<()> {
    require!(
        policy.allowed_mints.len() <= MAX_ALLOWED_MINTS,
        PurserError::TooManyMints
    );
    for (i, a) in policy.allowed_mints.iter().enumerate() {
        require!(
            !policy.allowed_mints[i + 1..].contains(a),
            PurserError::DuplicateMint
        );
    }
    require!(
        policy.per_tx_cap_usd > 0 && policy.per_tx_cap_usd <= policy.daily_cap_usd,
        PurserError::InvalidCaps
    );
    require!(
        (policy.max_price_deviation_bps as u64) <= BPS
            && (policy.max_fill_drift_bps as u64) <= BPS
            && (policy.max_cumulative_drift_bps as u64) <= BPS * 10,
        PurserError::InvalidBps
    );
    require!(
        policy.max_snapshot_age_secs > 0 && policy.min_pool_age_secs >= 0,
        PurserError::InvalidSnapshotAge
    );
    Ok(())
}

pub fn policy_hash(policy: &Policy) -> [u8; 32] {
    let mut bytes = Vec::with_capacity(256);
    policy.serialize(&mut bytes).expect("policy serializes");
    solana_sha256_hasher::hash(&bytes).to_bytes()
}

/// USD value in micro USD of `amount` base units priced at `price_usd` micro USD per whole token.
pub fn usd_value(amount: u64, price_usd: u64, decimals: u8) -> Result<u64> {
    let scale = 10u128
        .checked_pow(decimals as u32)
        .ok_or(PurserError::MathOverflow)?;
    let v = (amount as u128)
        .checked_mul(price_usd as u128)
        .ok_or(PurserError::MathOverflow)?
        / scale;
    u64::try_from(v).map_err(|_| error!(PurserError::MathOverflow))
}

/// Absolute gap between two prices in basis points of the reference.
pub fn deviation_bps(reference: u64, other: u64) -> u64 {
    if reference == 0 {
        return u64::MAX;
    }
    let diff = (reference as i128 - other as i128).unsigned_abs();
    let bps = diff * BPS as u128 / reference as u128;
    u64::try_from(bps).unwrap_or(u64::MAX)
}

/// Loss in basis points when `received_usd` came back for `paid_usd`. Gains count as zero.
pub fn adverse_drift_bps(paid_usd: u64, received_usd: u64) -> u64 {
    if paid_usd == 0 || received_usd >= paid_usd {
        return 0;
    }
    ((paid_usd - received_usd) as u128 * BPS as u128 / paid_usd as u128) as u64
}

pub fn day_index(now: i64) -> i64 {
    now.div_euclid(SECONDS_PER_DAY)
}

pub struct Evaluation {
    pub decision: Decision,
    pub usd_value: u64,
    pub deviation_bps: u64,
}

pub struct SpendContext<'a> {
    pub policy: &'a Policy,
    pub paused: bool,
    pub fill_pending: bool,
    pub spent_today_usd: u64,
    pub mint: &'a Pubkey,
    /// Mint the agent is buying when the spend is a swap.
    pub out_mint: Option<&'a Pubkey>,
    pub decimals: u8,
    pub balance: u64,
    pub now: i64,
}

/// Runs every rule in a fixed order and returns the first failure, or Allowed.
pub fn evaluate(ctx: &SpendContext, amount: u64, s: &MarketSnapshot) -> Result<Evaluation> {
    let deviation = deviation_bps(s.price_usd, s.quote_price_usd);
    let usd = if s.price_usd == 0 {
        0
    } else {
        usd_value(amount, s.price_usd, ctx.decimals)?
    };
    let p = ctx.policy;
    let decision = if ctx.paused {
        Decision::DeniedPaused
    } else if ctx.fill_pending {
        Decision::DeniedFillPending
    } else if !p.allowed_mints.contains(ctx.mint)
        || ctx.out_mint.is_some_and(|m| !p.allowed_mints.contains(m))
    {
        Decision::DeniedMintNotAllowed
    } else if s.observed_at > ctx.now + MAX_CLOCK_SKEW_SECS
        || ctx.now.saturating_sub(s.observed_at) > p.max_snapshot_age_secs
    {
        Decision::DeniedStaleSnapshot
    } else if s.price_usd == 0 || s.quote_price_usd == 0 || usd == 0 {
        Decision::DeniedBadPrice
    } else if deviation > p.max_price_deviation_bps as u64 {
        Decision::DeniedPriceDeviation
    } else if s.liquidity_usd < p.min_liquidity_usd {
        Decision::DeniedThinLiquidity
    } else if ctx.now.saturating_sub(s.pool_created_at) < p.min_pool_age_secs {
        Decision::DeniedYoungPool
    } else if usd > p.per_tx_cap_usd {
        Decision::DeniedPerTxCap
    } else if ctx.spent_today_usd.saturating_add(usd) > p.daily_cap_usd {
        Decision::DeniedDailyCap
    } else if amount > ctx.balance {
        Decision::DeniedInsufficientBalance
    } else {
        Decision::Allowed
    };
    Ok(Evaluation {
        decision,
        usd_value: usd,
        deviation_bps: deviation,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn policy(mint: Pubkey) -> Policy {
        Policy {
            daily_cap_usd: 100_000_000,
            per_tx_cap_usd: 25_000_000,
            max_price_deviation_bps: 150,
            min_liquidity_usd: 50_000,
            min_pool_age_secs: 3 * SECONDS_PER_DAY,
            max_snapshot_age_secs: 120,
            max_fill_drift_bps: 300,
            max_cumulative_drift_bps: 500,
            allowed_mints: vec![mint],
        }
    }

    fn snap(now: i64) -> MarketSnapshot {
        MarketSnapshot {
            price_usd: 150_000_000,
            quote_price_usd: 150_500_000,
            liquidity_usd: 2_000_000,
            pool_created_at: now - 30 * SECONDS_PER_DAY,
            observed_at: now - 5,
            source_hash: [7; 32],
        }
    }

    fn run(p: &Policy, mint: &Pubkey, amount: u64, s: &MarketSnapshot, spent: u64) -> Decision {
        let c = SpendContext {
            policy: p,
            paused: false,
            fill_pending: false,
            spent_today_usd: spent,
            mint,
            out_mint: None,
            decimals: 9,
            balance: 10_000_000_000,
            now: 1_800_000_000,
        };
        evaluate(&c, amount, s).unwrap().decision
    }

    #[test]
    fn math() {
        assert_eq!(usd_value(1_000_000_000, 150_000_000, 9).unwrap(), 150_000_000);
        assert_eq!(usd_value(500_000, 1_000_000, 6).unwrap(), 500_000);
        assert_eq!(deviation_bps(100, 101), 100);
        assert_eq!(deviation_bps(100, 99), 100);
        assert_eq!(deviation_bps(0, 99), u64::MAX);
        assert_eq!(adverse_drift_bps(1000, 970), 300);
        assert_eq!(adverse_drift_bps(1000, 1100), 0);
        assert_eq!(day_index(86_399), 0);
        assert_eq!(day_index(86_400), 1);
        assert!(usd_value(u64::MAX, u64::MAX, 0).is_err());
    }

    #[test]
    fn rules_in_order() {
        let mint = Pubkey::new_unique();
        let p = policy(mint);
        let now = 1_800_000_000;
        // 0.1 SOL at 150 USD is 15 USD, inside every rule.
        assert_eq!(run(&p, &mint, 100_000_000, &snap(now), 0), Decision::Allowed);
        assert_eq!(
            run(&p, &Pubkey::new_unique(), 100_000_000, &snap(now), 0),
            Decision::DeniedMintNotAllowed
        );
        let mut s = snap(now);
        s.observed_at = now - 121;
        assert_eq!(run(&p, &mint, 100_000_000, &s, 0), Decision::DeniedStaleSnapshot);
        s.observed_at = now + 31;
        assert_eq!(run(&p, &mint, 100_000_000, &s, 0), Decision::DeniedStaleSnapshot);
        let mut s = snap(now);
        s.price_usd = 0;
        assert_eq!(run(&p, &mint, 100_000_000, &s, 0), Decision::DeniedBadPrice);
        let mut s = snap(now);
        s.quote_price_usd = 153_000_000;
        assert_eq!(run(&p, &mint, 100_000_000, &s, 0), Decision::DeniedPriceDeviation);
        let mut s = snap(now);
        s.liquidity_usd = 49_999;
        assert_eq!(run(&p, &mint, 100_000_000, &s, 0), Decision::DeniedThinLiquidity);
        let mut s = snap(now);
        s.pool_created_at = now - 3600;
        assert_eq!(run(&p, &mint, 100_000_000, &s, 0), Decision::DeniedYoungPool);
        // 0.2 SOL is 30 USD, above the 25 USD per transaction cap.
        assert_eq!(run(&p, &mint, 200_000_000, &snap(now), 0), Decision::DeniedPerTxCap);
        assert_eq!(
            run(&p, &mint, 100_000_000, &snap(now), 90_000_000),
            Decision::DeniedDailyCap
        );
    }

    #[test]
    fn policy_validation() {
        let mint = Pubkey::new_unique();
        assert!(validate_policy(&policy(mint)).is_ok());
        let mut p = policy(mint);
        p.per_tx_cap_usd = p.daily_cap_usd + 1;
        assert!(validate_policy(&p).is_err());
        let mut p = policy(mint);
        p.allowed_mints = vec![mint, mint];
        assert!(validate_policy(&p).is_err());
        let mut p = policy(mint);
        p.allowed_mints = (0..9).map(|_| Pubkey::new_unique()).collect();
        assert!(validate_policy(&p).is_err());
        let mut p = policy(mint);
        p.max_price_deviation_bps = 10_001;
        assert!(validate_policy(&p).is_err());
        let mut p = policy(mint);
        p.max_snapshot_age_secs = 0;
        assert!(validate_policy(&p).is_err());
        assert_ne!(policy_hash(&policy(mint)), policy_hash(&p));
    }
}
