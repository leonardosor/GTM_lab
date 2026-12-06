# GTM Lab

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/leonardosor/GTM_lab/actions/workflows/ci.yml/badge.svg)](https://github.com/leonardosor/GTM_lab/actions/workflows/ci.yml)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Good first issues](https://img.shields.io/github/issues/leonardosor/GTM_lab/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/leonardosor/GTM_lab/labels/good%20first%20issue)
[![Live demo](https://img.shields.io/badge/demo-gtmlab--ten.vercel.app-black?logo=vercel)](https://gtmlab-ten.vercel.app)

> **Open source and up for grabs.** Fork it, rebrand it for your own product, or help build it out:
> see [Contributing](#contributing).

## Why contribute?

**Most portfolio projects use toy data. This one makes real decisions on real data.**
GTM Lab screens about 2,000 actual NYC buildings against a climate law with $268-per-ton fines,
then works through whether a product is worth selling: who to sell to, what deals pay off,
and whether a skeptical CFO would sign. Your code ends up in a live app people can use.

**What you'll get to work on**
- 📊 **Data**: NYC Open Data pipelines, building-level emissions and fines, market sizing
- 🤖 **AI that's held accountable**: tool-calling agents, structured output, an AI critic whose
  objections must cite facts, and per-visitor token budgets
- 💰 **Finance models**: NPV, IRR, payback, Monte Carlo and tornado charts, backed by tests
  that pin down the expected numbers
- 🧱 **Modern full stack**: Next.js 16, React 19, Convex, Tailwind 4, Vercel

**Who it's for**
- Data scientists and analysts who want a real-world project to point to
- Engineers curious about LLM agents with guardrails, not demos
- Climate-tech, proptech and GTM folks who know the domain better than the code does

**Why it's easy to start**
- Runs locally with zero keys: no Convex or AI account needed
- Good first issues are scoped, with the files and expected tests named
- 134 tests and CI tell you right away if something broke
- PRs get a reply quickly from a maintainer who wants you to succeed

**Where it's headed**
- [ ] More cities beyond NYC: Boston, DC, Denver ([#4](https://github.com/leonardosor/GTM_lab/issues/4))
- [ ] A second brand pack to prove anyone can fork and rebrand it ([#3](https://github.com/leonardosor/GTM_lab/issues/3))
- [ ] Monthly data refresh, automated ([#5](https://github.com/leonardosor/GTM_lab/issues/5))
- [ ] Accessible maps and charts ([#6](https://github.com/leonardosor/GTM_lab/issues/6))

A go-to-market decision workbench. It takes a product from "what can we prove?" to "should we do
this, and how?" in four steps, on real New York City building data.

This copy is **white-labeled** for **Clearline**, a fictional company that sells thin-glass window
inserts to NYC building owners facing Local Law 97 fines. The company and its claims are invented and
labeled as such; the buildings, the law and the category benchmarks are real public data.

![Home](docs/screenshots/home.png)

## The four steps

| Step | Question | You leave with |
| --- | --- | --- |
| 1 · Validate | What can the company prove today, and what is still modeled? | An evidence ledger: measured, modeled and what reps can say |
| 2 · Define | Who should we sell to, and how big is the opportunity? | An ICP and sales motion, a sized market and a ranked list of NYC prospects |
| 3 · Build | Does the deal pay off, and can we win it? | Deal economics, customer savings, prices, quotes and qualified outbound |
| 4 · Decide | Is it worth pursuing, and what happens next? | A go / no-go decision and an execution plan, stress-tested by a skeptical CFO |

## What's real and what's fictional

**Real, from public sources**
- About 2,000 NYC buildings: 2024 LL84 energy benchmarking, MapPLUTO lot data and LL11 façade
  filings from NYC Open Data, snapshotted by the scripts in `scripts/`.
- Local Law 97 limits, emission coefficients and the $268-per-ton penalty, applied per building.
- Category benchmarks for window inserts: GSA's Green Proving Ground test, PNNL modeling, AERC
  certification and Con Edison's LL97-linked incentive, each linked to its source.
- Named competitors (inserts, films, vacuum glass, smart glass), each with a source and an as-of date.

**Fictional**
- Clearline: its product, specifications, pilots, prices and claims. Its case studies are marked
  illustrative everywhere they appear and are never counted as evidence.

## Highlights

- **LL97 screening and grading.** Every building gets emissions, 2024/2030 limits, fines and a grade
  for fit, deal size, exposure and façade signals, on a map, 50 rows a page.
- **Deal economics with uncertainty.** Owner and operator cash flows, payback, NPV, IRR, a tornado
  chart and a Monte Carlo range. Savings are sized per square foot of glass, calibrated to GSA's
  test, instead of a flat percentage of the bill.
- **An adversarial CFO review.** Deterministic red flags on the live numbers, plus an AI review whose
  objections must cite the facts they attack; ungrounded ones are dropped.
- **An AI co-author.** A tool-calling agent reads the plan and proposes edits the user accepts or
  ignores. It never changes anything on its own.
- **Public AI with a budget.** Each call reserves its worst-case tokens against a daily cap in one
  Convex transaction, with per-visitor rate limits keyed on an anonymous hash, and a kill switch.
- **White-label by design.** One brand pack holds everything company-specific; a test fails if the
  original client's name ever comes back. See [docs/WHITE_LABEL.md](docs/WHITE_LABEL.md).

| | |
| --- | --- |
| ![ICP & sales motion](docs/screenshots/icp.png) | ![NYC prospects](docs/screenshots/accounts.png) |
| ![Deal economics](docs/screenshots/economics.png) | ![Adversarial review](docs/screenshots/red-team.png) |

## Stack

- Next.js 16 (App Router), React 19, Tailwind CSS 4
- Convex: the shared pipeline and quotes, the AI token ledger, rate limits, a nightly demo reset
- AI SDK 7 on Amazon Bedrock (or the Vercel AI Gateway), with structured output and tool calls
- Node's built-in test runner for models, data checks and guardrails; Vitest + convex-test for the Convex backend

## Run it locally

```sh
npm ci
cp .env.example .env.local   # AI and Convex are optional; pages work without them
npx convex dev               # once: links or creates a Convex deployment, then keeps it in sync
npm run dev
```

Without Convex the pipeline and quotes stay in the browser and AI features are off. With Convex,
set `APP_SERVER_SECRET` in both `.env.local` and the Convex deployment
(`npx convex env set APP_SERVER_SECRET ...`). AI needs the Bedrock or AI Gateway variables in
`.env.example`.

## Checks

```sh
npm run check   # route types, tsc, eslint, unit and backend tests
npm run build
```

`TESTING.md` covers the economics model in depth, including golden scenarios.

## Deploy

Vercel with the Convex Marketplace integration: the build command in `vercel.json` deploys Convex
functions and then builds Next.js. Set `APP_SERVER_SECRET`, the AI variables and
`AI_DAILY_TOKEN_CAP` in Vercel, and `APP_SERVER_SECRET` plus `DEMO_RESET=1` in Convex so shared demo
data clears every night.

## Data and disclaimer

Building data comes from NYC Open Data and is subject to its terms of use. Every figure is a
screening estimate, not engineering, legal or investment advice.

## Contributing

Contributions are welcome, from typo fixes to new cities. Start with
[`good first issue`](https://github.com/leonardosor/GTM_lab/labels/good%20first%20issue) or
[`help wanted`](https://github.com/leonardosor/GTM_lab/labels/help%20wanted), and read
[CONTRIBUTING.md](CONTRIBUTING.md) for setup and the PR checklist. Everyone taking part follows the
[Code of Conduct](CODE_OF_CONDUCT.md).

Ideas that would help most:
- A second brand pack for a different product, proving the white-label design
- Benchmarking laws beyond NYC (Boston BERDO, Washington DC BEPS, Denver Energize Denver)
- Tests for the modules that don't have them yet

## License

[MIT](LICENSE) © Leo Cedeño. NYC Open Data remains subject to its own terms of use.
