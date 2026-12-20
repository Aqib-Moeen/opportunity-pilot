# OpportunityPilot

Internships, scholarships and hackathons in Pakistan, matched to a student's
degree and university — with eligibility checks, application preparation and
response tracking.

Live: https://opportunity-pilot-flax.vercel.app

## Why this exists

Students in Pakistan routinely miss internships and scholarships for three
mundane reasons: they hear about them after the deadline, they cannot tell
whether they are eligible, and they do not know which documents to prepare.
OpportunityPilot addresses each of those directly.

## What it does

- **Profile-based matching.** Degree, university, field, semester, CGPA,
  city, work-mode preference and skills are used to rank listings.
- **Eligibility with reasons.** Every listing shows whether you are eligible,
  not eligible, or need to confirm something — and why. It never guesses.
- **Pakistan-wide internships.** Remote, on-site and hybrid roles with city
  and paid/unpaid filters, plus scholarships and hackathons.
- **Application preparation.** A document vault (CV, transcript, ID) is
  checked against each listing's requirements; missing documents are called
  out, and a cover letter draft and application packet are generated.
- **Deadline reminders.** Calendar files (`.ics`) with reminders 7, 3 and 1
  day before each deadline.
- **Response tracking.** Submitted applications are tracked; an employer
  reply can be pasted in and is classified (interview, assessment,
  shortlisted, offer, rejected) with a notification.

## Design decisions

- **No backend, no accounts.** Profile, documents metadata, applications and
  notifications live in `localStorage`. Nothing leaves the browser.
- **No silent auto-apply.** Submission stays with the student on the
  employer's page. Logins, CAPTCHAs and employer terms make automated
  submission unreliable and inappropriate; the tool prepares everything up
  to that point.
- **Data carries provenance.** Every seed listing has a `sourceUrl` and a
  `lastVerified` date. Where sources disagree on a deadline, the listing
  says so instead of silently picking one.
- **Plain JavaScript, no build step.** ES modules, no framework, no runtime
  dependencies. The core logic is in small pure modules under `src/agents/`
  and is unit-tested with the Node test runner.

## Running locally

```bash
npm start        # serves the site at http://localhost:5173
npm test         # unit tests (Node test runner)
npm run lint     # ESLint
npm run format   # Prettier
```

Requires Node 20+ for tests and tooling. The site itself is static.

## Project structure

```
.
├── index.html
├── src/
│   ├── app.js               UI wiring and rendering
│   ├── styles.css           design system (tokens at the top)
│   ├── agents/
│   │   ├── scout.js         filtering, match scoring, ranking
│   │   ├── eligibility.js   eligibility rules and reasons
│   │   ├── planner.js       checklists, reminders, .ics export
│   │   ├── apply.js         document readiness, cover letter, packet
│   │   ├── watcher.js       employer-reply classification
│   │   └── orchestrator.js  pipeline summary for the status strip
│   └── data/
│       ├── internships.js   Pakistan internship listings + source hubs
│       └── opportunities.js scholarships and hackathons
├── tests/                   unit tests for the core modules
└── docs/                    architecture and roadmap
```

## Limitations

- Listings are a verified seed set, not a live feed. Source hubs are linked
  for full coverage; scheduled source adapters are on the
  [roadmap](docs/ROADMAP.md).
- Employer replies are classified from text the student pastes in. Automatic
  mailbox monitoring is not implemented yet.
- Deadlines change. Always confirm on the official listing before applying.
  A genuine internship never charges an application fee.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Adding a verified listing is the
easiest first contribution.

## License

MIT — see [LICENSE](LICENSE).
