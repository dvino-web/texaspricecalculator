// Current state
let currentWineType = 'still'; // still | still_hi | sparkling
let currentAbv = 13.5;

// Tax constants (real 2025 values)
const GAL_TO_750ML = 0.1981; // 750ml in gallons

const FET_RATES = {
  still:     1.07,  // $/gal, ≤14% ABV (now ≤16% per CBMA update)
  still_hi:  1.57,  // $/gal, >14% (up to 21%)
  sparkling: 3.40   // $/gal
};

const TX_RATES = {
  still:     0.204,  // $/gal standard wine in TX
  still_hi:  0.408,  // $/gal >14%
  sparkling: 0.516
};

// Base US tariff on EU wine: 15% (EU-US Trade Deal July 2025)
const US_TARIFF = 0.15;

const TX_SALES_TAX = 0.0825;
const FREIGHT_INS = 0.015;
const CUSTOMS_PER_BOTTLE_USD = 0.65; // ~$400/600 bottles

function selectProduct(el, name, abv, type, exwEur) {
  document.querySelectorAll('.product-item').forEach(x => x.classList.remove('active'));
  el.classList.add('active');
  currentAbv = abv;
  currentWineType = type;
  document.getElementById('exw').value = exwEur.toFixed(2);
  document.getElementById('yc-name').textContent = name;
  calculate();
}

function usd(n) { return '$' + n.toFixed(2); }
function eur(n) { return '€' + n.toFixed(2); }
function pct(n) { return (n >= 0 ? '+' : '') + n.toFixed(1) + '%'; }

function calculate() {
  const exwEur    = parseFloat(document.getElementById('exw').value)    || 0;
  const fx        = parseFloat(document.getElementById('fx').value)     || 1.085;
  const fletePct  = parseFloat(document.getElementById('flete').value)  / 100;
  const mImp      = parseFloat(document.getElementById('mImp').value)   / 100;
  const mDist     = parseFloat(document.getElementById('mDist').value)  / 100;
  const mRetail   = parseFloat(document.getElementById('mRetail').value)/ 100;
  const mOn       = parseFloat(document.getElementById('mOn').value)    || 1;

  // Convert EXW to USD
  const exwUsd = exwEur * fx;

  // FOB
  const fob = exwUsd;

  // Freight
  const flete = fob * fletePct;

  // Insurance on CIF
  const insurance = (fob + flete) * FREIGHT_INS;

  // CIF
  const cif = fob + flete + insurance;

  // US Tariff (10% on CIF)
  const tariff = cif * US_TARIFF;

  // Dutiable value = CIF + tariff
  const dutiable = cif + tariff;

  // Federal Excise Tax (per bottle)
  const fetRate = FET_RATES[currentWineType] || FET_RATES.still;
  const fetPerBottle = fetRate * GAL_TO_750ML;

  // Texas Excise Tax (per bottle)
  const txRate = TX_RATES[currentWineType] || TX_RATES.still;
  const txExcise = txRate * GAL_TO_750ML;

  // Customs clearance (prorated)
  const customs = CUSTOMS_PER_BOTTLE_USD;

  // LANDED COST
  const landed = dutiable + fetPerBottle + txExcise + customs;

  // Distribution chain
  const pImp   = landed  * (1 + mImp);
  const pDist  = pImp    * (1 + mDist);
  const pRetailPre = pDist * (1 + mRetail);
  const salesTax = pRetailPre * TX_SALES_TAX;
  const pRetail = pRetailPre + salesTax;

  const pOnTrade = pDist * mOn;

  // EUR equivalents
  const toE = v => v / fx;

  // ── Update UI ──
  set('c-exw',      usd(exwUsd));
  set('c-exw-e',    eur(exwEur));
  set('c-landed',   usd(landed));
  set('c-landed-e', eur(toE(landed)));
  set('m-landed',   (landed/exwUsd).toFixed(2)+'×');
  set('c-imp',      usd(pImp));
  set('c-imp-e',    eur(toE(pImp)));
  set('m-imp',      (pImp/exwUsd).toFixed(2)+'×');
  set('c-dist',     usd(pDist));
  set('c-dist-e',   eur(toE(pDist)));
  set('m-dist',     (pDist/exwUsd).toFixed(2)+'×');
  set('c-retail',   usd(pRetail));
  set('c-retail-e', eur(toE(pRetail)));
  set('m-retail',   (pRetail/exwUsd).toFixed(2)+'×');
  set('c-ontrade',  usd(pOnTrade));
  set('c-ontrade-e',eur(toE(pOnTrade)));

  // Breakdown
  set('b-fob',     usd(fob));
  set('b-flete',   '+' + usd(flete));
  set('b-seg',     '+' + usd(insurance));
  set('b-cif',     usd(cif));
  set('b-tariff',  '+' + usd(tariff));
  set('b-fet',     '+' + usd(fetPerBottle) + ' (¢' + (fetPerBottle*100).toFixed(0) + ')');
  set('b-tex',     '+' + usd(txExcise) + ' (¢' + (txExcise*100).toFixed(0) + ')');
  set('b-customs', '+' + usd(customs));
  set('b-landed',  usd(landed));

  set('s-landed',   usd(landed));
  set('s-imp-add',  '+' + usd(pImp - landed));
  set('s-imp',      usd(pImp));
  set('s-dist-add', '+' + usd(pDist - pImp));
  set('s-dist',     usd(pDist));
  set('s-ret-add',  '+' + usd(pRetailPre - pDist));
  set('s-sales',    '+' + usd(salesTax));
  set('s-retail',   usd(pRetail));

  set('tariff-label', '(15% EU Deal)');
  set('yc-price', usd(pRetail));

  // Position bar
  let pos = 0, segLabel = '', segClass = '';
  if (pRetail < 10) {
    pos = Math.min(pRetail / 10 * 20, 20);
    segLabel = 'Entry'; segClass = 'seg-entry';
  } else if (pRetail < 16) {
    pos = 20 + ((pRetail - 10) / 6) * 30;
    segLabel = 'Standard'; segClass = 'seg-standard';
  } else if (pRetail < 28) {
    pos = 50 + ((pRetail - 16) / 12) * 35;
    segLabel = 'Premium'; segClass = 'seg-premium';
  } else {
    pos = Math.min(85 + ((pRetail - 28) / 20) * 15, 98);
    segLabel = 'Super-Premium'; segClass = 'seg-premium';
  }

  document.getElementById('pos-fill').style.width = pos + '%';
  document.getElementById('pos-marker').style.left = pos + '%';
  document.getElementById('pos-label').textContent = segLabel;
  document.getElementById('pos-label').style.color =
    segLabel === 'Entry' ? '#6DB86D' :
    segLabel === 'Standard' ? '#D4A843' : '#BF1E2E';

  document.getElementById('yc-seg').textContent = segLabel;
  document.getElementById('yc-seg').className = 'seg-tag ' + segClass + ' seg-yours';
}

function set(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

calculate();