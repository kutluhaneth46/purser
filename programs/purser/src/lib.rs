pub mod constants;
pub mod error;
pub mod events;
pub mod instructions;
pub mod logic;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP");

#[program]
pub mod purser {
    use super::*;

    /// Owner creates a vault and signs its first policy.
    pub fn init_vault(ctx: Context<InitVault>, vault_id: u64, policy: Policy) -> Result<()> {
        instructions::owner::handle_init_vault(ctx, vault_id, policy)
    }

    /// Owner signs a new policy. The version goes up and the hash changes.
    pub fn set_policy(ctx: Context<OwnerOnly>, policy: Policy) -> Result<()> {
        instructions::owner::handle_set_policy(ctx, policy)
    }

    /// Owner registers the agent key. Pass the default key to revoke it.
    pub fn set_agent(ctx: Context<OwnerOnly>, agent: Pubkey) -> Result<()> {
        instructions::owner::handle_set_agent(ctx, agent)
    }

    pub fn pause(ctx: Context<OwnerOnly>) -> Result<()> {
        instructions::owner::handle_pause(ctx)
    }

    /// Owner resumes the agent. Clears accumulated drift and any stuck fill.
    pub fn unpause(ctx: Context<OwnerOnly>) -> Result<()> {
        instructions::owner::handle_unpause(ctx)
    }

    /// Creates the vault token account for a mint. Anyone may pay for it.
    pub fn open_token_account(ctx: Context<OpenTokenAccount>) -> Result<()> {
        instructions::owner::handle_open_token_account(ctx)
    }

    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        instructions::owner::handle_withdraw(ctx, amount)
    }

    /// Agent asks to spend. The vault checks the policy against the snapshot,
    /// writes a receipt either way, and only moves tokens when allowed.
    pub fn spend(ctx: Context<Spend>, amount: u64, snapshot: MarketSnapshot) -> Result<()> {
        instructions::spend::handle_spend(ctx, amount, snapshot)
    }

    /// Measures what actually came back after a swap and pauses the agent
    /// when the loss versus the reference price is too large.
    pub fn record_fill(ctx: Context<RecordFill>, fill: FillSnapshot) -> Result<()> {
        instructions::fill::handle_record_fill(ctx, fill)
    }
}
