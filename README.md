# Purser

**An owner signed spending vault for autonomous agents on Solana, where every decision is grounded in CoinGecko data and written onchain as a receipt.**

I built Purser for the Long Tail hackathon by CoinGecko API and Superteam, AI Agents track. All code in this repository was written from 1 December 2026 onward.

**Live dashboard: [purser.kutluhaneth.com](https://purser.kutluhaneth.com)**

> Status: complete for the hackathon. The onchain program is live on devnet, the agent runs end to end against it, the dashboard reads every receipt straight from chain and the demo video walks through all of it.

## Demo video

**Watch the demo (2:26):** [Purser: A Spending Vault for AI Agents on Solana, Powered by CoinGecko Data](https://youtu.be/mAsOrua3dY0)

[![Watch the Purser demo](https://img.youtube.com/vi/mAsOrua3dY0/hqdefault.jpg)](https://youtu.be/mAsOrua3dY0)

In under three minutes I show the problem, the owner signed policy, how CoinGecko data drives each allow or deny, the receipts log with its evidence check, a price gap deny, a cap deny, the automatic pause after a short fill, the same receipts on Solana Explorer, and a real pause and resume signed on devnet from the owner console. The swap venue in the video is the simulated devnet venue described below, and I say so in the narration.

The narration and the English subtitles are mine. The quiet background music is an original ambient pad I generated for this video, so it carries no third party license.

## The problem

Giving an agent a wallet today means giving it a private key and hoping for the best. Most "price check" tools for agents only read a quote and print ALLOW or BLOCK. Nothing stops the agent from ignoring the warning, and nothing is left behind to prove why a trade happened.

## What Purser does

1. **The owner signs the rules.** A policy holds a daily USD cap, a per transaction USD cap, allowed mints, a maximum gap between the execution quote and the CoinGecko price, a minimum pool liquidity, a minimum pool age, a maximum snapshot age and two drift limits. Only the owner key can change it, and every version gets a SHA256 hash.
2. **The agent can only spend through the vault.** Tokens sit in accounts owned by the vault PDA. The agent key can ask to spend but can never move funds directly.
3. **Every request leaves a receipt.** Allowed or denied, the program writes a Receipt account with the amount, the USD value, the CoinGecko price, the quote price, the gap in basis points, the pool liquidity, the pool age, the time the data was read, the policy version and hash, and a SHA256 hash of the raw CoinGecko responses. Anyone holding the saved responses can prove what the decision was based on.
4. **Fills are checked after the fact.** For a swap, the vault records the balance of the account where the output must land. When the fill is recorded, the program reads that balance onchain, values what actually came back at the CoinGecko price and computes the loss against the reference. One bad fill or losses that add up past the limit pause the agent automatically.
5. **The owner keeps the kill switch.** The owner can pause, resume, rotate or revoke the agent and withdraw funds at any time, even while paused.

## Onchain program

Program ID: [`6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP`](https://explorer.solana.com/address/6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP?cluster=devnet), deployed on devnet.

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

A denied request does not revert. It writes a receipt with the reason, so the audit trail also shows what the agent was stopped from doing. The reasons are paused, mint not allowed, stale snapshot, bad price, price deviation, thin liquidity, young pool, per transaction cap, daily cap, insufficient balance and fill pending. A swap whose output mint is not on the allowed list is denied as well. While a swap fill is pending the vault refuses new spends, so the agent cannot skip the check.

## The agent

The agent in [`agent/`](agent) is written in TypeScript. It has two actions:

* **pay**: send a stablecoin from the vault to a merchant.
* **swap**: trade one vault token for another through a venue, then prove onchain what actually came back.

For every action it reads CoinGecko, refuses obviously bad tokens before asking the vault, builds the market snapshot, saves the raw responses as an evidence file, puts the hash of that file in the request and lets the program decide. After a swap it reads the price again and calls `record_fill`.

```bash
cd agent
npm install
cp ../.env.example .env        # then put your own CoinGecko key in .env
npm run purser -- setup        # keys, test mints, vault, signed policy, 500 test USDC
npm run purser -- demo         # the full story below
npm run purser -- receipts     # every receipt read back from chain
npm run purser -- verify 2     # recompute the hash and price of receipt 2 from the saved evidence
npm run purser -- status
npm run purser -- pay USDC 12
npm run purser -- swap USDC JUP 10 fair
npm run purser -- pause        # owner kill switch, then unpause
```

`CLUSTER=localnet` runs against `solana-test-validator` with the program loaded, `CLUSTER=devnet` runs against the live deployment. On devnet the setup is paid by the `FUNDER` keypair from the secrets folder.

### Demo run on devnet

This is a real run on devnet against vault [`HTuT6eycgcuJDf82EZC9LNmYtZnLcvAgnGJBKELXNhsA`](https://explorer.solana.com/address/HTuT6eycgcuJDf82EZC9LNmYtZnLcvAgnGJBKELXNhsA?cluster=devnet), with live CoinGecko prices:

| # | Request | Decision | Why |
| --- | --- | --- | --- |
| 0 | pay 12 USDC | allowed | price gap 11 bps, reference pool liquidity about $14.9M |
| 1 | pay 80 USDC | denied per tx cap | policy allows $50 per transaction |
| 2 | swap 10 USDC to JUP, fair venue | allowed | fill measured onchain, drift 30 bps |
| 3 | swap 10 USDC to JUP, quote 4 percent off | denied price deviation | gap 400 bps, policy allows 150 |
| 4 | swap 20 USDC to JUP, venue delivers short | allowed | fill came back $18.31 for $19.96, drift 827 bps, agent paused automatically |
| 5 | pay 5 USDC | denied paused | the agent is locked out until the owner acts |
| 6 | pay 5 USDC after the owner resumed | allowed | |

`verify 2` recomputed the evidence hash and the JUP price from the saved responses and both matched the receipt on chain. On localnet the same demo also shows a swap into a freshly launched token being denied for thin liquidity. That step only runs when CoinGecko's newest pools include a clean token priced above a tenth of a cent, so it is skipped when none is found.

### About the swap venue

Jupiter and real liquidity do not exist on localnet or devnet, so swaps go through a **simulated venue** in [`agent/src/venue.ts`](agent/src/venue.ts). It is a stand in, not a market. It prices its quotes from live CoinGecko data and delivers the output token by minting it into the vault, because it holds the mint authority of the test mints. The amounts are real token transfers on the test cluster and the vault measures them like any other fill, but no real market is touched. It has three modes so the demo can show an honest venue (`fair`, 0.3 percent under market), a venue that quotes badly (`wide`, 4 percent under) and a venue that quotes fairly and then delivers 8 percent short (`short`). On mainnet the venue would be a real aggregator and nothing in the program changes.

The test mints mirror real tokens. Test USDC is priced by CoinGecko data for mainnet USDC, test JUP by mainnet JUP, and the fresh token by a pool picked live from CoinGecko's newest Solana pools.

## The dashboard

The dashboard in [`web/`](web) is a Next.js app deployed at [purser.kutluhaneth.com](https://purser.kutluhaneth.com). It reads the vault and its receipts live from Solana devnet and is available in English, Turkish, Russian, Chinese, Arabic, French, Spanish and Azerbaijani.

| Page | What it shows |
| --- | --- |
| [`/`](https://purser.kutluhaneth.com) | What Purser is, live numbers from the demo vault and answers to where the money waits, who controls it, what the agent may do and what happens on a deny or an auto pause |
| [`/receipts`](https://purser.kutluhaneth.com/receipts) | Every receipt of a vault as a ticket with its decision, reason, prices, gap, liquidity and fill result. **Check the evidence** downloads the saved CoinGecko responses, hashes them in the browser and compares the result with the hash stored on chain |
| [`/vault`](https://purser.kutluhaneth.com/vault) | The owner console. Connect Phantom, Solflare or Backpack to create a vault, sign a new policy, register, rotate or revoke the agent, pause and resume, open token accounts and withdraw. Without a wallet the demo vault opens in read only mode |
| [`/how`](https://purser.kutluhaneth.com/how) | How a request moves from the agent through CoinGecko data to the program, and which endpoints feed which check |

The design follows the idea behind the name. A purser keeps a ship's accounts, so the dashboard reads like a ship's book: receipts are log entries, each one flying a real flag from the International Code of Signals (Charlie for yes, November for no, Lima for an automatic stop), and the word PURSER hangs on the front page in signal flags. The layout is adapted from Editorial by HTML5 UP under CC BY 3.0, see [`web/CREDITS.md`](web/CREDITS.md).

The server only builds unsigned transactions from the program IDL. Your wallet signs them in the browser, so the site never holds a key. The dashboard needs no CoinGecko key either, because it shows the prices that were already written into each receipt.

```bash
cd web
npm install
npm run dev
```

## How CoinGecko API is used

The agent calls the CoinGecko Pro API with the key in the `x-cg-pro-api-key` header. The key is read from `.env` and never logged or stored. Every call below is real and is used in each decision:

| Endpoint | What it feeds |
| --- | --- |
| `/onchain/simple/networks/solana/token_price/{addresses}?include_total_reserve_in_usd=true` | The onchain DEX price of the token being spent, and the price used to value a swap fill |
| `/simple/price?ids=...&vs_currencies=usd&include_last_updated_at=true&precision=full` | The aggregated market price. For a payment the vault compares the DEX price against it, so a depegged or manipulated pool is caught |
| `/onchain/networks/solana/tokens/{address}/pools?sort=h24_volume_usd_liquidity_desc` | The reference pool, its liquidity and its creation time, for the liquidity and pool age checks |
| `/onchain/networks/solana/tokens/{address}/info` | Mint and freeze authority, honeypot flag and top 10 holder share, so the agent refuses risky tokens before it asks |
| `/onchain/networks/solana/new_pools` | Picks a freshly launched token during setup, to show the young pool and thin liquidity checks on real data |

The reference pool is the one with the most trading in the last 24 hours, not the one with the largest reserve. While building this I found pools pairing USDC with worthless tokens that report billions of dollars in reserve and are only days old. Choosing by reserve made a plain USDC payment look like a young pool. Choosing by real volume fixed it.

Each set of raw responses is saved as an evidence file with the endpoint (without the key), the HTTP status, the `x-request-id` header, the `data.id` of the body, the time it arrived and the body exactly as received. The SHA256 of that file is written into the receipt as `source_hash`, so a receipt can be tied back to the exact responses it was decided on.

### Attribution

<a href="https://www.coingecko.com/en/api?utm_source=purser&utm_medium=referral"><img src="web/public/coingecko.svg" width="20" height="20" alt="CoinGecko logo"></a> Data powered by [CoinGecko API](https://www.coingecko.com/en/api?utm_source=purser&utm_medium=referral). Onchain pool and token data provided by [GeckoTerminal](https://www.geckoterminal.com/?utm_source=purser&utm_medium=referral).

The dashboard shows the same attribution with the CoinGecko logo next to the data, in the sidebar, on the receipts log and on the how it works page. Purser is my own independent project and is not affiliated with or endorsed by CoinGecko.

## How Solana is used

* An Anchor program on devnet, [`6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP`](https://explorer.solana.com/address/6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP?cluster=devnet), enforces the policy. Funds can only leave the vault through it.
* Tokens sit in SPL token accounts owned by the vault PDA. The agent key can ask to spend but can never move them directly.
* Every request, allowed or denied, becomes a Receipt PDA with the CoinGecko figures, the policy hash and the evidence hash, so the full decision history is public and verifiable on Solana Explorer. The demo vault is [`HTuT6eycgcuJDf82EZC9LNmYtZnLcvAgnGJBKELXNhsA`](https://explorer.solana.com/address/HTuT6eycgcuJDf82EZC9LNmYtZnLcvAgnGJBKELXNhsA?cluster=devnet).
* Swap output is measured from SPL token balances onchain, not reported by the agent, and the program pauses the agent by itself when the loss passes the signed limit.
* The owner signs every policy change, pause, resume and withdrawal in a Solana wallet such as Phantom, Solflare or Backpack. The dashboard server only builds the unsigned transaction from the program IDL.

## Run it yourself

Requirements: Rust, Agave (Solana CLI) 4.3, Anchor 1.2.2 and Node 22.

```bash
anchor build
cargo test
cd agent && npm install && npm test
```

The Rust tests run the compiled program inside LiteSVM. They cover policy signing and validation, agent registration and revocation, every deny reason including a swap into a mint outside the policy, the daily cap reset, fill measurement, single and cumulative drift pauses, the owner kill switch and withdrawals. There are 16 of them. The agent tests cover the fixed point math, parsing of real CoinGecko responses, the reference pool choice, the risk flags, the evidence hash and the venue quotes.

To try the agent locally:

```bash
solana-test-validator --reset --bpf-program 6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP target/deploy/purser.so
cd agent && CLUSTER=localnet npm run purser -- setup && CLUSTER=localnet npm run purser -- demo
```

To deploy your own copy to devnet:

```bash
PAYER=path/to/payer.json PROGRAM_KEYPAIR=path/to/program-keypair.json scripts/deploy-devnet.sh
```

### A note on the devnet build

Devnet now only accepts programs compiled to SBPF v3. Builds from Solana CLI 3.x produce older versions and the deploy fails with an sbpf_version error. I build with Agave 4.3 and Anchor 1.2.2, which emit v3, and the deploy script checks the ELF flags before it spends anything.

## Screenshots

The home page with live numbers from the demo vault:

![Purser home page](docs/screenshots/home.png)

Log entries read from devnet, with the CoinGecko evidence of one entry checked in the browser:

![Purser receipts](docs/screenshots/receipts.png)

The strongroom, the owner console with a connected wallet, the vault state and the signed policy:

![Purser owner console](docs/screenshots/vault.png)

How it works:

![How Purser works](docs/screenshots/how.png)

## Roadmap

1. Onchain vault program and tests. Done, live on devnet.
2. TypeScript agent that reads CoinGecko data, builds snapshots and calls the vault. Done.
3. Next.js dashboard for the owner to sign policies and browse receipts. Done, live at [purser.kutluhaneth.com](https://purser.kutluhaneth.com).
4. A demo video under three minutes. Done, see [Demo video](#demo-video).

## License

MIT for my code. The dashboard layout is adapted from Editorial by HTML5 UP and stays under CC BY 3.0.
