# Changelog

All notable changes to this project are documented here. Format based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Added
- **[TEE-2414]** CI for every pull request, a check that butools.xyz serves each merge, `npm test` and `npm run typecheck`
- **[TEE-2415]** Titles and descriptions for every tool page, `/sitemap.xml` and `/robots.txt`

### Changed
- **[TEE-2409]** Shape Doctor stops searching once the answer is settled (8 shapes: 51.6 million steps, now 4,771) and takes one tiling per combination
- **[TEE-2409]** `npm run build` ships the production solver worker (51 KB, was 209 KB without mathjs) and fails when it grows past 77 KB
- **[TEE-2390]** Docker image moved from Node 20 (end of life 2026-04-30) to Node 26 LTS
- **[TEE-2390]** Major upgrades: better-sqlite3 12 → 13, framer-motion 12 → 15, react-resizable 3 → 5 (ships its own types, so `@types/react-resizable` is removed), dotenv 17 → 18, `@types/node` 20 → 26, `@types/better-sqlite3` 7 → 9
- **[TEE-2390]** Next.js 16.2.9 → 16.5.3, React 19.2.7 → 19.3.1, and every other dependency to its latest in-range release
- **[TEE-2390]** Held back: TypeScript stays on 6 because ts-jest supports `<7`, and ts-loader stays on 9 because version 10 needs TypeScript 7.1

### Removed
- **[TEE-2409]** `mathjs`
- **[TEE-2415]** Two dead menu links, `fuse.js`, `honeycomb-grid`, `@radix-ui/react-label`, `@radix-ui/react-switch`, unused components and files, and the duplicate `data/map-markers`

### Security
- **[TEE-2390]** `npm audit` reports 0 vulnerabilities (was 25: 3 critical, 8 high, 14 moderate). `glob` and `minimatch` overrides cover the Jest-only chain

### Fixed
- **[TEE-2408]** Shape Doctor's Maximal Placement ignored shapes added before the one it split the work on, and missed valid positions for 427 of the 1,088 drawable shapes
- **[TEE-2409]** Shape Doctor's Cancel stops a search at once, a failed worker no longer needs a reload, and a partly failed search says so
- **[TEE-2410]** Gear Score shows no score for a slot until gear rank, fortify rank and fortify level are all chosen
- **[TEE-2411]** The cookie banner remembers the visitor's choice, and a saved Accept restores analytics consent before the first page view
- **[TEE-2412]** Timers play the most recent missed cue after the tab was frozen or throttled, and share one audio context
- **[TEE-2425]** A looping timer that was frozen past zero shows the time it would have reached, and tapping a link closes the mobile menu
- **[TEE-2413]** The map shows region names on open, requests each marker file once (22 requests, was 44), and its search works from the keyboard
- **[TEE-2415]** Base Attack shows no final damage or verdict until target defense and level are filled in, and caps crit rate at 100%
- **[TEE-2424]** Theme colour classes (`bg-card`, `text-muted-foreground`, `border-border` and the like) produce CSS, so panels, menus and buttons have their backgrounds, and a light OS setting no longer changes the dark theme
- **[TEE-2390]** `npm ci` failed on an out-of-sync lockfile, so the Docker image could not be built
- **[TEE-2390]** `allowScripts` stops npm from compiling better-sqlite3 on Alpine, which has no Python; the package ships a prebuilt musl binary

## 2026-06-23

### Changed
- **[TEE-87]** Upgraded TypeScript 5 → 6 (adapted tsconfig defaults, added `tsconfig.test.json` for Jest TS6 compatibility)

### Fixed
- Eliminated all npm audit vulnerabilities (was 23: 3 high, 19 moderate, 1 low)
- Upgraded `next` 16.2.3 → 16.2.9 — patches 3 high-severity advisories (DoS in Server Components, middleware/proxy bypass via segment-prefetch routes, SSRF in WebSocket upgrades) plus moderate XSS/cache-poisoning issues (fixed in 16.2.6)
- Upgraded `jest` 29 → 30 + `@types/jest` 30 (latest test toolchain; all 36 tests pass)
- Upgraded `postcss` 8.5.9 → 8.5.15 via direct bump + override — patches moderate XSS via unescaped `</style>` in stringify output (also dedupes the copy nested under `next`)
- Added `js-yaml` override (^4.1.2) — patches moderate vuln in the `@istanbuljs/load-nyc-config` → `js-yaml` 3.x dev-only chain (3.x is EOL with no patched release)
- Patch/minor bumps across all deps (React 19.2.5 → 19.2.7, radix-ui 1.4.3 → 1.6.0, lucide-react 1.8.0 → 1.21.0, better-sqlite3, framer-motion, tailwindcss, zustand, mathjs, fuse.js, node-cron, and others)
- Upgraded `mathjs` 14.x → 15.x (high-severity prototype pollution vulnerability, Dependabot #61)
- **[TEE-90]** Migrated 11 individual `@radix-ui/react-*` packages to unified `radix-ui` mono package (v1.4.3)
- **[TEE-90]** Replaced abandoned `tailwindcss-animate` plugin with `tw-animate-css` CSS import
- **[TEE-90]** Upgraded `dancing-links` v2.1.1 → v4.3.7 (class-based solver API)
- **[TEE-88]** Upgraded workerpool 9 → 10

### Added
- **[TEE-81]** Mount collection rainbow rune toggle — dedicated toggle to fill all empty slots with rainbow runes for mount gear
- Onboarding verification: updated all operating docs (CLAUDE.md, CODE_PRINCIPLES.md, openspec/config.yaml, .coderabbit.yaml, docs/architecture.md)
- OpenMemory checkpoints section in CLAUDE.md
- Linear Integration section in CLAUDE.md

## 2026-03-11

### Changed
- Updated openspec skills, commands, and added specs/archive directories

## 2026-03-06

### Changed
- **[TEE-78]** Upgraded react-cookie-consent 9 → 10
- **[TEE-77]** Upgraded lucide-react 0.487 → 0.575
- **[TEE-76]** Upgraded dotenv 16 → 17
- **[TEE-75]** Upgraded node-cron 3 → 4

### Added
- **[TEE-73]** Lockable tiles feature for ShapeDoctor solver (parallel backtracking + DLX)

### Fixed
- ShapeDoctor: use dev mode for worker webpack build
- ShapeDoctor: add COEP header to worker path

## 2026-03-05

### Changed
- **[TEE-73]** Upgraded Next.js 15 → 16, React 19.0 → 19.2
- **[TEE-74]** Upgraded better-sqlite3 11 → 12

## 2026-02-27

### Changed
- Updated semver-compatible dependencies
- Onboarded project with workflow tooling (CLAUDE.md, CODE_PRINCIPLES.md, .coderabbit.yaml, openspec)

## 2026-02-26

### Fixed
- Patched 6 dependency vulnerabilities

### Changed
- Removed unused dependencies and tooling

## 2025-12-18

### Fixed
- Patched Next.js and systeminformation vulnerabilities

## 2025-12-11

### Fixed
- Patched 11 vulnerabilities including critical RCE

## 2025-04-16 — 2025-04-17

### Fixed
- Timer: improved final sound playback logic

### Changed
- Timer: simplified timer completion logic

## 2025-04-14 — 2025-04-15

### Added
- Interactive map with Leaflet integration and marker categories
- Google Analytics with cookie consent banner
- Cross-device drag handling for timers

### Changed
- Optimized runes component performance
- Docker build stages optimized
- PM2 configuration for production

## 2025-04-11 — 2025-04-13

### Added
- Initial project scaffold (Create Next App)
- Homepage with feature navigation cards
- Gear score calculator
- Base attack calculator
- Runes Dreaming configuration tool
- Shape Doctor hexagonal puzzle solver
- Multi-timer system with Web Audio
- Donation page (BMC + crypto)
- Docker containerization
- Supporter list with SQLite + BMC API sync
