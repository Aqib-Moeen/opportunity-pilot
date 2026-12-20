# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
uses [Semantic Versioning](https://semver.org/).

## [0.5.0] - 2026-12-20

### Changed

- Visual identity refresh: Inter typography, deep-pine sidebar with icons,
  hero panel and stat cards on Discover, listing-type tabs, organization
  tiles and match rings on cards, hover elevation and view transitions.

## [0.4.0] - 2026-12-20

### Changed

- Rebuilt the interface as a proper app shell: sidebar navigation with
  separate Discover, Applications, Notifications and Profile views instead of
  everything on one page.
- Listing details open in a drawer; applying is a three-step flow
  (documents, cover letter, review & submit).
- Toast notifications replace browser alerts; profile completion banner and
  saved indicator added; mobile gets a bottom navigation bar.

## [0.3.0] - 2026-12-20

### Changed

- Rebuilt the interface on a neutral design system: light palette, one
  accent colour, no gradients or decorative effects.
- All interface and documentation copy rewritten in plain English.
- README rewritten around design decisions and known limitations.

### Added

- ESLint and Prettier configuration, EditorConfig, and a CI workflow
  running lint, format check and tests.
- CONTRIBUTING.md, CHANGELOG.md and LICENSE.

## [0.2.0] - 2026-12-20

### Added

- Detailed student profile: degree, university, education level, skills,
  work-mode preference, GitHub/LinkedIn.
- Pakistan internship listings (remote, on-site, hybrid) with city and
  paid/unpaid filters.
- Document vault with per-listing missing-document detection.
- Cover letter draft and downloadable application packet.
- Application tracking with employer-reply classification and notifications.
- Renamed from Mauqa Agent to OpportunityPilot.

## [0.1.0] - 2026-12-20

### Added

- Matching, eligibility and planning modules with unit tests.
- Profile matching, eligibility reasons and deadline countdown.
- Document checklist with saved progress.
- Calendar (`.ics`) reminders and Markdown plan export.
- Seed scholarships and hackathons with sources and verification dates.
