# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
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
