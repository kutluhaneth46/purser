use anchor_lang::prelude::*;

use crate::constants::MAX_ALLOWED_MINTS;

/// Rules the owner signs. The agent can never change them.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Debug, InitSpace)]
pub struct Policy {
    /// Most the agent may spend in one UTC day, in micro USD.
    pub daily_cap_usd: u64,
    /// Most the agent may spend in one transaction, in micro USD.
    pub per_tx_cap_usd: u64,
    /// Largest allowed gap between the execution quote and the Coingecko price.
    pub max_price_deviation_bps: u16,
    /// Smallest pool liquidity the token must have, in whole USD.
    pub min_liquidity_usd: u64,
    /// Youngest pool the agent may touch, in seconds.
    pub min_pool_age_secs: i64,
    /// Oldest market snapshot the vault accepts, in seconds.
    pub max_snapshot_age_secs: i64,
    /// One fill that loses more than this versus the reference pauses the agent.
    pub max_fill_drift_bps: u16,
    /// Accumulated fill loss above this pauses the agent.
    pub max_cumulative_drift_bps: u32,
    /// Mints the agent may spend.
    #[max_len(MAX_ALLOWED_MINTS)]
    pub allowed_mints: Vec<Pubkey>,
}

/// Market data the agent read from Coingecko right before acting.
/// `source_hash` is the SHA256 of the raw API responses, so anyone holding
/// the saved responses can prove which data a decision was based on.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct MarketSnapshot {
    /// Coingecko USD price of one whole token, in micro USD.
    pub price_usd: u64,
    /// USD price implied by the execution quote, in micro USD.
    pub quote_price_usd: u64,
    /// Liquidity of the reference pool, the most traded one, in whole USD.
    pub liquidity_usd: u64,
    /// Unix time the reference pool was created.
    pub pool_created_at: i64,
    /// Unix time the data was read.
    pub observed_at: i64,
    /// SHA256 of the raw Coingecko responses.
    pub source_hash: [u8; 32],
}

/// Coingecko price used to value what came back after a swap.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct FillSnapshot {
    pub out_price_usd: u64,
    pub observed_at: i64,
    pub source_hash: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum PauseReason {
    None,
    Owner,
    FillDrift,
    CumulativeDrift,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum Decision {
    Allowed,
    DeniedPaused,
    DeniedMintNotAllowed,
    DeniedStaleSnapshot,
    DeniedBadPrice,
    DeniedPriceDeviation,
    DeniedThinLiquidity,
    DeniedYoungPool,
    DeniedPerTxCap,
    DeniedDailyCap,
    DeniedInsufficientBalance,
    DeniedFillPending,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum FillStatus {
    NotTracked,
    Pending,
    Recorded,
    Waived,
}

#[account]
#[derive(InitSpace)]
pub struct Vault {
    pub owner: Pubkey,
    pub vault_id: u64,
    /// Registered agent. The default key means no agent.
    pub agent: Pubkey,
    pub policy: Policy,
    pub policy_version: u32,
    /// SHA256 of the serialized policy, copied into every receipt.
    pub policy_hash: [u8; 32],
    pub policy_set_at: i64,
    pub paused: bool,
    pub pause_reason: PauseReason,
    pub day_index: i64,
    pub spent_today_usd: u64,
    pub total_spent_usd: u64,
    pub receipt_count: u64,
    pub allowed_count: u64,
    pub denied_count: u64,
    pub cumulative_drift_bps: u64,
    pub fill_pending: bool,
    pub pending_receipt: u64,
    pub bump: u8,
}

/// One allow or deny decision, kept onchain for good.
#[account]
#[derive(InitSpace)]
pub struct Receipt {
    pub vault: Pubkey,
    pub index: u64,
    pub agent: Pubkey,
    pub decision: Decision,
    pub mint: Pubkey,
    pub amount: u64,
    pub destination: Pubkey,
    pub usd_value: u64,
    pub price_usd: u64,
    pub quote_price_usd: u64,
    pub deviation_bps: u64,
    pub liquidity_usd: u64,
    pub pool_created_at: i64,
    pub observed_at: i64,
    pub source_hash: [u8; 32],
    pub policy_version: u32,
    pub policy_hash: [u8; 32],
    pub decided_at: i64,
    pub slot: u64,
    pub fill_status: FillStatus,
    pub fill_account: Pubkey,
    pub fill_balance_before: u64,
    pub fill_received: u64,
    pub fill_out_price_usd: u64,
    pub fill_out_usd: u64,
    pub fill_drift_bps: u64,
    pub fill_source_hash: [u8; 32],
    pub fill_observed_at: i64,
    pub fill_recorded_at: i64,
    pub bump: u8,
}
