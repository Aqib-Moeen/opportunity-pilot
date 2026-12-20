# Architecture

OpportunityPilot is a static site with no backend and no build step. All
state lives in the browser; all logic lives in small pure modules that are
unit-tested independently of the UI.

```
index.html
  └─ src/app.js            rendering, event wiring, localStorage state
       ├─ src/agents/      core logic (pure functions, no DOM access)
       │    ├─ scout.js         filtering, match scoring, ranking
       │    ├─ eligibility.js   eligibility rules and reasons
       │    ├─ planner.js       checklists, reminders, .ics export
       │    ├─ apply.js         document readiness, cover letter, packet
       │    ├─ watcher.js       employer-reply classification
       │    └─ orchestrator.js  pipeline summary for the status strip
       └─ src/data/        seed listings with source + verification date
```

## Decisions

**Pure core modules.** Functions such as
`scout(profile, listings, filters, now)` and
`checkEligibility(profile, listing)` take every input explicitly, including
the current time. That makes them deterministic and testable without mocks,
and keeps `app.js` limited to rendering and state.

**Eligibility never guesses.** When a requirement depends on information the
profile does not contain (for example a USAT/HAT score), the result is
`check` with the exact item to confirm, rather than a fabricated yes or no.
Every result carries human-readable `reasons`.

**Data provenance.** Each listing records `sourceUrl` and `lastVerified`.
`deadline: null` means the source does not state one; the planner then asks
for a date instead of inventing reminders. Where sources disagree, the
earlier date is used and the disagreement is noted on the listing.

**Privacy by default.** Profile, document metadata, applications and
notifications are stored in `localStorage`. Uploaded files are never read or
transmitted; only their names are recorded so readiness can be computed.

**Submission stays manual.** The tool prepares documents, a cover letter and
a packet, then links to the employer's page. Automated submission would
break on logins and CAPTCHAs and would violate most employers' terms.

## Data model

A listing is a plain object:

```js
{
  id, title, organization, type,          // Internship | Scholarship | ...
  deadline,                                // ISO string or null
  location, city, mode,                    // Remote | On-site | Hybrid
  paid, stipend, duration,
  levels: [], fields: [], minCgpa, minSemester, requiresTest,
  skills: [], tags: [], summary,
  documents: [], applyMethod, sourceUrl, notes, lastVerified
}
```

## Next step

Replace the static seed data with source adapters — one per source (HEC,
university career pages, job boards) — normalising into the same listing
model, with a review queue before new listings go live. The core modules do
not change.
