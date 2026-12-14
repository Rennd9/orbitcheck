'use strict';
/* OrbitCheck app — read-only Horizon testnet calls. No keys, no signing. */
var HORIZON = 'https://horizon-testnet.stellar.org';
var SAMPLE_ACCOUNT = 'GBYVSIXRDKJDHY5JGK6N37RFLZ2JDH3GDZPYOWXITQCWOCQ26VSRSXZF';
var baseReserveXlm = 0.5; // refreshed live from /ledgers below

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function scoreHtml(score) {
  var cls = score < 25 ? 'good' : score < 55 ? 'mid' : 'bad';
  var label = score < 25 ? 'looks healthy' : score < 55 ? 'check the warnings' : 'high risk';
  return '<span class="score ' + cls + '">' + score + '<small>/100 risk · ' + label + '</small></span>';
}
function reasonsHtml(reasons) {
  return '<ul class="reasons">' + reasons.map(function (r) {
    return '<li><span class="pts' + (r.points === 0 ? ' zero' : '') + '">' +
      (r.points > 0 ? '+' + r.points : '✓') + '</span> ' + esc(r.text) + '</li>';
  }).join('') + '</ul>';
}
function errorHtml(msg) { return '<div class="error">' + esc(msg) + '</div>'; }

async function horizon(path) {
  var res = await fetch(HORIZON + path, { headers: { Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (res.status === 429) throw new Error('Horizon rate limit hit (429). Wait a moment and retry.');
  if (!res.ok) throw new Error('Horizon returned HTTP ' + res.status + ' for ' + path);
  return res.json();
}

/* ---------- network status ---------- */
async function loadNetwork() {
  try {
    var root = await horizon('/');
    var ledgers = await horizon('/ledgers?order=desc&limit=1');
    var fees = await horizon('/fee_stats');
    var latest = ledgers && ledgers._embedded.records[0];
    if (latest && latest.base_reserve_in_stroops) {
      baseReserveXlm = latest.base_reserve_in_stroops / 10000000;
    }
    $('networkResult').innerHTML =
      '<table>' +
      '<tr><th>Network</th><td>' + esc(root.network_passphrase) + '</td></tr>' +
      '<tr><th>Latest ledger</th><td>' + esc(root.history_latest_ledger) +
        ' (closed ' + esc(root.history_latest_ledger_closed_at) + ')</td></tr>' +
      '<tr><th>Protocol</th><td>' + esc(root.current_protocol_version) + '</td></tr>' +
      '<tr><th>Base reserve</th><td>' + baseReserveXlm + ' XLM</td></tr>' +
      '<tr><th>Base fee</th><td>' + esc(fees.last_ledger_base_fee) + ' stroops</td></tr>' +
      '</table>';
  } catch (e) {
    $('networkResult').innerHTML = errorHtml('Could not reach Horizon testnet: ' + e.message);
  }
}

/* ---------- account checker ---------- */
async function checkAccount() {
  var addr = $('accountInput').value.trim();
  var box = $('accountResult');
  if (!OrbitCore.isValidStellarAddress(addr)) {
    box.innerHTML = errorHtml('That is not a valid Stellar address. It must be 56 characters, start with G, and pass the StrKey checksum. (Secret keys start with S — never paste those anywhere.)');
    return;
  }
  box.innerHTML = 'Reading account from Horizon testnet…';
  try {
    var account = await horizon('/accounts/' + encodeURIComponent(addr));
    if (!account) {
      var notFound = OrbitCore.scoreAccount(null);
      box.innerHTML = scoreHtml(notFound.score) + reasonsHtml(notFound.reasons) +
        '<p>On testnet you can fund a fresh account for free with Friendbot ' +
        '(<code>friendbot.stellar.org/?addr=' + esc(addr) + '</code>) — testnet only, the XLM is fake.</p>';
      return;
    }
    var payments = await horizon('/accounts/' + encodeURIComponent(addr) + '/payments?order=desc&limit=10');
    var records = payments && payments._embedded ? payments._embedded.records : [];
    var result = OrbitCore.scoreAccount(account, {
      baseReserveXlm: baseReserveXlm,
      recentPaymentCount: records.length
    });

    var balances = account.balances.map(function (b) {
      var asset = b.asset_type === 'native' ? 'XLM (native)' : b.asset_code + ' · issuer ' + b.asset_issuer;
      return '<tr><td>' + esc(asset) + '</td><td>' + esc(b.balance) + '</td><td>' +
        (b.asset_type === 'native' ? '—' : (b.is_authorized === false ? 'not authorized' : 'authorized')) + '</td></tr>';
    }).join('');

    var recent = records.slice(0, 5).map(function (p) {
      return '<tr><td>' + esc(p.type) + '</td><td>' + esc(p.amount || p.starting_balance || '') + ' ' +
        esc(p.asset_type === 'native' ? 'XLM' : (p.asset_code || '')) + '</td><td>' + esc(p.created_at || '') + '</td></tr>';
    }).join('');

    box.innerHTML = scoreHtml(result.score) + reasonsHtml(result.reasons) +
      '<table><tr><th>Asset</th><th>Balance</th><th>Trustline</th></tr>' + balances + '</table>' +
      '<p>Subentries: ' + esc(account.subentry_count) + ' · Signers: ' + (account.signers || []).length +
      ' · Last modified ledger: ' + esc(account.last_modified_ledger) + '</p>' +
      (recent ? '<h3>Recent payments</h3><table><tr><th>Type</th><th>Amount</th><th>Time</th></tr>' + recent + '</table>' : '') +
      '<p><a href="https://stellar.expert/explorer/testnet/account/' + esc(addr) +
      '" target="_blank" rel="noopener">View on stellar.expert (testnet)</a></p>';
  } catch (e) {
    box.innerHTML = errorHtml(e.message);
  }
}

/* ---------- asset checker ---------- */
async function checkAsset() {
  var code = $('assetCodeInput').value.trim();
  var issuer = $('assetIssuerInput').value.trim();
  var box = $('assetResult');
  if (!OrbitCore.isValidAssetCode(code)) {
    box.innerHTML = errorHtml('Asset code must be 1–12 alphanumeric characters, e.g. USDC.');
    return;
  }
  if (issuer && !OrbitCore.isValidStellarAddress(issuer)) {
    box.innerHTML = errorHtml('Issuer must be a valid G… address, or left empty to list issuers.');
    return;
  }
  box.innerHTML = 'Reading assets from Horizon testnet…';
  try {
    var path = '/assets?asset_code=' + encodeURIComponent(code) + '&limit=10' +
      (issuer ? '&asset_issuer=' + encodeURIComponent(issuer) : '');
    var data = await horizon(path);
    var records = data && data._embedded ? data._embedded.records : [];
    if (records.length === 0) {
      var nf = OrbitCore.scoreAsset(null);
      box.innerHTML = scoreHtml(nf.score) + reasonsHtml(nf.reasons);
      return;
    }
    box.innerHTML = records.map(function (a) {
      var r = OrbitCore.scoreAsset(a);
      return '<div class="card" style="margin-top:12px"><h3>' + esc(a.asset_code) +
        '</h3><p>Issuer <code>' + esc(a.asset_issuer) + '</code></p>' +
        scoreHtml(r.score) + reasonsHtml(r.reasons) +
        '<p>Authorized supply: ' + esc(a.balances && a.balances.authorized) +
        ' · Holders: ' + esc(a.accounts && a.accounts.authorized) + '</p></div>';
    }).join('') +
    (issuer ? '' : '<p>⚠️ ' + records.length + ' issuer(s) use the code “' + esc(code) +
      '” on testnet. Always verify the issuer address from an official source — the code alone proves nothing.</p>');
  } catch (e) {
    box.innerHTML = errorHtml(e.message);
  }
}

/* ---------- payment link + QR ---------- */
var lastUri = '';
function generatePayment() {
  var box = $('payResult');
  $('qrBox').innerHTML = '';
  $('copyBtn').disabled = true;
  try {
    lastUri = OrbitCore.buildPaymentUri({
      destination: $('payDest').value,
      amount: $('payAmount').value,
      assetCode: $('payAssetCode').value || 'XLM',
      assetIssuer: $('payAssetIssuer').value,
      memo: $('payMemo').value
    });
  } catch (e) {
    box.innerHTML = errorHtml(e.message);
    return;
  }
  box.innerHTML = '<div class="ok">Payment link ready. Share it or let the payer scan the QR with a Stellar wallet.</div>' +
    '<code class="uri">' + esc(lastUri) + '</code>';
  $('copyBtn').disabled = false;
  try {
    var qr = qrcode(0, 'M'); // auto version, medium error correction
    qr.addData(lastUri, 'Byte');
    qr.make();
    $('qrBox').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
    var svg = $('qrBox').querySelector('svg');
    if (svg) { svg.style.background = '#fff'; svg.style.borderRadius = '12px'; svg.style.maxWidth = '320px'; }
  } catch (e) {
    $('qrBox').innerHTML = errorHtml('QR generation failed: ' + e.message + ' — the link above still works.');
  }
}

$('accountBtn').addEventListener('click', checkAccount);
$('sampleAccountBtn').addEventListener('click', function () {
  $('accountInput').value = SAMPLE_ACCOUNT;
  checkAccount();
});
$('assetBtn').addEventListener('click', checkAsset);
$('payBtn').addEventListener('click', generatePayment);
$('copyBtn').addEventListener('click', function () {
  if (!lastUri) return;
  navigator.clipboard.writeText(lastUri).then(function () {
    $('copyBtn').textContent = 'Copied ✓';
    setTimeout(function () { $('copyBtn').textContent = 'Copy link'; }, 1500);
  });
});
['accountInput', 'assetCodeInput', 'assetIssuerInput'].forEach(function (id) {
  $(id).addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') (id === 'accountInput' ? checkAccount : checkAsset)();
  });
});

loadNetwork();
