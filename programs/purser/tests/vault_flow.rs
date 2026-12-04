//! End to end tests for the Purser vault, run against the compiled program in LiteSVM.

use {
    anchor_lang::{
        prelude::{Clock, Pubkey},
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    litesvm::{types::FailedTransactionMetadata, LiteSVM},
    litesvm_token::{get_spl_account, spl_token::state::Account as SplAccount, CreateAssociatedTokenAccount, CreateMint, MintTo},
    purser::{Decision, FillSnapshot, FillStatus, MarketSnapshot, PauseReason, Policy, Receipt, Vault},
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

const NOW: i64 = 1_800_000_000;
const DAY: i64 = 86_400;
const USD: u64 = 1_000_000;

struct Env {
    svm: LiteSVM,
    owner: Keypair,
    agent: Keypair,
    stranger: Keypair,
    usdc: Pubkey,
    out: Pubkey,
    other: Pubkey,
    vault: Pubkey,
    vault_usdc: Pubkey,
    vault_out: Pubkey,
    payee: Pubkey,
}

fn token_program() -> Pubkey {
    anchor_spl::token::ID
}

fn ata(owner: &Pubkey, mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(
        &[owner.as_ref(), token_program().as_ref(), mint.as_ref()],
        &anchor_spl::associated_token::ID,
    )
    .0
}

fn vault_pda(owner: &Pubkey, id: u64) -> Pubkey {
    Pubkey::find_program_address(&[purser::VAULT_SEED, owner.as_ref(), &id.to_le_bytes()], &purser::id()).0
}

fn receipt_pda(vault: &Pubkey, index: u64) -> Pubkey {
    Pubkey::find_program_address(&[purser::RECEIPT_SEED, vault.as_ref(), &index.to_le_bytes()], &purser::id()).0
}

fn send(svm: &mut LiteSVM, ix: Instruction, payer: &Keypair, extra: &[&Keypair]) -> Result<(), FailedTransactionMetadata> {
    let mut signers: Vec<&Keypair> = vec![payer];
    signers.extend_from_slice(extra);
    let msg = Message::new_with_blockhash(&[ix], Some(&payer.pubkey()), &svm.latest_blockhash());
    let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), &signers).unwrap();
    let res = svm.send_transaction(tx).map(|_| ());
    svm.expire_blockhash();
    res
}

fn expect_err<T: std::fmt::Debug>(res: Result<T, FailedTransactionMetadata>, code: &str) {
    let err = res.expect_err("transaction should fail");
    let logs = err.meta.logs.join("\n");
    assert!(logs.contains(code), "expected {code} in logs:\n{logs}");
}

fn set_time(svm: &mut LiteSVM, t: i64) {
    let mut c = svm.get_sysvar::<Clock>();
    c.unix_timestamp = t;
    c.slot += 1;
    svm.set_sysvar::<Clock>(&c);
}

fn policy(usdc: Pubkey, out: Pubkey) -> Policy {
    Policy {
        daily_cap_usd: 100 * USD,
        per_tx_cap_usd: 25 * USD,
        max_price_deviation_bps: 150,
        min_liquidity_usd: 50_000,
        min_pool_age_secs: 3 * DAY,
        max_snapshot_age_secs: 120,
        max_fill_drift_bps: 300,
        max_cumulative_drift_bps: 500,
        allowed_mints: vec![usdc, out],
    }
}

fn snap(now: i64) -> MarketSnapshot {
    MarketSnapshot {
        price_usd: USD,
        quote_price_usd: 1_002_000,
        liquidity_usd: 5_000_000,
        pool_created_at: now - 200 * DAY,
        observed_at: now - 10,
        source_hash: [0xab; 32],
    }
}

fn read<T: AccountDeserialize>(svm: &LiteSVM, key: &Pubkey) -> T {
    let acc = svm.get_account(key).expect("account exists");
    T::try_deserialize(&mut acc.data.as_slice()).unwrap()
}

fn balance(svm: &LiteSVM, key: &Pubkey) -> u64 {
    get_spl_account::<SplAccount>(svm, key).unwrap().amount
}

fn ix<A: ToAccountMetas, D: InstructionData>(accounts: A, data: D) -> Instruction {
    Instruction::new_with_bytes(purser::id(), &data.data(), accounts.to_account_metas(None))
}

fn open_token_account(env: &mut Env, mint: Pubkey) -> Pubkey {
    let vault_token = ata(&env.vault, &mint);
    let i = ix(
        purser::accounts::OpenTokenAccount {
            payer: env.owner.pubkey(),
            vault: env.vault,
            mint,
            vault_token,
            token_program: token_program(),
            associated_token_program: anchor_spl::associated_token::ID,
            system_program: system_program::ID,
        },
        purser::instruction::OpenTokenAccount {},
    );
    send(&mut env.svm, i, &env.owner, &[]).unwrap();
    vault_token
}

fn setup() -> Env {
    let mut svm = LiteSVM::new();
    let bytes = include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/purser.so"));
    svm.add_program(purser::id(), bytes).unwrap();
    set_time(&mut svm, NOW);

    let owner = Keypair::new();
    let agent = Keypair::new();
    let stranger = Keypair::new();
    for k in [&owner, &agent, &stranger] {
        svm.airdrop(&k.pubkey(), 10_000_000_000).unwrap();
    }
    let usdc = CreateMint::new(&mut svm, &owner).decimals(6).send().unwrap();
    let out = CreateMint::new(&mut svm, &owner).decimals(9).send().unwrap();
    let other = CreateMint::new(&mut svm, &owner).decimals(6).send().unwrap();
    let payee_owner = Keypair::new();
    let payee = CreateAssociatedTokenAccount::new(&mut svm, &owner, &usdc)
        .owner(&payee_owner.pubkey())
        .send()
        .unwrap();

    let vault = vault_pda(&owner.pubkey(), 1);
    let i = ix(
        purser::accounts::InitVault {
            owner: owner.pubkey(),
            vault,
            system_program: system_program::ID,
        },
        purser::instruction::InitVault {
            vault_id: 1,
            policy: policy(usdc, out),
        },
    );
    send(&mut svm, i, &owner, &[]).unwrap();

    let mut env = Env {
        svm,
        owner,
        agent,
        stranger,
        usdc,
        out,
        other,
        vault,
        vault_usdc: Pubkey::default(),
        vault_out: Pubkey::default(),
        payee,
    };
    env.vault_usdc = open_token_account(&mut env, usdc);
    env.vault_out = open_token_account(&mut env, out);
    MintTo::new(&mut env.svm, &env.owner, &usdc, &env.vault_usdc, 500 * USD).send().unwrap();
    let agent_key = env.agent.pubkey();
    set_agent(&mut env, agent_key).unwrap();
    env
}

fn set_agent(env: &mut Env, agent: Pubkey) -> Result<(), FailedTransactionMetadata> {
    let i = ix(
        purser::accounts::OwnerOnly {
            owner: env.owner.pubkey(),
            vault: env.vault,
        },
        purser::instruction::SetAgent { agent },
    );
    send(&mut env.svm, i, &env.owner, &[])
}

fn owner_ix(env: &mut Env, signer_is_owner: bool, data: impl InstructionData) -> Result<(), FailedTransactionMetadata> {
    let signer = if signer_is_owner { env.owner.insecure_clone() } else { env.stranger.insecure_clone() };
    let i = ix(
        purser::accounts::OwnerOnly {
            owner: signer.pubkey(),
            vault: env.vault,
        },
        data,
    );
    send(&mut env.svm, i, &signer, &[])
}

struct SpendArgs {
    signer: Keypair,
    mint: Pubkey,
    vault_token: Pubkey,
    destination: Pubkey,
    fill_account: Option<Pubkey>,
    amount: u64,
    snapshot: MarketSnapshot,
}

fn spend_args(env: &Env, amount: u64) -> SpendArgs {
    SpendArgs {
        signer: env.agent.insecure_clone(),
        mint: env.usdc,
        vault_token: env.vault_usdc,
        destination: env.payee,
        fill_account: None,
        amount,
        snapshot: snap(env.svm.get_sysvar::<Clock>().unix_timestamp),
    }
}

/// Sends a spend and returns the receipt address it wrote.
fn spend(env: &mut Env, a: SpendArgs) -> Result<Pubkey, FailedTransactionMetadata> {
    let index = read::<Vault>(&env.svm, &env.vault).receipt_count;
    let receipt = receipt_pda(&env.vault, index);
    let i = ix(
        purser::accounts::Spend {
            agent: a.signer.pubkey(),
            vault: env.vault,
            mint: a.mint,
            vault_token: a.vault_token,
            destination: a.destination,
            receipt,
            fill_account: a.fill_account,
            token_program: token_program(),
            system_program: system_program::ID,
        },
        purser::instruction::Spend {
            amount: a.amount,
            snapshot: a.snapshot,
        },
    );
    send(&mut env.svm, i, &a.signer, &[]).map(|_| receipt)
}

#[derive(Clone, Copy)]
enum Who {
    Owner,
    Agent,
    Stranger,
}

fn record_fill(env: &mut Env, who: Who, receipt: Pubkey, price: u64, observed_at: i64) -> Result<(), FailedTransactionMetadata> {
    let signer = match who {
        Who::Owner => env.owner.insecure_clone(),
        Who::Agent => env.agent.insecure_clone(),
        Who::Stranger => env.stranger.insecure_clone(),
    };
    let i = ix(
        purser::accounts::RecordFill {
            reporter: signer.pubkey(),
            vault: env.vault,
            receipt,
            fill_account: env.vault_out,
            out_mint: env.out,
        },
        purser::instruction::RecordFill {
            fill: FillSnapshot {
                out_price_usd: price,
                observed_at,
                source_hash: [0xcd; 32],
            },
        },
    );
    send(&mut env.svm, i, &signer, &[])
}

fn decision_of(env: &Env, receipt: &Pubkey) -> Decision {
    read::<Receipt>(&env.svm, receipt).decision
}

#[test]
fn init_signs_policy_and_only_owner_can_change_it() {
    let mut env = setup();
    let v: Vault = read(&env.svm, &env.vault);
    assert_eq!(v.owner, env.owner.pubkey());
    assert_eq!(v.policy_version, 1);
    assert_eq!(v.policy, policy(env.usdc, env.out));
    assert_eq!(v.policy_hash, purser::logic::policy_hash(&v.policy));
    assert_eq!(v.agent, env.agent.pubkey());

    let mut p = policy(env.usdc, env.out);
    p.daily_cap_usd = 50 * USD;
    expect_err(owner_ix(&mut env, false, purser::instruction::SetPolicy { policy: p.clone() }), "NotOwner");
    owner_ix(&mut env, true, purser::instruction::SetPolicy { policy: p.clone() }).unwrap();
    let v: Vault = read(&env.svm, &env.vault);
    assert_eq!(v.policy_version, 2);
    assert_eq!(v.policy.daily_cap_usd, 50 * USD);
    assert_eq!(v.policy_hash, purser::logic::policy_hash(&p));

    let mut bad = p.clone();
    bad.per_tx_cap_usd = bad.daily_cap_usd + 1;
    expect_err(owner_ix(&mut env, true, purser::instruction::SetPolicy { policy: bad }), "InvalidCaps");
    let mut bad = p.clone();
    bad.allowed_mints = vec![env.usdc, env.usdc];
    expect_err(owner_ix(&mut env, true, purser::instruction::SetPolicy { policy: bad }), "DuplicateMint");
    assert_eq!(read::<Vault>(&env.svm, &env.vault).policy_version, 2);
}

#[test]
fn only_the_registered_agent_can_spend() {
    let mut env = setup();
    let mut a = spend_args(&env, 5 * USD);
    a.signer = env.stranger.insecure_clone();
    expect_err(spend(&mut env, a), "NotAgent");

    // The owner key is not the agent either.
    let mut a = spend_args(&env, 5 * USD);
    a.signer = env.owner.insecure_clone();
    expect_err(spend(&mut env, a), "NotAgent");

    expect_err(set_agent_as_stranger(&mut env), "NotOwner");

    set_agent(&mut env, Pubkey::default()).unwrap();
    expect_err({ let a = spend_args(&env, 5 * USD); spend(&mut env, a) }, "NotAgent");
    assert_eq!(balance(&env.svm, &env.payee), 0);

    let agent = env.agent.pubkey();
    set_agent(&mut env, agent).unwrap();
    let r = { let a = spend_args(&env, 5 * USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r), Decision::Allowed);
}

fn set_agent_as_stranger(env: &mut Env) -> Result<(), FailedTransactionMetadata> {
    let agent = env.stranger.pubkey();
    owner_ix(env, false, purser::instruction::SetAgent { agent })
}

#[test]
fn allowed_spend_moves_tokens_and_writes_full_receipt() {
    let mut env = setup();
    let r = { let a = spend_args(&env, 20 * USD); spend(&mut env, a) }.unwrap();
    assert_eq!(balance(&env.svm, &env.payee), 20 * USD);
    assert_eq!(balance(&env.svm, &env.vault_usdc), 480 * USD);

    let rc: Receipt = read(&env.svm, &r);
    let v: Vault = read(&env.svm, &env.vault);
    assert_eq!(rc.decision, Decision::Allowed);
    assert_eq!(rc.vault, env.vault);
    assert_eq!(rc.index, 0);
    assert_eq!(rc.agent, env.agent.pubkey());
    assert_eq!(rc.mint, env.usdc);
    assert_eq!(rc.amount, 20 * USD);
    assert_eq!(rc.destination, env.payee);
    assert_eq!(rc.usd_value, 20 * USD);
    assert_eq!(rc.price_usd, USD);
    assert_eq!(rc.quote_price_usd, 1_002_000);
    assert_eq!(rc.deviation_bps, 20);
    assert_eq!(rc.liquidity_usd, 5_000_000);
    assert_eq!(rc.observed_at, NOW - 10);
    assert_eq!(rc.source_hash, [0xab; 32]);
    assert_eq!(rc.policy_version, v.policy_version);
    assert_eq!(rc.policy_hash, v.policy_hash);
    assert_eq!(rc.decided_at, NOW);
    assert_eq!(rc.fill_status, FillStatus::NotTracked);
    assert_eq!(v.spent_today_usd, 20 * USD);
    assert_eq!(v.total_spent_usd, 20 * USD);
    assert_eq!((v.receipt_count, v.allowed_count, v.denied_count), (1, 1, 0));
}

#[test]
fn every_rule_denies_with_a_receipt_and_moves_nothing() {
    let mut env = setup();
    let other = env.other;
    let vault_other = open_token_account(&mut env, other);
    MintTo::new(&mut env.svm, &env.owner, &other, &vault_other, 100 * USD).send().unwrap();
    let stranger = env.stranger.pubkey();
    let payee_other = CreateAssociatedTokenAccount::new(&mut env.svm, &env.owner, &other)
        .owner(&stranger)
        .send()
        .unwrap();

    let mut cases: Vec<(SpendArgs, Decision)> = Vec::new();

    let mut a = spend_args(&env, 5 * USD);
    a.mint = env.other;
    a.vault_token = vault_other;
    a.destination = payee_other;
    cases.push((a, Decision::DeniedMintNotAllowed));

    let mut a = spend_args(&env, 5 * USD);
    a.snapshot.observed_at = NOW - 121;
    cases.push((a, Decision::DeniedStaleSnapshot));

    let mut a = spend_args(&env, 5 * USD);
    a.snapshot.observed_at = NOW + 600;
    cases.push((a, Decision::DeniedStaleSnapshot));

    let mut a = spend_args(&env, 5 * USD);
    a.snapshot.price_usd = 0;
    cases.push((a, Decision::DeniedBadPrice));

    let mut a = spend_args(&env, 5 * USD);
    a.snapshot.quote_price_usd = 1_020_000;
    cases.push((a, Decision::DeniedPriceDeviation));

    let mut a = spend_args(&env, 5 * USD);
    a.snapshot.liquidity_usd = 10_000;
    cases.push((a, Decision::DeniedThinLiquidity));

    let mut a = spend_args(&env, 5 * USD);
    a.snapshot.pool_created_at = NOW - 3_600;
    cases.push((a, Decision::DeniedYoungPool));

    cases.push((spend_args(&env, 26 * USD), Decision::DeniedPerTxCap));

    let n = cases.len() as u64;
    for (a, expected) in cases {
        let r = spend(&mut env, a).unwrap();
        let rc: Receipt = read(&env.svm, &r);
        assert_eq!(rc.decision, expected);
        assert_eq!(rc.source_hash, [0xab; 32]);
    }
    assert_eq!(balance(&env.svm, &env.payee), 0);
    assert_eq!(balance(&env.svm, &env.vault_usdc), 500 * USD);
    assert_eq!(balance(&env.svm, &vault_other), 100 * USD);
    let v: Vault = read(&env.svm, &env.vault);
    assert_eq!((v.receipt_count, v.allowed_count, v.denied_count), (n, 0, n));
    assert_eq!(v.spent_today_usd, 0);
}

#[test]
fn daily_cap_holds_and_resets_next_day() {
    let mut env = setup();
    for _ in 0..4 {
        let r = { let a = spend_args(&env, 25 * USD); spend(&mut env, a) }.unwrap();
        assert_eq!(decision_of(&env, &r), Decision::Allowed);
    }
    let r = { let a = spend_args(&env, USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r), Decision::DeniedDailyCap);
    assert_eq!(balance(&env.svm, &env.payee), 100 * USD);

    set_time(&mut env.svm, NOW + DAY);
    let r = { let a = spend_args(&env, 25 * USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r), Decision::Allowed);
    let v: Vault = read(&env.svm, &env.vault);
    assert_eq!(v.spent_today_usd, 25 * USD);
    assert_eq!(v.total_spent_usd, 125 * USD);
}

#[test]
fn insufficient_balance_is_denied_not_reverted() {
    let mut env = setup();
    let mut p = policy(env.usdc, env.out);
    p.daily_cap_usd = 10_000 * USD;
    p.per_tx_cap_usd = 1_000 * USD;
    owner_ix(&mut env, true, purser::instruction::SetPolicy { policy: p }).unwrap();
    let r = { let a = spend_args(&env, 600 * USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r), Decision::DeniedInsufficientBalance);
    assert_eq!(read::<Receipt>(&env.svm, &r).policy_version, 2);
}

fn swap_spend(env: &mut Env, amount: u64) -> Pubkey {
    let mut a = spend_args(env, amount);
    a.fill_account = Some(env.vault_out);
    spend(env, a).unwrap()
}

/// Simulates the swap venue paying `out_units` of the out token back into the vault.
fn deliver(env: &mut Env, out_units: u64) {
    let (owner, out, vault_out) = (env.owner.insecure_clone(), env.out, env.vault_out);
    MintTo::new(&mut env.svm, &owner, &out, &vault_out, out_units).send().unwrap();
}

#[test]
fn fill_is_measured_from_balances_and_bad_fill_pauses_agent() {
    let mut env = setup();
    // 10 USD in, out token worth 2 USD, a perfect fill returns 5 tokens.
    let r1 = swap_spend(&mut env, 10 * USD);
    let rc: Receipt = read(&env.svm, &r1);
    assert_eq!(rc.fill_status, FillStatus::Pending);
    assert_eq!(rc.fill_account, env.vault_out);
    assert!(read::<Vault>(&env.svm, &env.vault).fill_pending);

    // Any new spend waits for the fill.
    let blocked = { let a = spend_args(&env, USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &blocked), Decision::DeniedFillPending);

    deliver(&mut env, 4_900_000_000);
    expect_err(record_fill(&mut env, Who::Stranger, r1, 2 * USD, NOW), "NotOwnerOrAgent");
    expect_err(record_fill(&mut env, Who::Agent, r1, 2 * USD, NOW - 500), "StaleFillSnapshot");
    expect_err(record_fill(&mut env, Who::Agent, r1, 0, NOW), "BadFillPrice");
    record_fill(&mut env, Who::Agent, r1, 2 * USD, NOW).unwrap();
    let rc: Receipt = read(&env.svm, &r1);
    assert_eq!(rc.fill_status, FillStatus::Recorded);
    assert_eq!(rc.fill_received, 4_900_000_000);
    assert_eq!(rc.fill_out_usd, 9_800_000);
    assert_eq!(rc.fill_drift_bps, 200);
    assert_eq!(rc.fill_source_hash, [0xcd; 32]);
    let v: Vault = read(&env.svm, &env.vault);
    assert!(!v.fill_pending && !v.paused);
    assert_eq!(v.cumulative_drift_bps, 200);
    expect_err(record_fill(&mut env, Who::Agent, r1, 2 * USD, NOW), "NoPendingFill");

    // Second swap comes back 10 percent short, above the 3 percent single fill limit.
    let r2 = swap_spend(&mut env, 10 * USD);
    deliver(&mut env, 4_500_000_000);
    record_fill(&mut env, Who::Agent, r2, 2 * USD, NOW).unwrap();
    let v: Vault = read(&env.svm, &env.vault);
    assert!(v.paused);
    assert_eq!(v.pause_reason, PauseReason::FillDrift);
    assert_eq!(read::<Receipt>(&env.svm, &r2).fill_drift_bps, 1_000);

    let r3 = { let a = spend_args(&env, USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r3), Decision::DeniedPaused);

    // Only the owner can resume, and resuming clears accumulated drift.
    expect_err(owner_ix(&mut env, false, purser::instruction::Unpause {}), "NotOwner");
    owner_ix(&mut env, true, purser::instruction::Unpause {}).unwrap();
    let v: Vault = read(&env.svm, &env.vault);
    assert!(!v.paused);
    assert_eq!(v.cumulative_drift_bps, 0);
    let r4 = { let a = spend_args(&env, USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r4), Decision::Allowed);
}

#[test]
fn small_fill_losses_add_up_and_pause_agent() {
    let mut env = setup();
    let mut reasons = Vec::new();
    for _ in 0..3 {
        let r = swap_spend(&mut env, 10 * USD);
        deliver(&mut env, 4_900_000_000);
        record_fill(&mut env, Who::Owner, r, 2 * USD, NOW).unwrap();
        let v: Vault = read(&env.svm, &env.vault);
        reasons.push((v.cumulative_drift_bps, v.paused));
    }
    assert_eq!(reasons, vec![(200, false), (400, false), (600, true)]);
    assert_eq!(read::<Vault>(&env.svm, &env.vault).pause_reason, PauseReason::CumulativeDrift);
}

#[test]
fn better_than_reference_fill_counts_as_zero_drift() {
    let mut env = setup();
    let r = swap_spend(&mut env, 10 * USD);
    deliver(&mut env, 5_100_000_000);
    record_fill(&mut env, Who::Agent, r, 2 * USD, NOW).unwrap();
    assert_eq!(read::<Receipt>(&env.svm, &r).fill_drift_bps, 0);
    assert_eq!(read::<Vault>(&env.svm, &env.vault).cumulative_drift_bps, 0);
}

#[test]
fn fill_account_must_belong_to_vault() {
    let mut env = setup();
    let foreign = CreateAssociatedTokenAccount::new(&mut env.svm, &env.owner, &env.out)
        .owner(&env.agent.pubkey())
        .send()
        .unwrap();
    let mut a = spend_args(&env, 10 * USD);
    a.fill_account = Some(foreign);
    expect_err(spend(&mut env, a), "BadFillAccount");
    let mut a = spend_args(&env, 10 * USD);
    a.fill_account = Some(env.vault_usdc);
    expect_err(spend(&mut env, a), "BadFillAccount");
}

#[test]
fn owner_kill_switch_and_withdraw() {
    let mut env = setup();
    expect_err(owner_ix(&mut env, false, purser::instruction::Pause {}), "NotOwner");
    owner_ix(&mut env, true, purser::instruction::Pause {}).unwrap();
    let v: Vault = read(&env.svm, &env.vault);
    assert!(v.paused);
    assert_eq!(v.pause_reason, PauseReason::Owner);
    let r = { let a = spend_args(&env, USD); spend(&mut env, a) }.unwrap();
    assert_eq!(decision_of(&env, &r), Decision::DeniedPaused);

    let owner_usdc = CreateAssociatedTokenAccount::new(&mut env.svm, &env.owner, &env.usdc)
        .owner(&env.owner.pubkey())
        .send()
        .unwrap();
    let withdraw = |signer: &Keypair, env: &Env| {
        ix(
            purser::accounts::Withdraw {
                owner: signer.pubkey(),
                vault: env.vault,
                mint: env.usdc,
                vault_token: env.vault_usdc,
                destination: owner_usdc,
                token_program: token_program(),
            },
            purser::instruction::Withdraw { amount: 200 * USD },
        )
    };
    let agent = env.agent.insecure_clone();
    let i = withdraw(&agent, &env);
    expect_err(send(&mut env.svm, i, &agent, &[]), "NotOwner");
    let owner = env.owner.insecure_clone();
    let i = withdraw(&owner, &env);
    send(&mut env.svm, i, &owner, &[]).unwrap();
    assert_eq!(balance(&env.svm, &owner_usdc), 200 * USD);
    assert_eq!(balance(&env.svm, &env.vault_usdc), 300 * USD);
}

#[test]
fn vault_token_account_must_be_owned_by_vault() {
    let mut env = setup();
    let agent_usdc = CreateAssociatedTokenAccount::new(&mut env.svm, &env.owner, &env.usdc)
        .owner(&env.agent.pubkey())
        .send()
        .unwrap();
    let mut a = spend_args(&env, USD);
    a.vault_token = agent_usdc;
    expect_err(spend(&mut env, a), "WrongVaultTokenAccount");
}

#[test]
fn swap_into_a_mint_outside_the_policy_is_denied() {
    let mut env = setup();
    let other = env.other;
    let vault_other = open_token_account(&mut env, other);
    let mut a = spend_args(&env, 10 * USD);
    a.fill_account = Some(vault_other);
    let r = spend(&mut env, a).unwrap();
    let rc: Receipt = read(&env.svm, &r);
    assert_eq!(rc.decision, Decision::DeniedMintNotAllowed);
    assert_eq!(rc.fill_status, FillStatus::NotTracked);
    assert!(!read::<Vault>(&env.svm, &env.vault).fill_pending);
    assert_eq!(balance(&env.svm, &env.payee), 0);
}
