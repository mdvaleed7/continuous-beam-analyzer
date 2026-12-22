# Continuous Beam Analyzer

A Next.js structural-engineering calculation interface with Beam Analysis, Wall Design, Slab Design, Footing Design and Steel Design tabs.

This is an engineering support tool, not a construction approval or an engineer-of-record sign-off. Check inputs, assumptions, load cases, code edition and numerical output independently. The app is not a universal Eurocode, U.S. and Indian-code implementation. Check the code named by each design mode.

## Run locally

Use Node.js 20 or newer and run `npm ci` then `npm run dev`. For CI-equivalent verification, run `npm run typecheck`, `npm run lint`, `npm test -- --ci --runInBand` and `npm run build`.

See [the recent safety-gate notes and examples](docs/engineering/SAFETY_GATE_UPDATE.md) for conventions, limitations and regression fixtures.
