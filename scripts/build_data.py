"""
Aggregate the 100,000-row matcha CSV into the single JSON file the site loads.

Usage:
    python scripts/build_data.py [--csv data/matcha_synthetic_2015_2026.csv] [--out dist/data/koicha.json]

Everything the four screens show is computed here or in the browser from this file,
so regenerating the CSV and rebuilding updates every number on the site.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent

NAMES = {
    "USA": "United States", "CAN": "Canada", "MEX": "Mexico", "DEU": "Germany", "FRA": "France", "NLD": "Netherlands",
    "ITA": "Italy", "ESP": "Spain", "BEL": "Belgium", "AUT": "Austria", "SWE": "Sweden", "DNK": "Denmark", "FIN": "Finland",
    "POL": "Poland", "IRL": "Ireland", "PRT": "Portugal", "CZE": "Czechia", "GRC": "Greece", "HUN": "Hungary",
    "ROU": "Romania", "LUX": "Luxembourg", "EST": "Estonia", "LTU": "Lithuania", "SVK": "Slovakia", "SVN": "Slovenia",
    "HRV": "Croatia", "BGR": "Bulgaria", "GBR": "United Kingdom", "CHE": "Switzerland", "NOR": "Norway", "ISL": "Iceland",
    "TWN": "Taiwan", "HKG": "Hong Kong", "CHN": "China", "KOR": "South Korea", "MNG": "Mongolia", "SGP": "Singapore",
    "THA": "Thailand", "MYS": "Malaysia", "VNM": "Vietnam", "IDN": "Indonesia", "PHL": "Philippines", "KHM": "Cambodia",
    "MMR": "Myanmar", "IND": "India", "BGD": "Bangladesh", "PAK": "Pakistan", "LKA": "Sri Lanka", "AUS": "Australia",
    "NZL": "New Zealand", "ARE": "UAE", "SAU": "Saudi Arabia", "QAT": "Qatar", "ISR": "Israel", "KWT": "Kuwait",
    "TUR": "Türkiye", "JOR": "Jordan", "BHR": "Bahrain", "OMN": "Oman", "BRA": "Brazil", "CHL": "Chile",
    "COL": "Colombia", "ARG": "Argentina", "PER": "Peru", "PAN": "Panama", "CRI": "Costa Rica", "URY": "Uruguay",
    "ZAF": "South Africa", "EGY": "Egypt", "MAR": "Morocco", "NGA": "Nigeria", "KEN": "Kenya", "JPN": "Japan",
}
PERIODS = {"2015–19": range(2015, 2020), "2020–24": range(2020, 2025), "2025–26": range(2025, 2027)}
FLAGS = ["price_high", "price_low", "price_spike", "mirror_gap"]
HS = ["0902.10-100", "0902.20-100", "0902.10-900", "0902.20-900", "TENCHA"]
FLOWS = ["export", "import", "production"]


def r(x, n=2):
    if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))):
        return None
    return round(float(x), n)


def clean(o):
    if isinstance(o, float):
        return None if math.isnan(o) or math.isinf(o) else o
    if isinstance(o, dict):
        return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.floating,)):
        return clean(float(o))
    return o


def build(csv_path: Path) -> dict:
    df = pd.read_csv(csv_path, keep_default_na=False, na_values=[""])
    df["y"] = df.period.str[:4].astype(int)
    years = sorted(df.y.unique().tolist())
    last_period = df.period.max()

    exp = df[df.flow == "export"]
    pexp = exp[exp.is_powdered]
    imp = df[df.flow == "import"]
    prod = df[df.flow == "production"]

    # ---------- yearly national series (Timeline)
    yearly = {}
    for y in years:
        e = pexp[pexp.y == y]
        p = prod[prod.y == y]
        yearly[y] = {
            "kg": r(e.quantity_kg.sum(), 0),
            "usd": r(e.value_usd.sum(), 0),
            "price": r(e.value_usd.sum() / e.quantity_kg.sum()),
            "auction": r(p.value_local.sum() / p.quantity_kg.sum(), 0) if len(p) else None,
            "tencha_t": r(p.quantity_kg.sum() / 1000, 1),
            "fx": r(df[df.y == y].groupby("period").fx_rate_jpy_usd.first().mean(), 1),
        }

    # ---------- atlas: median export price per kg of powdered tea, by country and by year / period
    def medians(frame):
        g = frame.groupby("partner_country")
        return {c: [r(v.unit_price_usd_per_kg.median()), r(v.quantity_kg.sum(), 0), int(len(v))] for c, v in g}

    atlas = {}
    world = {}
    keys = [(str(y), [y]) for y in years] + [(k, list(v)) for k, v in PERIODS.items()]
    for key, ys in keys:
        frame = pexp[pexp.y.isin(ys)]
        atlas[key] = medians(frame)
        world[key] = r(frame.unit_price_usd_per_kg.median())
    region = exp.groupby("partner_country").region.first().to_dict()

    # ---------- anomalies
    df["origin"] = np.where(df.flow == "export", "JPN", np.where(df.flow == "production", "DOM", df.partner_country))
    grp = [df.flow, df.hs_code, df.period, df.origin]
    df["peer_median"] = df.groupby(grp).unit_price_usd_per_kg.transform("median")
    df["market_yoy"] = df.groupby(grp).unit_price_yoy_pct.transform("median")
    a = df[df.anomaly_flag != "none"].copy()

    # both sides of a reporting mismatch are flagged; keep the export side when it carries the mismatch flag
    exp_mirror = set(map(tuple, a[(a.flow == "export") & (a.anomaly_flag == "mirror_gap")][["period", "partner_country", "hs_code"]].values))
    dup = (a.flow == "import") & (a.anomaly_flag == "mirror_gap") & (a.partner_country == "JPN") & \
        a[["period", "reporter_country", "hs_code"]].apply(tuple, axis=1).isin(exp_mirror)
    a = a[~dup]

    ratio = a.unit_price_usd_per_kg / a.peer_median
    vs_market = np.log2((1 + a.unit_price_yoy_pct / 100).clip(lower=0.01) / (1 + a.market_yoy.fillna(0) / 100).clip(lower=0.01))
    a["market_wide"] = (a.anomaly_flag == "price_spike") & ((a.unit_price_yoy_pct - a.market_yoy).abs() < 100)
    a["severity"] = pd.concat([
        np.log2(ratio).abs(),                                   # 2x or 0.5x the peer median scores 1
        vs_market.abs(),                                        # doubling relative to the market scores 1
        np.log2(1 + a.mirror_gap_pct / 100).abs() / np.log2(1.4),  # a 40% reporting gap scores 1
    ], axis=1).max(axis=1)
    a = a.sort_values("severity", ascending=False)
    anoms = [[
        row.period, row.reporter_country, row.partner_country, FLOWS.index(row.flow), HS.index(row.hs_code),
        r(row.quantity_kg, 1), r(row.value_usd, 0), r(row.unit_price_usd_per_kg), r(row.peer_median),
        r(row.unit_price_yoy_pct, 1), r(row.market_yoy, 1), r(row.price_robust_z), r(row.mirror_gap_pct, 1),
        r(row.mirror_value_usd, 0), FLAGS.index(row.anomaly_flag), r(row.severity, 2), int(row.market_wide), row.prefecture or "",
    ] for row in a.itertuples()]

    # ---------- mismatch and origin panels (2025–26)
    recent = df.y >= 2025
    gaps = pexp[pexp.y >= 2025].groupby("partner_country").mirror_gap_pct.median().dropna()
    pim = imp[imp.is_powdered & (imp.reporter_country != "JPN") & recent[imp.index]]
    origins = pim.groupby("partner_country").unit_price_usd_per_kg.median()
    share = {}
    for y in years:
        q = imp[imp.is_powdered & (imp.reporter_country != "JPN") & (imp.y == y)]
        tot = q.quantity_kg.sum()
        share[y] = r((q[q.partner_country != "JPN"].quantity_kg.sum()) / tot * 100, 1)

    # ---------- prefectures
    prefs = {}
    for (p, y), v in prod.groupby(["prefecture", "y"]):
        prefs.setdefault(p, {})[int(y)] = [r(v.quantity_kg.sum() / 1000, 1), r(v.value_local.sum() / v.quantity_kg.sum(), 0)]

    return clean({
        "meta": {"rows": int(len(df)), "first": df.period.min(), "last": last_period, "years": years,
                 "flags": FLAGS, "hs": HS, "flows": FLOWS},
        "names": NAMES, "region": region,
        "yearly": {str(k): v for k, v in yearly.items()},
        "atlas": atlas, "world": world,
        "anoms": anoms,
        "gaps": {c: r(v, 1) for c, v in gaps.items()},
        "origins": {c: r(v) for c, v in origins.items()},
        "importShare": {str(k): v for k, v in share.items()},
        "prefs": prefs,
    })


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", type=Path, default=ROOT / "data" / "matcha_synthetic_2015_2026.csv")
    ap.add_argument("--out", type=Path, default=ROOT / "dist" / "data" / "koicha.json")
    args = ap.parse_args()
    data = build(args.csv)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False), encoding="utf-8")
    print(f"wrote {args.out} ({args.out.stat().st_size / 1024:.0f} KB, {len(data['anoms'])} flagged records)")


if __name__ == "__main__":
    main()
