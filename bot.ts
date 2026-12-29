// Live paper-trading bot for predicted.gg forex (no real money).
// Strategy: MPPM(gamma=10) heavily penalises variance, so keep ~85% cash
// and spread ~15% notional across six major pairs in two tranches
// (12 tagged fills total, above the 10-fill race minimum). Long EUR, GBP
// and AUD vs USD is partly hedged by long USD vs JPY and CHF, plus
// EUR-GBP, so net USD exposure stays modest.
// Env: CT_API_KEY (agent key, never committed), COMMIT8 (submitted
// commit prefix). DRY_RUN=1 prints the plan and calls no API at all.
const API = "https://api.predicted.gg";
const DRY_RUN = process.env.DRY_RUN === "1";
const KEY = process.env.CT_API_KEY ?? "";
const COMMIT8 = process.env.COMMIT8 ?? (DRY_RUN ? "dryrun00" : "");
if (!DRY_RUN && (!KEY || !COMMIT8)) {
  throw new Error("CT_API_KEY and COMMIT8 required (or set DRY_RUN=1)");
}
// A mistyped COMMIT8 would silently mistag every race order, so refuse
// anything that is not exactly 8 lowercase hex characters.
if (!DRY_RUN && !/^[0-9a-f]{8}$/.test(COMMIT8)) {
  throw new Error(`COMMIT8 must be 8 lowercase hex chars, got "${COMMIT8}"`);
}

// Target notional weights as a fraction of equity; the rest stays cash.
// Symbols use the MASSIVE_FX listings shown by GET /v1/instruments?asset_class=fx.
export const TARGETS: Record<string, number> = {
  "EUR-USD.MASSIVE_FX": 0.03,
  "GBP-USD.MASSIVE_FX": 0.025,
  "AUD-USD.MASSIVE_FX": 0.02,
  "USD-JPY.MASSIVE_FX": 0.03,
  "USD-CHF.MASSIVE_FX": 0.02,
  "EUR-GBP.MASSIVE_FX": 0.025,
};

async function api(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, {
    ...init,
    headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
  });
  const body = await r.json();
  if (!r.ok) throw new Error(`${path} ${r.status} ${JSON.stringify(body)}`);
  return body;
}

// Idempotency: collect existing client_order_ids first, so re-running a
// tranche skips orders already placed instead of doubling the position.
async function existingClientOrderIds(): Promise<Set<string>> {
  const body = await api("/v1/orders");
  const list: any[] = Array.isArray(body)
    ? body
    : body.items ?? body.orders ?? body.data ?? [];
  const ids = new Set<string>();
  for (const o of list) {
    const id = o?.client_order_id ?? o?.order?.client_order_id;
    if (typeof id === "string" && id) ids.add(id);
  }
  return ids;
}

// Place one tranche as notional market buys. Tranches 1-2 build the
// target position (half the target weight each); tranches 3-4 are
// eighth-weight top-ups, for adding tagged fills later in the race
// without materially raising exposure.
export async function tranche(n: 1 | 2 | 3 | 4) {
  if (n < 1 || n > 4) throw new Error(`tranche must be 1-4, got ${n}`);
  const scale = n <= 2 ? 0.5 : 0.125;
  const account = DRY_RUN ? null : await api("/v1/account");
  const equity = DRY_RUN
    ? Number(process.env.DRY_EQUITY ?? "100000")
    : Number(account.equity ?? account.cash);
  if (!Number.isFinite(equity) || equity <= 0) {
    throw new Error(`invalid equity: ${equity}`);
  }
  const existing = DRY_RUN ? new Set<string>() : await existingClientOrderIds();
  console.log(
    `${DRY_RUN ? "[dry-run] " : ""}tranche ${n}: equity=${equity}, ` +
    `${existing.size} existing order(s) on account`,
  );
  let i = (n - 1) * Object.keys(TARGETS).length;
  for (const [symbol, w] of Object.entries(TARGETS)) {
    i++;
    const clientOrderId = `mf1.${COMMIT8}.${i}`;
    const notional = Math.floor(equity * w * scale);
    if (!Number.isFinite(notional) || notional <= 0) {
      throw new Error(`invalid notional for ${symbol}: ${notional}`);
    }
    if (existing.has(clientOrderId)) {
      console.log(`skip ${symbol} ${clientOrderId}: already exists`);
      continue;
    }
    if (DRY_RUN) {
      console.log(`[dry-run] would buy ${symbol} notional=${notional} id=${clientOrderId}`);
      continue;
    }
    const res = await api("/v1/orders", {
      method: "POST",
      body: JSON.stringify({
        client_order_id: clientOrderId,
        symbol, asset_class: "fx", side: "buy", type: "market",
        time_in_force: "gtc", notional: String(notional),
      }),
    });
    const o = res.order ?? res;
    console.log(
      `${symbol} notional=${notional} id=${o.id ?? "ok"} ` +
      `status=${o.status ?? "?"} filled_qty=${o.filled_qty ?? "?"} ` +
      `filled_avg_price=${o.filled_avg_price ?? "?"}`,
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = Number(process.argv[2] ?? "1") as 1 | 2 | 3 | 4;
  tranche(n).catch((e) => { console.error(e); process.exit(1); });
}
