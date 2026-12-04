use anchor_lang::prelude::*;

#[error_code]
pub enum PurserError {
    #[msg("Only the vault owner can do this")]
    NotOwner,
    #[msg("Signer is not the registered agent of this vault")]
    NotAgent,
    #[msg("Signer is neither the owner nor the agent")]
    NotOwnerOrAgent,
    #[msg("Policy allows too many mints")]
    TooManyMints,
    #[msg("Policy has a duplicate mint")]
    DuplicateMint,
    #[msg("Per transaction cap must be positive and not above the daily cap")]
    InvalidCaps,
    #[msg("A basis point value is above 10000")]
    InvalidBps,
    #[msg("Snapshot age limit must be positive")]
    InvalidSnapshotAge,
    #[msg("Amount must be positive")]
    ZeroAmount,
    #[msg("Token account does not belong to this vault")]
    WrongVaultTokenAccount,
    #[msg("Token account mint does not match")]
    MintMismatch,
    #[msg("Receipt does not belong to this vault")]
    ReceiptVaultMismatch,
    #[msg("This receipt has no pending fill")]
    NoPendingFill,
    #[msg("Fill token account does not match the receipt")]
    FillAccountMismatch,
    #[msg("Fill price snapshot is stale or in the future")]
    StaleFillSnapshot,
    #[msg("Fill price must be positive")]
    BadFillPrice,
    #[msg("Fill account must be a different vault token account")]
    BadFillAccount,
    #[msg("Arithmetic overflow")]
    MathOverflow,
}
