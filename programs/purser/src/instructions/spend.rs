use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::{
    constants::*,
    error::PurserError,
    events::*,
    logic::{self, SpendContext},
    state::*,
};

#[derive(Accounts)]
pub struct Spend<'info> {
    #[account(mut)]
    pub agent: Signer<'info>,
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.owner.as_ref(), &vault.vault_id.to_le_bytes()],
        bump = vault.bump,
        constraint = vault.agent != Pubkey::default() && vault.agent == agent.key() @ PurserError::NotAgent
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
    #[account(
        init,
        payer = agent,
        space = 8 + Receipt::INIT_SPACE,
        seeds = [RECEIPT_SEED, vault.key().as_ref(), &vault.receipt_count.to_le_bytes()],
        bump
    )]
    pub receipt: Box<Account<'info, Receipt>>,
    /// Optional vault token account where the swap output must land.
    /// When given, the vault holds further spends until the fill is recorded.
    pub fill_account: Option<Box<Account<'info, TokenAccount>>>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handle_spend(ctx: Context<Spend>, amount: u64, snapshot: MarketSnapshot) -> Result<()> {
    require!(amount > 0, PurserError::ZeroAmount);
    let clock = Clock::get()?;
    let now = clock.unix_timestamp;
    let vault_key = ctx.accounts.vault.key();

    if let Some(fill) = &ctx.accounts.fill_account {
        require!(
            fill.owner == vault_key && fill.key() != ctx.accounts.vault_token.key(),
            PurserError::BadFillAccount
        );
    }

    let vault = &mut ctx.accounts.vault;
    let today = logic::day_index(now);
    if today != vault.day_index {
        vault.day_index = today;
        vault.spent_today_usd = 0;
    }

    let eval = logic::evaluate(
        &SpendContext {
            policy: &vault.policy,
            paused: vault.paused,
            fill_pending: vault.fill_pending,
            spent_today_usd: vault.spent_today_usd,
            mint: &ctx.accounts.mint.key(),
            out_mint: ctx.accounts.fill_account.as_ref().map(|f| &f.mint),
            decimals: ctx.accounts.mint.decimals,
            balance: ctx.accounts.vault_token.amount,
            now,
        },
        amount,
        &snapshot,
    )?;

    let index = vault.receipt_count;
    let receipt = &mut ctx.accounts.receipt;
    receipt.vault = vault_key;
    receipt.index = index;
    receipt.agent = ctx.accounts.agent.key();
    receipt.decision = eval.decision;
    receipt.mint = ctx.accounts.mint.key();
    receipt.amount = amount;
    receipt.destination = ctx.accounts.destination.key();
    receipt.usd_value = eval.usd_value;
    receipt.price_usd = snapshot.price_usd;
    receipt.quote_price_usd = snapshot.quote_price_usd;
    receipt.deviation_bps = eval.deviation_bps;
    receipt.liquidity_usd = snapshot.liquidity_usd;
    receipt.pool_created_at = snapshot.pool_created_at;
    receipt.observed_at = snapshot.observed_at;
    receipt.source_hash = snapshot.source_hash;
    receipt.policy_version = vault.policy_version;
    receipt.policy_hash = vault.policy_hash;
    receipt.decided_at = now;
    receipt.slot = clock.slot;
    receipt.fill_status = FillStatus::NotTracked;
    receipt.bump = ctx.bumps.receipt;

    vault.receipt_count = index.checked_add(1).ok_or(PurserError::MathOverflow)?;

    if eval.decision == Decision::Allowed {
        vault.allowed_count += 1;
        vault.spent_today_usd = vault
            .spent_today_usd
            .checked_add(eval.usd_value)
            .ok_or(PurserError::MathOverflow)?;
        vault.total_spent_usd = vault
            .total_spent_usd
            .checked_add(eval.usd_value)
            .ok_or(PurserError::MathOverflow)?;
        if let Some(fill) = &ctx.accounts.fill_account {
            receipt.fill_status = FillStatus::Pending;
            receipt.fill_account = fill.key();
            receipt.fill_balance_before = fill.amount;
            vault.fill_pending = true;
            vault.pending_receipt = index;
        }

        let id = vault.vault_id.to_le_bytes();
        let owner = vault.owner;
        let seeds: &[&[u8]] = &[VAULT_SEED, owner.as_ref(), &id, &[vault.bump]];
        let signer = &[seeds];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault_token.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: vault.to_account_info(),
                },
                signer,
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
    } else {
        vault.denied_count += 1;
    }

    emit!(SpendDecided {
        vault: vault_key,
        receipt: receipt.key(),
        index,
        decision: eval.decision,
        mint: receipt.mint,
        amount,
        usd_value: eval.usd_value,
        deviation_bps: eval.deviation_bps,
        source_hash: snapshot.source_hash,
    });
    Ok(())
}
