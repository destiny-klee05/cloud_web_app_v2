PY ?= python3

.PHONY: build data regen serve clean

build:            ## copy src/ to dist/ and build the data file
	$(PY) scripts/build.py

data:             ## rebuild only dist/data/koicha.json from the CSV
	$(PY) scripts/build_data.py

regen:            ## regenerate the synthetic CSV, then build
	$(PY) scripts/build.py --regen

serve: build      ## build, then preview at http://localhost:8000
	$(PY) -m http.server 8000 -d dist

clean:
	rm -rf dist
