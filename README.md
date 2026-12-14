# OrbitCheck — Stellar Account & Asset Checker + Payment Links

Check a Stellar account or asset **before you pay**, then share a payment
link + QR code. Built for **Stellar Hacks: Full Orbit** (DoraHacks).

**Live demo:** _TODO — add GitHub Pages URL after publishing the repo_
(e.g. `https://<username>.github.io/orbitcheck/`)

> ⚠️ The demo runs on Stellar **testnet** — the XLM is fake and has no value.
> OrbitCheck is read-only: it never asks for a secret key / seed phrase,
> never signs, and never sends transactions.

## What it does

1. **Account checker** — paste a `G…` address and get, live from Horizon:
   - balances and trustlines (including unauthorized / clawback-enabled ones)
   - minimum reserve vs. spendable XLM (base reserve read live from the ledger)
   - extra signers and signing thresholds
   - `config.memo_required` warning (exchange/custodian accounts)
   - recent payment activity
   - a transparent **0–100 risk score** where every point is explained
2. **Asset / token checker** — same code, many issuers. Lists issuers for a
   code (e.g. `USDC`) and scores each by holders, supply, and issuer flags
   (`auth_required`, `auth_revocable`, `auth_immutable`, clawback), so users
   can spot copycat tokens before trusting them.
3. **Payment link + QR generator** — builds a **SEP-7** `web+stellar:pay`
   URI (destination, amount, asset code/issuer, memo) and renders the QR
   locally in the browser. Nothing is sent to any server.
4. **Live network status** — latest ledger, protocol version, base reserve,
   and base fee from Horizon.

Address validation implements the real Stellar **StrKey** checksum
(base32 + CRC16-XModem, version byte `0x30`), so typos and secret keys
(`S…`) are rejected before any network call.

## How Stellar is used

All data comes from the public **Horizon testnet API**
(`https://horizon-testnet.stellar.org`), no API key needed:

| Endpoint | Used for |
|---|---|
| `GET /` | network passphrase, latest ledger, protocol version |
| `GET /ledgers?order=desc&limit=1` | live base reserve for minimum-balance math |
| `GET /fee_stats` | base fee display |
| `GET /accounts/{id}` | balances, trustlines, signers, thresholds, flags, memo-required |
| `GET /accounts/{id}/payments?order=desc&limit=10` | recent payment activity |
| `GET /assets?asset_code=…&asset_issuer=…` | asset holders, supply, issuer flags |

Payment links follow **SEP-0007** (`web+stellar:pay?…`). To create a fresh
testnet account for trying the checker, fund any new `G…` address with
Friendbot (`https://friendbot.stellar.org/?addr=G…`) — testnet only.

Switching to mainnet is a one-line change (`HORIZON` in `app.js` →
`https://horizon.stellar.org`), deliberately not the default so nobody
mistakes demo balances for real money.

## Run locally

No build step, no dependencies to install:

```bash
git clone <repo-url>
cd orbitcheck
python3 -m http.server 8000
# open http://localhost:8000
```

Or just open `index.html` in a browser (Horizon allows CORS).

## Tests

```bash
node tests/core.test.js
```

Covers StrKey validation (valid sample, tampered checksum, secret-key
rejection), minimum-balance math, account/asset risk scoring, amount and
asset-code validation, and SEP-7 URI building (including error cases).

## Project structure

```
index.html          UI (account checker, asset checker, payment link + QR)
styles.css          styling
app.js              Horizon calls + rendering (read-only)
core.js             pure logic: StrKey validation, scoring, SEP-7 URIs
vendor/qrcode.js    QR encoder by Kazuhiko Arase (MIT, see file header)
vendor/qrcode_UTF8.js
assets/logo.png
tests/core.test.js  Node unit tests
DEMO_SCRIPT.md      90-second demo walkthrough
SUBMISSION_DRAFT.md DoraHacks submission text (copy-paste)
```

## Limitations / honest notes

- Risk scores are educational heuristics, not financial advice and not a
  guarantee an account/asset is safe.
- Testnet data resets periodically; sample accounts may disappear.
- Horizon public instances are rate-limited; the app surfaces HTTP 429
  honestly instead of inventing data. Unknown data adds uncertainty points
  to the score rather than being hidden.
- The payment link opens in a Stellar wallet; OrbitCheck itself never
  moves funds.

## License

MIT. QR code generation uses
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
by Kazuhiko Arase, MIT licensed (notice retained in `vendor/qrcode.js`).
