# Matcha synthetic dataset — data dictionary

`matcha_synthetic_2015_2026.csv` · 100,000 rows · 21 columns · Jan 2015 – Sep 2026

**Fully simulated.** Every number is invented. The trends are shaped to tell a plausible story (steady growth, a 2025 supply shock), but they are not real trade statistics. Label it as simulated anywhere it's shown.

## Row types (`flow`)

| flow | rows | reporter → partner | meaning |
|---|---|---|---|
| `export` | 28,474 | JPN → destination | Japan's reported exports |
| `import` | 70,281 | importer → origin | A country's reported imports, either from Japan (mirror of an export) or from a third country (CHN, VNM, KOR, TWN, IND, KEN). Also Japan's own imports (reporter = JPN). |
| `production` | 1,245 | JPN → JPN | Tencha leaf sold at auction by prefecture, Apr–Oct only |

## Columns

| # | column | notes |
|---|---|---|
| 1 | `period` | `YYYY-MM` |
| 2 | `fiscal_year` | Japanese FY, April–March (Apr 2025 – Mar 2026 = 2025) |
| 3 | `reporter_country` | ISO3 of who reported the row |
| 4 | `partner_country` | ISO3 of the other side |
| 5 | `region` | Region of the non-Japan country; `Japan imports` / `Japan (domestic)` for Japan-only rows |
| 6 | `flow` | `export`, `import`, `production` |
| 7 | `hs_code` | `0902.10-100` packed powder, `0902.20-100` bulk powder, `0902.10-900` packed leaf, `0902.20-900` bulk leaf, `TENCHA` for production rows |
| 8 | `is_powdered` | True for the two `-100` codes (the matcha proxy). False for tencha rows, since tencha is unground leaf |
| 9 | `quantity_kg` | Recorded net weight. Can contain keying errors |
| 10 | `value_local` | Value in **JPY for every row** (partner reports converted), so rows compare directly |
| 11 | `value_usd` | `value_local / fx_rate_jpy_usd` |
| 12 | `fx_rate_jpy_usd` | Monthly yen per dollar |
| 13 | `unit_price_usd_per_kg` | `value_usd / quantity_kg` |
| 14 | `unit_price_yoy_pct` | vs. same series 12 months earlier. Blank if no prior-year row |
| 15 | `price_robust_z` | Robust z of log unit price within its peer group (same flow, hs_code, month, origin). Blank when the group has under 5 rows |
| 16 | `mirror_value_usd` | On export rows: the partner's matching import. On import-from-Japan rows: Japan's matching export. Blank otherwise |
| 17 | `mirror_gap_pct` | `(partner import − Japan export) / Japan export × 100`, same sign on both rows of a pair. CIF/FOB difference puts normal gaps around +5–10% |
| 18 | `tencha_auction_jpy_per_kg` | Production rows: that prefecture's price. Other rows: national weighted average for the month. Blank Nov–Mar (no auctions) |
| 19 | `japan_tencha_production_t` | National tencha tons for that calendar year (2026 runs through Sep) |
| 20 | `anomaly_flag` | `none`, `price_high`, `price_low`, `price_spike`, `mirror_gap`. Strongest signal wins: \|z\| ≥ 3, \|YoY\| ≥ 100%, \|gap\| ≥ 40% |
| 21 | `prefecture` | Filled on production rows only (15 prefectures) |

## Using it in the app

- **Timeline (hero):** export rows with `is_powdered`, grouped by period; overlay `tencha_auction_jpy_per_kg`, `japan_tencha_production_t` and `fx_rate_jpy_usd`.
- **Price atlas:** export rows, `is_powdered`, median `unit_price_usd_per_kg` by `partner_country`.
- **Anomalies tab:** filter `anomaly_flag != 'none'`; build the reason text from columns 14–17. Import rows from third countries support the "cheaper non-Japanese powder" comparison.
- **Prefecture view:** production rows by `prefecture`.

Watch out: 2025 legitimately throws many `price_spike` flags because prices jumped everywhere. Consider comparing a country's YoY against that month's global median YoY before flagging.

The generator (`generate_matcha.py`, seed 20261012) reproduces the file exactly.
