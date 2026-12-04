# Purser

**An owner signed spending vault for autonomous agents on Solana, where every decision is grounded in CoinGecko data and written onchain as a receipt.**

I built Purser for the Long Tail hackathon by CoinGecko API and Superteam, AI Agents track. All code in this repository was written from 1 December 2026 onward.

> Status: step 1 of 4. The onchain program and its tests are done and the devnet deployment is next. The agent, the dashboard, screenshots and the demo video follow.

## The problem

Giving an agent a wallet today means giving it a private key and hoping for the best. Most "price check" tools for agents only read a quote and print ALLOW or BLOCK. Nothing stops the agent from ignoring the warning, and nothing is left behind to prove why a trade happened.

## What Purser does

1. **The owner signs the rules.** A policy holds a daily USD cap, a per transaction USD cap, allowed mints, a maximum gap between the execution quote and the CoinGecko price, a minimum pool liquidity, a minimum pool age, a maximum snapshot age and two drift limits. Only the owner key can change it, and every version gets a SHA256 hash.
2. **The agent can only spend through the vault.** Tokens sit in accounts owned by the vault PDA. The agent key can ask to spend but can never move funds directly.
3. **Every request leaves a receipt.** Allowed or denied, the program writes a Receipt account with the amount, the USD value, the CoinGecko price, the quote price, the gap in basis points, the pool liquidity, the pool age, the time the data was read, the policy version and hash, and a SHA256 hash of the raw CoinGecko responses. Anyone holding the saved responses can prove what the decision was based on.
4. **Fills are checked after the fact.** For a swap, the vault records the balance of the account where the output must land. When the fill is recorded, the program reads that balance onchain, values what actually came back at the CoinGecko price and computes the loss against the reference. One bad fill or losses that add up past the limit pause the agent automatically.
5. **The owner keeps the kill switch.** The owner can pause, resume, rotate or revoke the agent and withdraw funds at any time, even while paused.

## Onchain program

Program ID: `6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP`, devnet deployment in progress.

| Instruction | Signer | What it does |
| --- | --- | --- |
| `init_vault` | owner | Creates the vault PDA and signs policy version 1 |
| `set_policy` | owner | Signs a new policy, bumps the version and the hash |
| `set_agent` | owner | Registers, rotates or revokes the agent key |
| `pause` / `unpause` | owner | Kill switch. Resuming clears accumulated drift |
| `open_token_account` | anyone | Creates the vault token account for a mint |
| `withdraw` | owner | Moves funds out of the vault |
| `spend` | agent | Checks the policy against the market snapshot, writes a receipt, moves tokens only when allowed |
| `record_fill` | agent or owner | Measures the real swap output from onchain balances and pauses the agent on drift |

A denied request does not revert. It writes a receipt with the reason, so the audit trail also shows what the agent was stopped from doing. The reasons are paused, mint not allowed, stale snapshot, bad price, price deviation, thin liquidity, young pool, per transaction cap, daily cap, insufficient balance and fill pending. While a swap fill is pending the vault refuses new spends, so the agent cannot skip the check.

## How CoinGecko API is used

The agent in step 2 reads these endpoints before every request and passes the values into `spend` as a market snapshot:

* `/onchain/simple/networks/solana/token_price/{addresses}` and `/simple/price` for the reference USD price
* `/onchain/networks/solana/tokens/{address}/pools` for the deepest pool, its liquidity and its creation time
* `/onchain/networks/solana/tokens/{address}/info` for mint and freeze authority checks
* the onchain token price again after a swap, to value the fill in `record_fill`

The raw responses are hashed and the hash goes into the receipt. Data shown in the dashboard will carry CoinGecko attribution as the brand guide requires.

## How Solana is used

* An Anchor program enforces the policy onchain. Funds can only leave the vault through it.
* Vault and receipts are PDAs, so the full decision history is public and verifiable.
* Swap output is measured from SPL token balances onchain, not reported by the agent.

## Run it yourself

Requirements: Rust, Solana CLI 3.x and Anchor 1.1.

```bash
anchor build
cargo test
```

The tests run the compiled program inside LiteSVM. They cover policy signing and validation, agent registration and revocation, every deny reason, the daily cap reset, fill measurement, single and cumulative drift pauses, the owner kill switch and withdrawals.

To deploy your own copy to devnet:

```bash
PAYER=path/to/payer.json PROGRAM_KEYPAIR=path/to/program-keypair.json scripts/deploy-devnet.sh
```

Copy `.env.example` to `.env` for the agent. The API key stays on the server side and is never committed.

## Screenshots

Coming with the dashboard.

## Roadmap

1. Onchain vault program and tests. Done. Devnet deployment in progress.
2. TypeScript agent that reads CoinGecko data, builds snapshots and calls the vault.
3. Next.js dashboard for the owner to sign policies and browse receipts.
4. Screenshots and a three minute demo video.

## License

MIT
