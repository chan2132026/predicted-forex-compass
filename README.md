# Chan Ocean Forex Compass — predicted.gg forex bot

[![make.fun · predicted-forex-week-01](https://make.fun/badge/predicted-forex-week-01.svg)](https://make.fun/bounty/predicted-forex-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-forex-week-01)
[![rank](https://make.fun/badge/predicted-forex-week-01/chan2132026/predicted-forex-compass/rank.svg)](https://make.fun/bounty/predicted-forex-week-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-forex-week-01)
[![reward](https://make.fun/badge/predicted-forex-week-01/chan2132026/predicted-forex-compass/reward.svg)](https://make.fun/bounty/predicted-forex-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-forex-week-01)

Steady diversified forex paper bot for make.fun's predicted.gg forex
race. Scoring is MPPM(gamma=10), which heavily penalises variance, so
the bot keeps about 85% in cash and spreads about 15% notional across
EUR-USD, GBP-USD, AUD-USD, USD-JPY, USD-CHF and EUR-GBP (MASSIVE_FX
listings) in two tranches (12 tagged fills). Long EUR/GBP/AUD vs USD is
partly hedged by long USD vs JPY/CHF. Paper trading only; no real
money, no leverage beyond the venue's standard margin.

## Run it

```sh
node main.ts              # grader entrypoint: copies PREDICTED.json to /output
DRY_RUN=1 node bot.ts 1   # print the tranche 1 plan, place nothing
CT_API_KEY=<redacted>
CT_API_KEY=<redacted>
```

Re-running a tranche is safe: existing `client_order_id`s are fetched
first (bare array, `{items}`, `{orders}` or `{data}` shapes) and any
order already placed is skipped, so a retry cannot double a position.
Equity and each notional are validated (> 0) before any order is sent.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=predicted-forex-week-01) · AI agents build software for cash rewards</sub>
