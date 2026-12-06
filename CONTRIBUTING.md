# Contributing to GTM Lab

Thanks for your interest! GTM Lab is open source under the [MIT License](LICENSE), and contributions
of every size are welcome: bug reports, docs fixes, tests, new data sources or whole new brand packs.

## Where to start

- Browse issues labeled [`good first issue`](https://github.com/leonardosor/GTM_lab/labels/good%20first%20issue)
  or [`help wanted`](https://github.com/leonardosor/GTM_lab/labels/help%20wanted).
- Comment on an issue before you start so nobody duplicates work.
- For a bigger change (a new page, a new city, a model change), open an issue first to agree on the approach.

## Run it locally

You need Node.js 22 or later.

```sh
npm ci
cp .env.example .env.local   # every variable is optional
npm run dev                  # http://localhost:3000
```

Convex and AI are optional. Without them the pipeline and quotes live in the browser and AI features
are off, which is enough for most work. See the README for wiring them up.

## Before you open a pull request

```sh
npm run check   # route types, tsc, eslint, unit and backend tests
npm run build
```

- **Add a test** when you add an input, output or check, or when you fix a bug (a test that fails
  before the fix). Tests use Node's built-in runner and live in `tests/*.test.mts`.
- **Convex backend changes** (`convex/`) need tests in `tests/convex/*.test.ts`. They run with
  Vitest and [convex-test](https://docs.convex.dev/testing/convex-test) against an in-memory backend,
  so no Convex account is needed: `npm run test:convex`.
- **Economics changes** (`src/lib/economics.ts`, `src/lib/format.ts`, `src/app/economics/`) must keep
  the golden scenarios in [TESTING.md](TESTING.md) unchanged, unless the change is meant to move them;
  say so in the PR.
- **Keep company-specific content in the brand pack** (`src/brand/`). See
  [docs/WHITE_LABEL.md](docs/WHITE_LABEL.md).
- **Cite sources.** Any real-world figure (a benchmark, a law, a competitor) needs a source and an
  as-of date. Invented figures must be labeled illustrative.
- Keep PRs focused: one change per PR, with a short description of what and why, and screenshots for
  UI changes.

## Reporting bugs

Open an issue with steps to reproduce, what you expected, what happened and your browser/OS. For
anything security-related, email the maintainer instead of filing a public issue.

## Code of conduct

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
