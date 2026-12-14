// OrbitCheck core logic — pure functions, no network, no keys.
// Works in browser (window.OrbitCore) and Node (module.exports) for tests.
(function (global) {
  'use strict';

  var BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  function base32Decode(str) {
    var bits = 0, value = 0, out = [];
    for (var i = 0; i < str.length; i++) {
      var idx = BASE32_ALPHABET.indexOf(str[i]);
      if (idx === -1) return null;
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return out;
  }

  // CRC16-XModem, as used by Stellar StrKey encoding.
  function crc16(bytes) {
    var crc = 0x0000;
    for (var i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (var j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
        crc &= 0xffff;
      }
    }
    return crc;
  }

  // A Stellar public account address ("G...") is a StrKey: version byte 0x30,
  // 32-byte ed25519 public key, 2-byte CRC16 checksum, base32, 56 chars.
  function isValidStellarAddress(addr) {
    if (typeof addr !== 'string') return false;
    addr = addr.trim();
    if (addr.length !== 56 || addr[0] !== 'G') return false;
    if (!/^[A-Z2-7]{56}$/.test(addr)) return false;
    var decoded = base32Decode(addr);
    if (!decoded || decoded.length !== 35) return false;
    if (decoded[0] !== 0x30) return false;
    var payload = decoded.slice(0, 33);
    var expected = crc16(payload);
    var actual = decoded[33] | (decoded[34] << 8); // little-endian
    return expected === actual;
  }

  // Minimum XLM balance: (2 + subentries) * base reserve, minus sponsorships.
  // Base reserve is read live from Horizon /ledgers; 0.5 XLM at time of writing.
  function minimumBalance(subentryCount, numSponsoring, numSponsored, baseReserveXlm) {
    var reserve = (typeof baseReserveXlm === 'number' && baseReserveXlm > 0) ? baseReserveXlm : 0.5;
    var entries = 2 + (subentryCount || 0) + (numSponsoring || 0) - (numSponsored || 0);
    if (entries < 2) entries = 2;
    return entries * reserve;
  }

  function nativeBalance(account) {
    if (!account || !Array.isArray(account.balances)) return null;
    for (var i = 0; i < account.balances.length; i++) {
      if (account.balances[i].asset_type === 'native') {
        return parseFloat(account.balances[i].balance);
      }
    }
    return null;
  }

  // Transparent account health/risk score 0 (healthy) – 100 (risky).
  // Every point is explained in `reasons`. Unknown data adds uncertainty
  // points instead of being invented.
  function scoreAccount(account, opts) {
    opts = opts || {};
    var score = 0, reasons = [];
    function add(points, text) { score += points; reasons.push({ points: points, text: text }); }

    if (!account) {
      add(60, 'Account not found on testnet — it has never been funded, so payments to it would need a create-account operation first.');
      return { score: Math.min(100, score), reasons: reasons };
    }

    var xlm = nativeBalance(account);
    var minBal = minimumBalance(account.subentry_count, account.num_sponsoring, account.num_sponsored, opts.baseReserveXlm);
    if (xlm === null) {
      add(25, 'Native XLM balance could not be read (unknown).');
    } else if (xlm <= minBal) {
      add(35, 'XLM balance (' + xlm.toFixed(2) + ') is at or below the minimum reserve (' + minBal.toFixed(2) + ' XLM) — the account cannot send payments or add trustlines.');
    } else if (xlm < minBal + 1) {
      add(15, 'Only ' + (xlm - minBal).toFixed(2) + ' XLM is spendable above the minimum reserve (' + minBal.toFixed(2) + ' XLM).');
    } else {
      reasons.push({ points: 0, text: (xlm - minBal).toFixed(2) + ' XLM spendable above the ' + minBal.toFixed(2) + ' XLM minimum reserve.' });
    }

    var trustlines = (account.balances || []).filter(function (b) { return b.asset_type !== 'native'; });
    var unauthorized = trustlines.filter(function (b) { return b.is_authorized === false; });
    if (unauthorized.length > 0) {
      add(15, unauthorized.length + ' trustline(s) are not authorized by their issuer — those assets cannot be received or traded.');
    }
    var clawback = trustlines.filter(function (b) { return b.is_clawback_enabled === true; });
    if (clawback.length > 0) {
      add(10, clawback.length + ' held asset(s) have clawback enabled — the issuer can take them back.');
    }

    var signers = account.signers || [];
    var extraSigners = signers.filter(function (s) { return s.key !== account.account_id && s.weight > 0; });
    if (extraSigners.length > 0) {
      add(10, extraSigners.length + ' additional signer(s) can co-sign transactions on this account — verify you recognize them.');
    }
    var t = account.thresholds || {};
    if ((t.med_threshold || 0) === 0 && (t.high_threshold || 0) === 0 && extraSigners.length > 0) {
      add(10, 'Signing thresholds are 0 while extra signers exist — any single signer may be able to move funds.');
    }

    if (account.data && account.data['config.memo_required']) {
      add(5, 'This account requires a memo (config.memo_required) — payments without one may be lost at an exchange/custodian.');
    }

    if (typeof opts.recentPaymentCount === 'number') {
      if (opts.recentPaymentCount === 0) {
        add(10, 'No payment activity found in recent history — a brand-new or dormant account.');
      } else {
        reasons.push({ points: 0, text: opts.recentPaymentCount + ' recent payment operation(s) found — the account is active.' });
      }
    } else {
      add(5, 'Recent payment activity unknown (history not loaded).');
    }

    if (score === 0) reasons.push({ points: 0, text: 'No risk signals found in the checks above.' });
    return { score: Math.min(100, score), reasons: reasons, minBalance: minBal, spendable: xlm === null ? null : Math.max(0, xlm - minBal) };
  }

  // Asset (token) risk score from a Horizon /assets record.
  function scoreAsset(asset) {
    var score = 0, reasons = [];
    function add(points, text) { score += points; reasons.push({ points: points, text: text }); }
    if (!asset) {
      add(70, 'Asset not found on testnet — no issuer record exists for this code/issuer pair.');
      return { score: Math.min(100, score), reasons: reasons };
    }
    var holders = asset.accounts ? (asset.accounts.authorized || 0) : 0;
    if (holders === 0) add(30, 'No authorized holders — nobody holds this asset.');
    else if (holders < 10) add(20, 'Only ' + holders + ' authorized holder(s) — very thin adoption, easy to fake.');
    else if (holders < 100) add(10, holders + ' authorized holders — still small.');
    else reasons.push({ points: 0, text: holders + ' authorized holders.' });

    var flags = asset.flags || {};
    if (flags.auth_clawback_enabled) add(15, 'Issuer has clawback enabled — balances can be seized by the issuer.');
    if (flags.auth_revocable) add(10, 'Issuer can revoke trustline authorization (auth_revocable) — your balance can be frozen.');
    if (flags.auth_required) add(5, 'Issuer must approve every trustline (auth_required).');
    if (!flags.auth_immutable) add(5, 'Issuer flags are not locked (not auth_immutable) — the issuer can change the rules later.');
    else reasons.push({ points: 0, text: 'Issuer flags are immutable — the rules cannot be changed later.' });

    var supply = asset.balances ? parseFloat(asset.balances.authorized || '0') : 0;
    if (!(supply > 0)) add(15, 'Authorized supply is zero — the asset exists but nothing is in circulation.');

    return { score: Math.min(100, score), reasons: reasons };
  }

  function isValidAssetCode(code) {
    return typeof code === 'string' && /^[A-Za-z0-9]{1,12}$/.test(code.trim());
  }

  function isValidAmount(amount) {
    if (typeof amount !== 'string' && typeof amount !== 'number') return false;
    var s = String(amount).trim();
    if (!/^\d+(\.\d{1,7})?$/.test(s)) return false;
    var n = parseFloat(s);
    return n > 0 && n <= 922337203685.4775807;
  }

  // SEP-0007 payment URI: web+stellar:pay?destination=...&amount=...
  function buildPaymentUri(params) {
    params = params || {};
    if (!isValidStellarAddress(params.destination || '')) {
      throw new Error('Invalid Stellar destination address (must be a valid G... address).');
    }
    var q = ['destination=' + encodeURIComponent(params.destination.trim())];
    if (params.amount !== undefined && params.amount !== null && String(params.amount).trim() !== '') {
      if (!isValidAmount(params.amount)) throw new Error('Invalid amount (positive number, up to 7 decimals).');
      q.push('amount=' + encodeURIComponent(String(params.amount).trim()));
    }
    if (params.assetCode && String(params.assetCode).trim().toUpperCase() !== 'XLM') {
      var code = String(params.assetCode).trim();
      if (!isValidAssetCode(code)) throw new Error('Invalid asset code (1–12 alphanumeric characters).');
      if (!isValidStellarAddress(params.assetIssuer || '')) {
        throw new Error('A non-XLM asset needs a valid issuer G... address.');
      }
      q.push('asset_code=' + encodeURIComponent(code));
      q.push('asset_issuer=' + encodeURIComponent(params.assetIssuer.trim()));
    }
    if (params.memo) {
      var memo = String(params.memo);
      if (new TextEncoder().encode(memo).length > 28) throw new Error('Memo text must be at most 28 bytes.');
      q.push('memo=' + encodeURIComponent(memo));
      q.push('memo_type=MEMO_TEXT');
    }
    if (params.msg) q.push('msg=' + encodeURIComponent(String(params.msg).slice(0, 300)));
    return 'web+stellar:pay?' + q.join('&');
  }

  var api = {
    isValidStellarAddress: isValidStellarAddress,
    minimumBalance: minimumBalance,
    nativeBalance: nativeBalance,
    scoreAccount: scoreAccount,
    scoreAsset: scoreAsset,
    isValidAssetCode: isValidAssetCode,
    isValidAmount: isValidAmount,
    buildPaymentUri: buildPaymentUri,
    _crc16: crc16,
    _base32Decode: base32Decode
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.OrbitCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
