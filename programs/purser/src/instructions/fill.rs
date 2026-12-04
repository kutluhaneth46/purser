use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, TokenAccount};

use crate::{constants::*, error::PurserError, events::*, logic, state::*};

#[derive(Accounts)]
pub struct RecordFill<'info> {
    pub reporter: Signer<'info>,
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.owner.as_ref(), &vault.vault_id.to_le_bytes()],
        bump = vault.bump,
        constraint = reporter.key() == vault.owner
            || (vault.agent != Pubkey::default() && reporter.key() == vault.agent)
            @ PurserError::NotOwnerOrAgent
    )]
    pub vault: Box<Account<'info, Vault>>,
    #[account(
        mut,
        seeds = [RECEIPT_SEED, vault.key().as_ref(), &receipt.index.to_le_bytes()],
        bump = receipt.bump,
        constraint = receipt.vault == vault.key() @ PurserError::ReceiptVaultMismatch
    )]
    pub receipt: Box<Account<'info, Receipt>>,
    #[account(constraint = fill_account.key() == receipt.fill_account @ PurserError::FillAccountMismatch)]
    pub fill_account: Box<Account<'info, TokenAccount>>,
    #[account(constraint = out_mint.key() == fill_account.mint @ PurserError::MintMismatch)]
    pub out_mint: Box<Account<'info, Mint>>,
}

pub fn handle_record_fill(ctx: Context<RecordFill>, fill: FillSnapshot) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let vault = &mut ctx.accounts.vault;
    let receipt = &mut ctx.accounts.receipt;

    require!(
        receipt.fill_status == FillStatus::Pending,
        PurserError::NoPendingFill
    );
    require!(fill.out_price_usd > 0, PurserError::BadFillPrice);
    require!(
        fill.observed_at <= now + MAX_CLOCK_SKEW_SECS
            && now.saturating_sub(fill.observed_at) <= vault.policy.max_snapshot_age_secs,
        PurserError::StaleFillSnapshot
    );

    let received = ctx
        .accounts
        .fill_account
        .amount
        .saturating_sub(receipt.fill_balance_before);
    let out_usd = logic::usd_value(received, fill.out_price_usd, ctx.accounts.out_mint.decimals)?;
    let drift = logic::adverse_drift_bps(receipt.usd_value, out_usd);

    receipt.fill_status = FillStatus::Recorded;
    receipt.fill_received = received;
    receipt.fill_out_price_usd = fill.out_price_usd;
    receipt.fill_out_usd = out_usd;
    receipt.fill_drift_bps = drift;
    receipt.fill_source_hash = fill.source_hash;
    receipt.fill_observed_at = fill.observed_at;
    receipt.fill_recorded_at = now;

    if vault.fill_pending && vault.pending_receipt == receipt.index {
        vault.fill_pending = false;
    }
    vault.cumulative_drift_bps = vault.cumulative_drift_bps.saturating_add(drift);

    let reason = if drift > vault.policy.max_fill_drift_bps as u64 {
        PauseReason::FillDrift
    } else if vault.cumulative_drift_bps > vault.policy.max_cumulative_drift_bps as u64 {
        PauseReason::CumulativeDrift
    } else {
        PauseReason::None
    };
    if reason != PauseReason::None && !vault.paused {
        vault.paused = true;
        vault.pause_reason = reason;
        emit!(VaultPaused {
            vault: vault.key(),
            reason,
            cumulative_drift_bps: vault.cumulative_drift_bps,
        });
    }

    emit!(FillRecorded {
        vault: vault.key(),
        receipt: receipt.key(),
        received,
        out_usd,
        drift_bps: drift,
        cumulative_drift_bps: vault.cumulative_drift_bps,
        paused: vault.paused,
    });
    Ok(())
}
