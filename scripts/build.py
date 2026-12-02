"""
Build the static site into dist/.

    python scripts/build.py            # copy src/ to dist/ and build dist/data/koicha.json
    python scripts/build.py --regen    # also regenerate data/matcha_synthetic_2015_2026.csv first

Serve the result locally with:  python -m http.server 8000 -d dist
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, DIST = ROOT / "src", ROOT / "dist"
CSV = ROOT / "data" / "matcha_synthetic_2015_2026.csv"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--regen", action="store_true", help="regenerate the synthetic CSV before building")
    args = ap.parse_args()

    if args.regen or not CSV.exists():
        subprocess.run([sys.executable, str(ROOT / "scripts" / "generate_matcha.py"), str(CSV)], check=True)

    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SRC, DIST)
    (DIST / ".nojekyll").touch()  # serve files as-is on GitHub Pages

    subprocess.run([sys.executable, str(ROOT / "scripts" / "build_data.py"), "--csv", str(CSV), "--out", str(DIST / "data" / "koicha.json")], check=True)
    size = sum(f.stat().st_size for f in DIST.rglob("*") if f.is_file())
    print(f"built {DIST} ({size / 1024:.0f} KB). Preview: python -m http.server 8000 -d dist")


if __name__ == "__main__":
    main()
