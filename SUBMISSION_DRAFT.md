# Draft submit — Stellar Hacks: Full Orbit (DoraHacks)

Deadline tercatat: 29 Desember 2026 pukul 20:00 UTC. Pool $10k XLM, top 10.
Cek ulang syarat + field wajib di halaman DoraHacks sebelum submit.

## Project name

OrbitCheck — Stellar Account & Asset Checker + Payment Links

## One-liner

Check any Stellar account or asset before you pay, then share a SEP-7
payment link with QR — read-only, testnet by default, never asks for a
secret key.

## Description (copy-paste)

OrbitCheck is a consumer safety tool for Stellar payments. Paste a G…
address and it reads the account live from the Horizon testnet API:
balances and trustlines (including unauthorized and clawback-enabled ones),
minimum reserve vs. spendable XLM using the live base reserve, extra
signers and thresholds, memo-required warnings, and recent payment
activity — summarized as a transparent 0–100 risk score where every point
is explained. The asset checker tackles copycat tokens: enter a code like
USDC and see every issuer using it, scored by holders, supply, and issuer
flags (auth_required, auth_revocable, auth_immutable, clawback). Finally, a
payment-link generator builds SEP-7 web+stellar:pay URIs (destination,
amount, asset, memo) with a QR code rendered locally in the browser.
Address input is validated with the real StrKey checksum, so typos and
secret keys are rejected before any network call. Everything is read-only
on testnet; switching Horizon to mainnet is a one-line change.

## How Stellar is used (copy-paste)

Public Horizon testnet API (horizon-testnet.stellar.org), no API key:
GET / for network status, /ledgers for the live base reserve, /fee_stats,
/accounts/{id} for balances/trustlines/signers/flags, /accounts/{id}/payments
for activity, and /assets for token issuer data. Payment links follow
SEP-0007. Testnet accounts can be funded with Friendbot for trying the app.

## Links — isi setelah repo/demo jadi

- Live demo: _TODO GitHub Pages URL_
- Public GitHub repo: _TODO repo URL_
- Demo video: _TODO (script in DEMO_SCRIPT.md)_
- Testnet tx hash proof: _TODO (Friendbot funding / testnet payment hash + stellar.expert testnet link)_

## Yang masih dibutuhkan dari pemilik akun

1. Akun DoraHacks (daftar sendiri) untuk submit sebelum 29 Des 2026 20:00 UTC.
2. Wallet Stellar milik sendiri untuk menerima hadiah XLM bila menang
   (jangan kirim secret key/seed phrase ke chat, ke siapa pun).
3. Push folder ini ke repo GitHub publik + aktifkan GitHub Pages sebagai demo live,
   lalu isi URL-nya di README dan draft ini.
4. Tx hash proof testnet bila diminta formulir: buat akun testnet baru,
   fund via Friendbot, catat hash-nya. Tanpa dana mainnet.
