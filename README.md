# Koicha 濃茶 · Matcha trade observatory

A static web app that tells the story of Japan's matcha boom and shortage, maps what each country pays for Japanese matcha, and flags shipments that don't fit the pattern.

> **All figures are simulated.** The dataset is synthetic: 100,000 records built to mirror the shape of Japan's trade statistics. It is not real customs data.

## The four screens

| Tab | What it shows |
|---|---|
| 年 **Timeline** | Exports, prices, tencha auctions and harvest from 2015 to Sep 2026, plus a five-step summary of how the shortage unfolded |
| 価 **Price Atlas** | A tile map of median export price per kg by country, for a period or a single year, with a detail panel and the most and least expensive markets |
| 異 **Anomalies** | The ledger of flagged shipments (price high or low, price spikes, mismatched customs records), filterable by flag, year and country, with an explanation for each row |
| 産 **Prefectures** | Tencha sold at auction in 15 prefectures, by year, with rankings and auction prices |

## Project layout

```
data/matcha_synthetic_2015_2026.csv   the dataset (100,000 rows × 21 columns)
docs/data_dictionary.md                what every column means
scripts/generate_matcha.py             regenerates the CSV (fixed seed, same file every time)
scripts/build_data.py                  aggregates the CSV into dist/data/koicha.json
scripts/build.py                       full build: copies src/ to dist/ and runs build_data.py
src/                                   the site: index.html, css/, js/, img/
.github/workflows/pages.yml            builds and deploys to GitHub Pages on every push to main
```

The site is plain HTML, CSS and JavaScript with no frameworks and no npm step. The only build dependency is Python with pandas.

## Run it locally

```bash
python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python scripts/build.py
python -m http.server 8000 -d dist
```

Then open http://localhost:8000. If you have `make`, `make serve` does the build and the server in one step.

The page loads its data with `fetch`, so it needs a local server. Opening `dist/index.html` straight from disk won't load the data.

## Publish on GitHub Pages

1. Create a new repository on GitHub and push this folder to its `main` branch:
   ```bash
   git init && git add . && git commit -m "Koicha matcha observatory"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` runs on every push to `main`. It installs pandas, runs `python scripts/build.py` and deploys `dist/`. The first run takes a minute or two. The site URL appears in the workflow summary and under Settings → Pages.

`dist/` is in `.gitignore` because GitHub builds it for you.

## Change the data

- **Tweak the simulation**: edit the settings at the top of `scripts/generate_matcha.py` (countries, price curves, the 2025 shock, planted anomalies), then run `python scripts/build.py --regen`.
- **Use your own CSV**: keep the same 21 columns (see `docs/data_dictionary.md`), replace `data/matcha_synthetic_2015_2026.csv`, and rebuild.

Every number on the site, including the headlines, is computed from the CSV at build time or in the browser, so a new dataset updates the whole site.

## How anomalies are scored

A row is flagged when its price is at least 3 robust standard deviations from similar shipments that month (same product, flow, month and origin), when its price moves 100% or more in a year, or when the two countries' customs records differ by 40% or more. The **Ignore the 2025 market-wide jump** switch hides price spikes that the whole market shared, meaning the row moved less than 100 points more than the median for comparable shipments.

Rows are sorted by severity. A score of 1 means a price twice (or half) the peer median, a doubling relative to the market, or a 40% gap between customs records.

## Credits

- Fonts: Shippori Mincho, Zen Kaku Gothic New and IBM Plex Mono, served by Google Fonts.
- Photos in `src/img/` come from the project's mood board. Check that you have the right to publish them before making the site public, or swap in your own images with the same file names.
