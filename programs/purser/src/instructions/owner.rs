use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{self, Mint, Token, TokenAccount, TransferChecked},
};

use crate::{constants::*, error::PurserError, events::*, logic, state::*};

#[derive(Accounts)]
#[instruction(vault_id: u64)]
pub struct InitVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        init,
        payer = owner,
        space = 8 + Vault::INIT_SPACE,
        seeds = [VAULT_SEED, owner.key().as_ref(), &vault_id.to_le_bytes()],
        bump
    )]
    pub vault: Box<Account<'info, Vault>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct OwnerOnly<'info> {
    pub owner: Signer<'info>,
    #[account(
        mut,
        has_one = owner @ PurserError::NotOwner,
        seeds = [VAULT_SEED, vault.owner.as_ref(), &vault.vault_id.to_le_bytes()],
        bump = vault.bump
    )]
    pub vault: Box<Account<'info, Vault>>,
}

#[derive(Accounts)]
pub struct OpenTokenAccount<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        seeds = [VAULT_SEED, vault.owner.as_ref(), &vault.vault_id.to_le_bytes()],
        bump = vault.bump
    )]
    pub vault: Box<Account<'info, Vault>>,
    pub mint: Box<Account<'info, Mint>>,
    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = mint,
        associated_token::authority = vault,
        associated_token::token_program = token_program
    )]
    pub vault_token: Box<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub owner: Signer<'info>,
    #[account(
        has_one = owner @ PurserError::NotOwner,
        seeds = [VAULT_SEED, vault.owner.as_ref(), &vault.vault_id.to_le_bytes()],
        bump = vault.bump
    )]
    pub vault: Box<Account<'info, Vault>>,
    pub mint: Box<Account<'info, Mint>>,
    #[account(
        mut,
        constraint = vault_token.owner == vault.key() @ PurserError::WrongVaultTokenAccount,
        constraint = vault_token.mint == mint.key() @ PurserError::MintMismatch
    )]
    pub vault_token: Box<Account<'info, TokenAccount>>,
    #[account(mut, constraint = destination.mint == mint.key() @ PurserError::MintMismatch)]
    pub destination: Box<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
}

fn apply_policy(vault_key: Pubkey, vault: &mut Vault, policy: Policy, now: i64) -> Result<()> {
    logic::validate_policy(&policy)?;
    vault.policy_hash = logic::policy_hash(&policy);
    vault.policy = policy;
    vault.policy_version = vault
        .policy_version
        .checked_add(1)
        .ok_or(PurserError::MathOverflow)?;
    vault.policy_set_at = now;
    emit!(PolicySigned {
        vault: vault_key,
        owner: vault.owner,
        version: vault.policy_version,
        policy_hash: vault.policy_hash,
    });
    Ok(())
}

pub fn handle_init_vault(ctx: Context<InitVault>, vault_id: u64, policy: Policy) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let key = ctx.accounts.vault.key();
    let vault = &mut ctx.accounts.vault;
    vault.owner = ctx.accounts.owner.key();
    vault.vault_id = vault_id;
    vault.agent = Pubkey::default();
    vault.policy_version = 0;
    vault.paused = false;
    vault.pause_reason = PauseReason::None;
    vault.day_index = logic::day_index(now);
    vault.spent_today_usd = 0;
    vault.total_spent_usd = 0;
    vault.receipt_count = 0;
    vault.allowed_count = 0;
    vault.denied_count = 0;
    vault.cumulative_drift_bps = 0;
    vault.fill_pending = false;
    vault.pending_receipt = 0;
    vault.bump = ctx.bumps.vault;
    apply_policy(key, vault, policy, now)
}

pub fn handle_set_policy(ctx: Context<OwnerOnly>, policy: Policy) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let key = ctx.accounts.vault.key();
    apply_policy(key, &mut ctx.accounts.vault, policy, now)
}

pub fn handle_set_agent(ctx: Context<OwnerOnly>, agent: Pubkey) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    vault.agent = agent;
    emit!(AgentSet {
        vault: vault.key(),
        agent,
    });
    Ok(())
}

pub fn handle_pause(ctx: Context<OwnerOnly>) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    vault.paused = true;
    vault.pause_reason = PauseReason::Owner;
    emit!(VaultPaused {
        vault: vault.key(),
        reason: PauseReason::Owner,
        cumulative_drift_bps: vault.cumulative_drift_bps,
    });
    Ok(())
}

pub fn handle_unpause(ctx: Context<OwnerOnly>) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    vault.paused = false;
    vault.pause_reason = PauseReason::None;
    vault.cumulative_drift_bps = 0;
    vault.fill_pending = false;
    emit!(VaultResumed { vault: vault.key() });
    Ok(())
}

pub fn handle_open_token_account(_ctx: Context<OpenTokenAccount>) -> Result<()> {
    Ok(())
}

pub fn handle_withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    require!(amount > 0, PurserError::ZeroAmount);
    let vault = &ctx.accounts.vault;
    let id = vault.vault_id.to_le_bytes();
    let seeds: &[&[u8]] = &[VAULT_SEED, vault.owner.as_ref(), &id, &[vault.bump]];
    let signer = &[seeds];
    token::transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.vault_token.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.destination.to_account_info(),
                authority: ctx.accounts.vault.to_account_info(),
            },
            signer,
        ),
        amount,
        ctx.accounts.mint.decimals,
    )?;
    emit!(Withdrawn {
        vault: ctx.accounts.vault.key(),
        mint: ctx.accounts.mint.key(),
        amount,
    });
    Ok(())
}
