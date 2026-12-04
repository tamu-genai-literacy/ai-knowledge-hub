# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- 154 resources from the ENTC 689 course notes (https://sabit-ekin.github.io/entc689-ai/, CC BY 4.0), with their
  one-line notes as AI-written summaries, and the topics Machine Learning, Reinforcement Learning and Diffusion
  Models, each with a place on the Explore map.
- The AI Atlas from the same course (https://sabit-ekin.github.io/entc689-ai/atlas.html), an interactive study map
  of 314 AI and machine-learning concepts.
- An **AI Atlas** tab in the header: the course's interactive Atlas (map, learning paths, timeline and concept
  list) inside the hub, with the hub's header, fonts and light/dark theme. `npm run sync:atlas` copies the latest
  version from the course site.
- A daily **Archive traffic** workflow saves GitHub's repository traffic numbers, which GitHub keeps for only
  14 days, to the `traffic-data` branch. It needs a `TRAFFIC_TOKEN` secret (see `docs/maintaining.md`).

### Changed
- Explore is now the home page (`/`); Browse moved to `/browse.html`. Old `explore.html` links and old
  `#topic=` / `#q=` links on the home page still land in the right place.
- New look across the site: a shared header and footer, a search box and live counts on the home page, light
  and dark themes, and a mobile layout.
- The Explore map is now one nested, zoomable map. Every resource is a dot; the side panel lists the areas,
  then the resources in the part you zoomed into, numbered to match the dots.
- Ideas borrowed from the students' phase-2 design: glassy map bubbles; a home-page intro on frosted glass over a
  slowly drifting wall of real resources; a colour and icon for each kind of resource; and a preview card when you
  click a dot, with Previous / Next to step through a topic.
- The suggestion and AI-summary bots no longer start a separate check run; maintainers click **Approve and run workflows** on bot pull requests instead (documented in `docs/maintaining.md`).

## [1.0.0] - 2026-12-04

### Added
- Static site for GitHub Pages: Browse (search; topic, type and difficulty filters; sorting) and Explore (bubble map).
- One JSON file per resource in `data/resources/`, with validation, duplicate-link detection and link checks.
- "Suggest a resource" issue form that opens a pull request automatically.
- Monthly AI-summary drafts, opened as pull requests and labelled "AI-written" on the site.
- Import script for exports from the original Supabase hub.

### Changed
- Rewritten from the original Next.js and Supabase app (2025–2026) as a static site with no server, accounts or tracking.
