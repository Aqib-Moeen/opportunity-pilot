# Contributing

Thanks for your interest in OpportunityPilot.

## Setup

```bash
git clone https://github.com/Aqib-Moeen/opportunity-pilot.git
cd opportunity-pilot
npm install
npm start
```

## Before opening a pull request

```bash
npm run lint
npm test
npm run format:check
```

CI runs the same checks on every push and pull request.

## Adding a listing

Listings live in `src/data/internships.js` and `src/data/opportunities.js`.
Every entry must include:

- a working `sourceUrl` (the official listing, not an aggregator repost
  where avoidable),
- a `lastVerified` date (the day you checked the source),
- the real deadline, or `null` if the source does not state one — never
  invent a date,
- required documents as stated by the source.

If sources disagree on a deadline, note the disagreement in `notes` and use
the earlier date.

## Code style

- Plain ES modules, no build step, no runtime dependencies.
- Core logic goes in `src/agents/` as pure functions with explicit inputs
  (including `now` where time matters) so it stays unit-testable.
- UI copy is plain English. No marketing language, no emoji in the interface.
- Formatting is handled by Prettier; linting by ESLint. Do not hand-format
  around them.

## Reporting a wrong listing

Open an issue with the listing title, what is wrong, and a link to the
correct source.
