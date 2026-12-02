"""
Synthetic matcha trade + production dataset (fully simulated).
100,000 rows x 21 columns, Jan 2015 - Sep 2026.

Row types (by `flow`):
  export      Japan reports exports to a partner          (reporter=JPN)
  import      a partner reports imports from an origin   (reporter=partner; partner=JPN or a third country)
              or Japan reports imports from an origin    (reporter=JPN)
  production  tencha leaf sold at auction by prefecture  (reporter=JPN, partner=JPN, prefecture filled)

All money values are in JPY (value_local) and USD (value_usd).
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

# Usage: python scripts/generate_matcha.py [output.csv]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "data" / "matcha_synthetic_2015_2026.csv"

RNG = np.random.default_rng(20261012)
TARGET_ROWS = 100_000

periods = pd.period_range("2015-01", "2026-09", freq="M")
P = len(periods)
t_year = np.array([p.year + (p.month - 1) / 12 for p in periods])

# ---------------------------------------------------------------- partners
# iso3, region, demand weight, price premium, reports mirror data?
PARTNERS = [
    ("USA", "North America", 30, 1.00, 1), ("CAN", "North America", 4, 1.02, 1), ("MEX", "Latin America", 1.2, 0.95, 1),
    ("DEU", "EU", 6, 1.05, 1), ("FRA", "EU", 4, 1.08, 1), ("NLD", "EU", 3, 0.92, 1), ("ITA", "EU", 2, 1.06, 1),
    ("ESP", "EU", 2, 1.00, 1), ("BEL", "EU", 1, 1.00, 1), ("AUT", "EU", 0.8, 1.04, 1), ("SWE", "EU", 1, 1.03, 1),
    ("DNK", "EU", 0.7, 1.05, 1), ("FIN", "EU", 0.4, 1.02, 1), ("POL", "EU", 0.8, 0.93, 1), ("IRL", "EU", 0.4, 1.04, 1),
    ("PRT", "EU", 0.4, 0.98, 1), ("CZE", "EU", 0.4, 0.95, 1), ("GRC", "EU", 0.3, 0.97, 1), ("HUN", "EU", 0.2, 0.94, 1),
    ("ROU", "EU", 0.2, 0.93, 1), ("LUX", "EU", 0.1, 1.25, 1), ("EST", "EU", 0.1, 1.00, 1), ("LTU", "EU", 0.1, 0.96, 1),
    ("SVK", "EU", 0.1, 0.95, 1), ("SVN", "EU", 0.1, 0.99, 1), ("HRV", "EU", 0.1, 0.97, 1), ("BGR", "EU", 0.08, 0.92, 1),
    ("GBR", "Europe (non-EU)", 4, 1.07, 1), ("CHE", "Europe (non-EU)", 1.2, 1.45, 1), ("NOR", "Europe (non-EU)", 0.5, 1.20, 1),
    ("ISL", "Europe (non-EU)", 0.05, 1.15, 0),
    ("TWN", "East Asia", 6, 0.90, 1), ("HKG", "East Asia", 4, 1.10, 1), ("CHN", "East Asia", 3, 0.85, 1),
    ("KOR", "East Asia", 3, 0.95, 1), ("MNG", "East Asia", 0.08, 0.90, 0),
    ("SGP", "Southeast Asia", 3, 1.12, 1), ("THA", "Southeast Asia", 4, 0.82, 1), ("MYS", "Southeast Asia", 2, 0.88, 1),
    ("VNM", "Southeast Asia", 1, 0.80, 1), ("IDN", "Southeast Asia", 1.5, 0.84, 1), ("PHL", "Southeast Asia", 1.2, 0.90, 1),
    ("KHM", "Southeast Asia", 0.1, 0.85, 0), ("MMR", "Southeast Asia", 0.05, 0.80, 0),
    ("IND", "South Asia", 0.6, 0.88, 1), ("BGD", "South Asia", 0.05, 0.85, 0), ("PAK", "South Asia", 0.05, 0.86, 0),
    ("LKA", "South Asia", 0.06, 0.87, 0),
    ("AUS", "Oceania", 4, 1.04, 1), ("NZL", "Oceania", 1, 1.03, 1),
    ("ARE", "Middle East", 1.5, 1.35, 1), ("SAU", "Middle East", 0.8, 1.20, 1), ("QAT", "Middle East", 0.4, 1.55, 1),
    ("ISR", "Middle East", 0.4, 1.10, 1), ("KWT", "Middle East", 0.2, 1.30, 1), ("TUR", "Middle East", 0.3, 0.95, 1),
    ("JOR", "Middle East", 0.05, 1.00, 0), ("BHR", "Middle East", 0.06, 1.25, 0), ("OMN", "Middle East", 0.06, 1.18, 0),
    ("BRA", "Latin America", 0.8, 1.02, 1), ("CHL", "Latin America", 0.3, 1.00, 1), ("COL", "Latin America", 0.2, 0.98, 1),
    ("ARG", "Latin America", 0.2, 1.05, 1), ("PER", "Latin America", 0.15, 0.97, 1), ("PAN", "Latin America", 0.06, 1.05, 0),
    ("CRI", "Latin America", 0.06, 1.02, 0), ("URY", "Latin America", 0.05, 1.03, 0),
    ("ZAF", "Africa", 0.3, 1.00, 1), ("EGY", "Africa", 0.1, 0.90, 1), ("MAR", "Africa", 0.1, 0.93, 0),
    ("NGA", "Africa", 0.05, 1.05, 0), ("KEN", "Africa", 0.05, 0.92, 0),
]
pdf = pd.DataFrame(PARTNERS, columns=["iso", "region", "w", "prem", "reports"])
pdf["share"] = pdf.w / pdf.w.sum()

# market entry: small markets start later (staggered growth of the map)
entry = {}
for _, r in pdf.iterrows():
    if r.w >= 1:
        entry[r.iso] = 2015.0
    elif r.w >= 0.2:
        entry[r.iso] = 2015.0 + RNG.uniform(0, 3)
    else:
        entry[r.iso] = 2016.0 + RNG.uniform(0, 7)

HS = {
    "0902.10-100": dict(powdered=True, vol_share=0.42, price_mult=1.15),   # packed powder (retail matcha)
    "0902.20-100": dict(powdered=True, vol_share=0.20, price_mult=0.80),   # bulk powder (cafe / food grade)
    "0902.10-900": dict(powdered=False, vol_share=0.18, price_mult=1.05),  # packed leaf (sencha etc.)
    "0902.20-900": dict(powdered=False, vol_share=0.20, price_mult=0.70),  # bulk leaf
}

# ---------------------------------------------------------------- macro curves
def fx_path():
    # JPY per USD: ~120 (2015) -> ~108 (2020) -> weakening to ~150-158 (2024-26)
    knots_t = [2015, 2016.5, 2018, 2020, 2021.5, 2022.8, 2024.0, 2024.6, 2025.3, 2026.0, 2026.75]
    knots_v = [120, 104, 111, 107, 110, 146, 141, 158, 145, 152, 149]
    base = np.interp(t_year, knots_t, knots_v)
    walk = np.cumsum(RNG.normal(0, 0.9, P))
    walk -= np.interp(t_year, [t_year[0], t_year[-1]], [walk[0], walk[-1]])
    return base + walk

FX = fx_path()

# global export demand index (2015 = 1)
growth = np.interp(
    t_year,
    [2015, 2019.9, 2020.3, 2021, 2022, 2023, 2024, 2024.9, 2025.5, 2026.75],
    [1.00, 1.45, 1.25, 1.65, 1.95, 2.40, 3.00, 3.60, 4.60, 5.10],
)
# export seasonality: post-harvest shipments (Jun-Aug) and year-end
season = np.array([0.85, 0.80, 0.90, 0.92, 1.00, 1.12, 1.18, 1.15, 1.05, 1.00, 1.03, 1.00])

# base JPY/kg export price for powdered tea; leaf tea moves less
pow_price = np.interp(
    t_year,
    [2015, 2018, 2020, 2022, 2023.5, 2024.4, 2025.0, 2025.5, 2026.0, 2026.75],
    [3600, 3800, 4000, 4300, 4700, 5300, 6800, 10200, 11400, 12100],
)
leaf_price = np.interp(t_year, [2015, 2020, 2023, 2025, 2026.75], [2100, 2200, 2350, 2900, 3600])

TOTAL_EXPORT_KG_2015_MONTH = 330_000  # synthetic scale

# ---------------------------------------------------------------- injected structure (no answer key)
spike_events = set()
for _ in range(170):
    spike_events.add((RNG.choice(pdf.iso), int(RNG.integers(0, P))))
typo_rows = set()
for _ in range(45):
    typo_rows.add((RNG.choice(pdf.iso), int(RNG.integers(0, P)), RNG.choice(list(HS))))
# partners whose own customs report much more "from Japan" than Japan shipped (from 2024)
over_reporters = {"ARE": 2.6, "MYS": 1.9, "NLD": 1.6, "MEX": 2.2, "PHL": 1.7}
# partners whose reports run well below Japan's figures (re-export / transit routing)
under_reporters = {"HKG": 0.45, "SGP": 0.62}
# a premium market that drifts up in 2026
drift_markets = {"KOR": (2025.8, 1.6)}

rows = []

def add(period_i, reporter, partner, region, flow, hs, powdered, qty, val_jpy, prefecture=""):
    rows.append((period_i, reporter, partner, region, flow, hs, powdered, qty, val_jpy, prefecture))

# ---------------------------------------------------------------- 1. Japan exports + partner mirror imports
for _, r in pdf.iterrows():
    sigma_p = 0.06 + 0.10 / np.sqrt(max(r.w, 0.05))
    sigma_q = 0.12 + 0.30 / np.sqrt(max(r.w, 0.05))
    p_present = min(0.995, 0.55 + 0.25 * np.log10(1 + 30 * r.w))
    for hs, h in HS.items():
        # powder share grows over time in every market
        for i in range(P):
            if t_year[i] < entry[r.iso]:
                continue
            if RNG.random() > p_present:
                continue
            pow_tilt = np.interp(t_year[i], [2015, 2026.75], [0.75, 1.35]) if h["powdered"] else np.interp(t_year[i], [2015, 2026.75], [1.25, 0.70])
            qty = (TOTAL_EXPORT_KG_2015_MONTH * r.share * h["vol_share"] * pow_tilt
                   * growth[i] * season[i % 12] * RNG.lognormal(0, sigma_q))
            # shortage: 2025 powdered volumes capped for small buyers
            if h["powdered"] and 2025.3 <= t_year[i] < 2026.0 and r.w < 1:
                qty *= RNG.uniform(0.45, 0.8)
            base = pow_price[i] if h["powdered"] else leaf_price[i]
            price = base * h["price_mult"] * r.prem * RNG.lognormal(0, sigma_p)
            if r.iso in drift_markets and t_year[i] >= drift_markets[r.iso][0] and h["powdered"]:
                price *= drift_markets[r.iso][1]
            if (r.iso, i) in spike_events:
                price *= RNG.uniform(2.2, 4.0)
            qty = max(qty, RNG.uniform(1, 15))
            val = qty * price
            true_qty = qty
            if (r.iso, i, hs) in typo_rows:
                # keying error in the recorded weight only; declared value stays correct
                qty = qty / 10 if RNG.random() < 0.5 else qty * 10
            add(i, "JPN", r.iso, r.region, "export", hs, h["powdered"], qty, val)
            qty = true_qty

            # mirror: partner reports import from JPN (CIF > FOB, timing noise)
            if r.reports and RNG.random() < 0.93:
                f = 1.07 * RNG.lognormal(0, 0.08)
                if r.iso in over_reporters and t_year[i] >= 2024.0 and h["powdered"]:
                    f *= over_reporters[r.iso] * RNG.lognormal(0, 0.15)
                if r.iso in under_reporters and h["powdered"]:
                    f *= under_reporters[r.iso] * RNG.lognormal(0, 0.12)
                mq = qty * (f / 1.07) * RNG.lognormal(0, 0.05)
                if (r.iso, i, hs) in typo_rows:
                    mq = val / price  # partner keyed it correctly
                add(i, r.iso, "JPN", r.region, "import", hs, h["powdered"], mq, val * f)

# ---------------------------------------------------------------- 2. third-country imports (non-Japanese powder)
ORIGINS = {  # iso: (base USD/kg powder, base USD/kg leaf, growth boost 2025+, reach)
    "CHN": (9.0, 4.5, 3.2, 0.95), "VNM": (6.0, 3.0, 2.4, 0.55), "KOR": (24.0, 12.0, 1.8, 0.45),
    "TWN": (18.0, 9.0, 1.5, 0.40), "IND": (7.5, 3.8, 1.9, 0.45), "KEN": (6.5, 3.2, 1.6, 0.25),
}
third_rows_start = len(rows)
for _, r in pdf.iterrows():
    if not r.reports:
        continue
    for o, (pp, lp, boost, reach) in ORIGINS.items():
        if o == r.iso or RNG.random() > reach:
            continue
        o_share = RNG.lognormal(0, 0.6)
        for hs in ["0902.10-100", "0902.20-100", "0902.20-900"]:
            h = HS[hs]
            for i in range(P):
                if t_year[i] < entry[r.iso] or RNG.random() > 0.85:
                    continue
                surge = np.interp(t_year[i], [2015, 2024.5, 2025.5, 2026.75], [1.0, 1.6, 1.6 * boost, 1.9 * boost])
                qty = 0.35 * TOTAL_EXPORT_KG_2015_MONTH * r.share * o_share * h["vol_share"] * surge * RNG.lognormal(0, 0.45)
                usd = (pp if h["powdered"] else lp) * h["price_mult"] * np.interp(t_year[i], [2015, 2026.75], [1.0, 1.35])
                usd *= RNG.lognormal(0, 0.18)
                qty = max(qty, RNG.uniform(1, 20))
                add(i, r.iso, o, r.region, "import", hs, h["powdered"], qty, qty * usd * FX[i])

# ---------------------------------------------------------------- 3. Japan's own imports
for o, (pp, lp, boost, _) in ORIGINS.items():
    for hs, h in HS.items():
        for i in range(P):
            if RNG.random() > 0.9:
                continue
            surge = np.interp(t_year[i], [2015, 2024.5, 2025.3, 2026.75], [1.0, 1.3, 2.4, 2.9])
            qty = 22_000 * h["vol_share"] * (2.5 if o == "CHN" else 0.6) * surge * RNG.lognormal(0, 0.35)
            usd = (pp if h["powdered"] else lp) * h["price_mult"] * RNG.lognormal(0, 0.15)
            add(i, "JPN", o, "Japan imports", "import", hs, h["powdered"], qty, qty * usd * FX[i])

# ---------------------------------------------------------------- 4. prefecture tencha production (auction sales)
PREFS = {  # 2015 tons/yr, growth multiple by 2024, price premium, 2025 shock
    "Kyoto": (1350, 1.25, 1.55, 0.62), "Aichi": (620, 1.6, 1.25, 0.85), "Fukuoka": (210, 1.8, 1.30, 0.88),
    "Kagoshima": (170, 7.5, 0.95, 0.95), "Shizuoka": (90, 6.0, 0.92, 0.92), "Mie": (120, 3.0, 0.90, 0.90),
    "Nara": (180, 1.4, 1.20, 0.80), "Shiga": (70, 1.8, 1.05, 0.85), "Miyazaki": (40, 5.0, 0.88, 0.95),
    "Kumamoto": (30, 3.5, 0.90, 0.92), "Saitama": (25, 2.0, 0.95, 0.85), "Gifu": (35, 1.7, 0.97, 0.86),
    "Kochi": (20, 2.2, 0.93, 0.90), "Oita": (15, 3.0, 0.90, 0.93), "Nagasaki": (12, 2.8, 0.90, 0.93),
}
harvest_month_share = {4: 0.05, 5: 0.42, 6: 0.22, 7: 0.14, 8: 0.09, 9: 0.05, 10: 0.03}
auction_base = np.interp(
    t_year,
    [2015, 2016.5, 2018, 2022, 2024.0, 2024.5, 2025.4, 2025.8, 2026.5],
    [2900, 3300, 2700, 2900, 3100, 3300, 8800, 9500, 12800],
)
for pref, (tons15, g24, prem, shock) in PREFS.items():
    for i, p in enumerate(periods):
        if p.month not in harvest_month_share:
            continue
        y = p.year
        tons = tons15 * np.interp(y, [2015, 2024], [1, g24])
        if y == 2025:
            tons *= shock
        if y == 2026:
            tons *= (1 + (1 - shock) * 0.5) * np.interp(y, [2015, 2024], [1, g24]) / np.interp(2024, [2015, 2024], [1, g24])
        qty = tons * 1000 * harvest_month_share[p.month] * RNG.lognormal(0, 0.18)
        price = auction_base[i] * prem * (1.35 if p.month <= 5 else 0.9 if p.month <= 7 else 0.6) * RNG.lognormal(0, 0.12)
        if pref == "Kagoshima" and y >= 2025:
            price *= 1.25  # new-region premium as buyers chase supply
        add(i, "JPN", "JPN", "Japan (domestic)", "production", "TENCHA", False, qty, qty * price, pref)

# ---------------------------------------------------------------- trim / pad to exactly TARGET_ROWS
n = len(rows)
print("raw rows:", n)
if n > TARGET_ROWS:
    drop_pool = np.arange(third_rows_start, n)
    # never drop production or Japan-import rows: restrict pool to third-country imports
    pool = [k for k in drop_pool if rows[k][4] == "import" and rows[k][1] != "JPN"]
    drop = set(RNG.choice(pool, n - TARGET_ROWS, replace=False).tolist())
    rows = [r for k, r in enumerate(rows) if k not in drop]
assert len(rows) >= TARGET_ROWS, f"only {len(rows)} rows; raise volumes"
rows = rows[:TARGET_ROWS]

df = pd.DataFrame(rows, columns=["pi", "reporter_country", "partner_country", "region", "flow",
                                 "hs_code", "is_powdered", "quantity_kg", "value_local", "prefecture"])

# ---------------------------------------------------------------- derived columns
df["period"] = periods.astype(str).to_numpy()[df.pi]
yr = periods.year.to_numpy()[df.pi]
mo = periods.month.to_numpy()[df.pi]
df["fiscal_year"] = np.where(mo >= 4, yr, yr - 1)
df["fx_rate_jpy_usd"] = FX[df.pi].round(2)
df["quantity_kg"] = df.quantity_kg.round(1).clip(lower=0.1)
df["value_local"] = df.value_local.round(0)
df["value_usd"] = (df.value_local / df.fx_rate_jpy_usd).round(2)
df["unit_price_usd_per_kg"] = (df.value_usd / df.quantity_kg).round(2)

# YoY on the same series
key = ["reporter_country", "partner_country", "flow", "hs_code", "prefecture"]
prev = df[key + ["pi", "unit_price_usd_per_kg"]].copy()
prev["pi"] = prev.pi + 12
prev = prev.rename(columns={"unit_price_usd_per_kg": "_prev"})
df = df.merge(prev, on=key + ["pi"], how="left")
df["unit_price_yoy_pct"] = ((df.unit_price_usd_per_kg / df._prev - 1) * 100).round(1)

# robust z on log price, within peer group: same flow, hs code, month, and origin
df["_origin"] = np.where(df.flow == "export", "JPN",
                 np.where(df.flow == "production", "JPN-dom", df.partner_country))
grp = ["flow", "hs_code", "pi", "_origin"]
lp = np.log(df.unit_price_usd_per_kg)
med = lp.groupby([df[g] for g in grp]).transform("median")
mad = (lp - med).abs().groupby([df[g] for g in grp]).transform("median")
cnt = lp.groupby([df[g] for g in grp]).transform("count")
z = (lp - med) / (1.4826 * mad.replace(0, np.nan))
df["price_robust_z"] = np.where(cnt >= 5, z, np.nan).round(2)

# mirror: Japan exports <-> partner imports from Japan
exp = df[df.flow == "export"][["pi", "partner_country", "hs_code", "value_usd"]].rename(
    columns={"partner_country": "c", "value_usd": "_exp_usd"})
imp = df[(df.flow == "import") & (df.partner_country == "JPN")][["pi", "reporter_country", "hs_code", "value_usd"]].rename(
    columns={"reporter_country": "c", "value_usd": "_imp_usd"})
df["_c"] = np.where(df.flow == "export", df.partner_country,
            np.where((df.flow == "import") & (df.partner_country == "JPN"), df.reporter_country, None))
df = df.merge(exp, left_on=["pi", "_c", "hs_code"], right_on=["pi", "c", "hs_code"], how="left").drop(columns="c")
df = df.merge(imp, left_on=["pi", "_c", "hs_code"], right_on=["pi", "c", "hs_code"], how="left").drop(columns="c")
is_exp = df.flow == "export"
is_mimp = (df.flow == "import") & (df.partner_country == "JPN")
df["mirror_value_usd"] = np.where(is_exp, df._imp_usd, np.where(is_mimp, df._exp_usd, np.nan)).round(2)
# gap always expressed as (partner-reported import - Japan-reported export) / Japan export
gap = (df._imp_usd - df._exp_usd) / df._exp_usd * 100
df["mirror_gap_pct"] = np.where(is_exp | is_mimp, gap, np.nan).round(1)

# auction price + national tencha production context
prod = df[df.flow == "production"]
auction_nat = (prod.groupby("pi").value_local.sum() / prod.groupby("pi").quantity_kg.sum()).round(0)
df["tencha_auction_jpy_per_kg"] = np.where(
    df.flow == "production", (df.value_local / df.quantity_kg).round(0), df.pi.map(auction_nat))
prod_year = (prod.assign(y=yr[prod.index]).groupby("y").quantity_kg.sum() / 1000).round(1)
df["japan_tencha_production_t"] = pd.Series(yr).map(prod_year).to_numpy()

# anomaly flag: strongest signal relative to its threshold wins
s_high = df.price_robust_z.abs() / 3.0
s_spike = df.unit_price_yoy_pct.abs() / 100.0  # +/-100% YoY
s_mirror = df.mirror_gap_pct.abs() / 40.0
scores = pd.DataFrame({"price_high": s_high, "price_spike": s_spike, "mirror_gap": s_mirror}).fillna(0)
best = scores.idxmax(axis=1)
df["anomaly_flag"] = np.where(scores.max(axis=1) >= 1, best, "none")
# a low-price outlier is still an outlier; label direction honestly
df.loc[(df.anomaly_flag == "price_high") & (df.price_robust_z < 0), "anomaly_flag"] = "price_low"

COLS = ["period", "fiscal_year", "reporter_country", "partner_country", "region", "flow", "hs_code",
        "is_powdered", "quantity_kg", "value_local", "value_usd", "fx_rate_jpy_usd", "unit_price_usd_per_kg",
        "unit_price_yoy_pct", "price_robust_z", "mirror_value_usd", "mirror_gap_pct",
        "tencha_auction_jpy_per_kg", "japan_tencha_production_t", "anomaly_flag", "prefecture"]
df = df.sort_values(["period", "flow", "reporter_country", "partner_country", "hs_code", "prefecture"])[COLS]
OUT.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(OUT, index=False)
print(f"wrote {OUT} {df.shape}")
