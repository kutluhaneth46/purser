use anchor_lang::prelude::*;

use crate::state::{Decision, PauseReason};

#[event]
pub struct PolicySigned {
    pub vault: Pubkey,
    pub owner: Pubkey,
    pub version: u32,
    pub policy_hash: [u8; 32],
}

#[event]
pub struct AgentSet {
    pub vault: Pubkey,
    pub agent: Pubkey,
}

#[event]
pub struct VaultPaused {
    pub vault: Pubkey,
    pub reason: PauseReason,
    pub cumulative_drift_bps: u64,
}

#[event]
pub struct VaultResumed {
    pub vault: Pubkey,
}

#[event]
pub struct SpendDecided {
    pub vault: Pubkey,
    pub receipt: Pubkey,
    pub index: u64,
    pub decision: Decision,
    pub mint: Pubkey,
    pub amount: u64,
    pub usd_value: u64,
    pub deviation_bps: u64,
    pub source_hash: [u8; 32],
}

#[event]
pub struct FillRecorded {
    pub vault: Pubkey,
    pub receipt: Pubkey,
    pub received: u64,
    pub out_usd: u64,
    pub drift_bps: u64,
    pub cumulative_drift_bps: u64,
    pub paused: bool,
}

#[event]
pub struct Withdrawn {
    pub vault: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
}
