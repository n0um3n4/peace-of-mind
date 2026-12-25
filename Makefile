# Everything that can be done here, one word each. `make` alone shows the list.
#
# How to read this file:
#
#   word: what has to be there first ## what the list says about it
#       the commands behind it
#
# Nearly all commands live in package.json, for CI and for everybody without make. What make adds is the order: whatever
# a word needs comes first. Tools and browsers are only installed if they are missing or out of date.
#
# Settings go after the word, as in `make test SEEDS=40`, and make hands them on to the programs that it starts. It also
# takes over all variables of the system. Many systems have one called BROWSER, so a browser is chosen with IN here.

.DEFAULT_GOAL := help
# `all` calls make again, and nobody needs to read about that.
MAKEFLAGS += --no-print-directory

# None of these words is a file, and make has to be told: there are folders called `test` and `e2e`, and to make,
# something that exists is something that is done.
.PHONY: help dev format build preview \
	check format-check lint typecheck test puzzle e2e all \
	audit new-puzzles all-levels weekly \
	fingerprints brand pictures words \
	install browsers clean

# These two are files. npm writes the first one at the end of every installation, so if package-lock.json is newer, the
# tools are out of date. The second one is ours. It is newer than the first as long as the browsers fit the tools.
TOOLS := node_modules/.package-lock.json
BROWSERS := node_modules/.browsers

$(TOOLS): package-lock.json
	npm ci

$(BROWSERS): $(TOOLS)
	npx playwright install
	@touch $@

help: ## shows this list
	@echo 'Write one of these words after make, as in “make dev”.'
	@awk -F ':.* ## ' \
		'/^# ---- / { gsub(/^# ---- | ----$$/, ""); print "\n" $$0 } \
		/^[a-z0-9-]+:.* ## / { printf "  %-13s %s\n", $$1, $$2 }' Makefile

# ---- Work on the page ----

dev: $(TOOLS) ## shows the page, and every change right away
	npm run dev

format: $(TOOLS) ## puts spaces and line breaks where they belong
	npm run format

build: $(TOOLS) ## writes the finished page to dist/
	npm run build

preview: build ## builds the page and shows it the way visitors get it
	npm run preview

# ---- Check a change ----

# The order makes no difference here. So `make -j check` may do everything at the same time, and `make -k check` can go
# on after a problem, to show all of them at once.
check: format-check lint typecheck test build ## everything except browsers. Run it before you send a change

format-check: $(TOOLS) ## are spaces and line breaks where they belong?
	npm run format:check

lint: $(TOOLS) ## looks for typical mistakes
	npm run lint

typecheck: $(TOOLS) ## do all types fit together?
	npm run typecheck

test: $(TOOLS) ## makes and solves 6 puzzles per kind and level. More: SEEDS=40
	npm test

# Without the first line, a typing mistake would look like a success: no test has that name, so none fails. The name of
# a family works as well, as in KIND=numbers. Names that only contain it are left out: sudoku is not sudoku-x.
puzzle: $(TOOLS) ## only one kind, KIND=zebra, or one link: KIND=zebra SEED=k3v9xq2
	@grep -q "id: '$(KIND)'" src/puzzles/catalog.ts || \
		{ echo 'KIND has to be an id from src/puzzles/catalog.ts, as in: make puzzle KIND=zebra SEED=k3v9xq2'; exit 1; }
	node --test --test-name-pattern='(^| )$(KIND)[:,] ' "test/puzzles/*.test.ts"

e2e: $(BROWSERS) ## plays every kind in three browsers. Fewer: IN=firefox ONLY=page
	npm run test:e2e -- $(addprefix --project=,$(IN)) $(ONLY)

# Always one after the other, even with -j: both write to dist/, and the browsers play with what is in there.
all: ## what CI checks: first “check”, then “e2e”
	$(MAKE) check
	$(MAKE) e2e

# ---- Look for rare trouble, as CI does every week ----

audit: ## does npm know of problems in the packages?
	npm audit --audit-level=moderate

new-puzzles: $(TOOLS) ## makes thousands of puzzles that nobody has seen yet
	SEEDS=$(or $(SEEDS),40) SEED_PREFIX=$$(date +%s)x npm test

all-levels: $(BROWSERS) ## plays every kind on every level in three browsers
	LEVEL=all npm run test:e2e -- $(addprefix --project=,$(IN)) puzzles

# In CI these are separate jobs, so one problem does not hide another. Here, `make -k weekly` does the same.
weekly: audit new-puzzles all-levels ## all three of them

# ---- Renew files that belong to the project ----

fingerprints: $(TOOLS) ## test/golden.json, after changing a generator on purpose
	UPDATE_GOLDEN=1 npm test

brand: $(BROWSERS) ## the logo, icons and banner, after a change in tools/brand/
	node tools/make-brand.ts

pictures: build $(BROWSERS) ## the pictures of the boards in the README
	node tools/make-pictures.ts

words: ## the dictionary. From another list: FROM=/usr/share/dict/words
	node tools/make-word-list.ts $(FROM)

# ---- Set up and tidy up ----

install: $(TOOLS) ## installs the tools. Happens by itself when something needs them
browsers: $(BROWSERS) ## downloads the browsers for the tests. Happens by itself, too

clean: ## deletes what was built, but keeps the tools
	rm -rf dist test-results playwright-report node_modules/.cache
