# OrbitCheck — 90-second demo script

Screen-record the live demo (or localhost) at 1080p, voiceover or captions.

1. **(0:00) Hook** — "On Stellar, anyone can issue a token called USDC.
   And anyone can send you a payment link. OrbitCheck helps you check
   before you pay."
2. **(0:10) Account checker** — Click *Try a sample testnet account*.
   Show the risk score, spendable XLM above the minimum reserve, balances,
   and recent payments loading live from Horizon testnet.
3. **(0:30) Typo protection** — Change one character of the address and
   check again: rejected instantly by the StrKey checksum, no network call.
   "Secret keys are rejected too — we never ask for them."
4. **(0:45) Asset checker** — Enter `USDC`, no issuer. Show multiple
   issuers with different holder counts and risk scores. "The code alone
   proves nothing — always verify the issuer."
5. **(1:05) Payment link + QR** — Paste the sample address as destination,
   amount `25.5`, memo `invoice-42`. Generate: SEP-7 `web+stellar:pay`
   link + QR appear, generated locally in the browser.
6. **(1:20) Close** — Scroll to live network status (latest ledger, base
   reserve, fee). "Read-only, testnet by default, mainnet is one line away.
   OrbitCheck — check before you pay."

## Proof-of-work notes for submission

- Public repo + this README.
- Live demo URL (GitHub Pages).
- Optional testnet transaction hash: fund a fresh account via Friendbot
  and/or send a testnet payment between two of your own testnet accounts,
  then paste the tx hash + stellar.expert testnet link in the submission.
  Never use mainnet funds for the demo.
