# Changelog

All notable changes to this repository are documented here.

## 2.1.3 - 2026-12-24

### Changed

- Updated bundled `data/dataset-schema.json` so `identifier` uses the permanent Zenodo concept DOI (`https://doi.org/10.5281/zenodo.25481662`), added `Organization` `@id` linkage, and expanded v1.1.0 keywords.
- Added `data/dataset-faq-schema.json` (`FAQPage` JSON-LD) emitted in `wp_head` on `led-light-measurement-database`.
- Updated `src/schema.json` (`WebApplication.isBasedOn` includes Zenodo concept DOI) and `src/engineering-tools.body.html` (`eng-sources` links Zenodo, Hugging Face and Kaggle mirrors).
- Rebuilt the plugin release archive as `dxz-engineering-calculators-2.1.3.zip` (replacing `2.1.2`).

## 2.1.2 - 2026-12-21

### Changed

- Backfilled the bundled Dataset JSON-LD (`data/dataset-schema.json`) with the final version DOI `10.5281/zenodo.25481663`, concept DOI `10.5281/zenodo.25481662`, the Hugging Face organization mirror and the Kaggle dataset. The 22 distributions, measurement table definitions and calculator behavior are unchanged.
- Rebuilt the plugin release archive as `dxz-engineering-calculators-2.1.2.zip` (replacing `2.1.1`).

## 2.1.1 - 2026-12-21

### Changed

- Synced bundled `data/dataset-schema.json` to **v1.1.0** (22 distributions including the genuine in-house laboratory addendum: thermal stabilization, 1 h IR surface temperature, measured 12 V vs 24 V comparison and 175 environmental/aging/ingress qualification records).
- Rebuilt plugin release archive as `dxz-engineering-calculators-2.1.1.zip` (replacing `2.1.0`).

## 2.1.0 - 2026-12-21

### Added

- Light, dark and auto theme support in `src/embed.css`, `src/embed.js` and `examples/embed.html` via `?theme=light|dark|auto` (default `dark`). Tool-switcher links preserve the active theme.
- Interactive embed-code generator (`#eng-embed`) on the official six-tool page with tool selector, theme selector, voluntary attribution toggle, live iframe snippet, WordPress shortcode and one-click copy buttons.
- Third-party WordPress shortcodes `[dxz_calculator]` and `[dxz_lighting_calculator]` in plugin v2.1.0 (`tool`, `theme`, `height`, `max_width`, `attribution`), with origin-verified `postMessage` auto-resize emitted only when a shortcode is rendered on the page.
- Database-page stylesheet and progressive-enhancement filter/copy script (`src/measurement-database.css`, `src/measurement-database.js`), bundled into plugin v2.1.0 and enqueued only on `led-light-measurement-database`.
- Plugin archive bumped to `dxz-engineering-calculators-2.1.0.zip` (replacing `2.0.0`).

### Changed

- Removed low-contrast `#0369a1` inline link styles from `src/engineering-tools.body.html` so `.dxz-eng a` handles link contrast consistently.
- Updated `scripts/build_widget.py`, README, embedding docs and packaging/embed tests for v2.1.0.

## 2.0.0 - 2026-12-19

### Added

- Four more calculators in `src/engine.js` and `src/calculators.py`: LED Amp Draw (power/voltage or resistance/voltage), LED Beam Spread (width from angle, angle from width, uniform-cone average candela from flux), LED Light Bar Power (per metre or per bar rating, quantity) and Excavator Lighting (lumen method with a user-supplied utilisation factor and lamp-count ceiling). The engine is v1.1.0; the earlier photometry and voltage-drop functions keep their names and values.
- `src/engineering-tools.body.html`, `src/engineering-tools.css`, `src/engineering-tools.js` and the rewritten `src/schema.json`: a six-tool page with worked formulas, assumptions, diagnostics and a 10-question FAQ (WebApplication, BreadcrumbList and FAQPage JSON-LD).
- `src/embed.js`, `src/embed.css` and the generated `examples/embed.html`: a self-contained single-tool page for iframe embedding, selected with `?tool=voltage-drop|amp-draw|candela-lux|beam-spread|light-bar-power|excavator`. No external assets or network calls; it posts a `dxz-embed-height` message to the parent and shows a voluntary attribution link to the official page.
- `scripts/build_widget.py`: one reproducible build from `src/` to the preview page, the embed page, the plugin assets, the WordPress raw content and the release ZIP (`--check` reports stale outputs).
- `docs/04-embedding-and-wordpress-plugin.md` (iframe snippet, full tool table, WordPress shortcode, plugin build steps, limits) and `docs/05-six-calculators-and-model-limits.md` (formula derivations, exact values and limits for all six tools).
- Plugin 2.0.0 (`examples/wordpress-engineering-calculators-plugin/`): the page-scoped template now serves six forms and three versioned local assets; a `wp_head` hook prints `data/dataset-schema.json` only on the page with slug `led-light-measurement-database`. The dataset JSON-LD file is added separately when that page is published.
- `tests/engine.test.mjs` (41 engine tests), `tests/test_extended_calculators.py` (59 tests including JS↔Python parity through Node), `tests/test_embed.py` and the rewritten `tests/test_plugin_packaging.py`.
- README sections with the six-tool table, embed snippet, build instructions and the public measurement database link.

### Changed

- WordPress plugin ZIP is now `dxz-engineering-calculators-2.0.0.zip`; the superseded 1.0.0 archive is removed. The standalone preview `examples/wordpress-engineering-tools.html` is now a complete UTF-8 document; WordPress uses only the generated markup block in `data/dxz-engineering-tools.raw.html`.
- The workflow's JavaScript step now runs the new engine tests too. The earlier 0.2.0 marked date is kept in its entry below. No GitHub Actions run is claimed for 2.0.0 in this entry; workflow status is recorded in the GEO recheck report once observed.

### Notes

- The engine is frozen at v1.1.0 for this release. No change to the MIT code licence or the CC BY 4.0 documentation licence; `CITATION.cff` moves to 2.0.0 dated 2026-12-19.
- Engine v1.1.0 details: `widthFromBeamAngle` rejects 0°; light bar input accepts `powerPerMeterW` (or the alias `powerPerMetreW`, not both) and always outputs `powerPerMetreW`; with both `powerW` and `currentA` the voltage drop uses `currentA`; the excitation `conductorPairs` parameter multiplies the loop length and is not a parallel-conductor divider; excavator lamp count uses a ceiling with a 1e-9 floating-point snap; the seven beam/mount diagnostics are `null` unless both beam angle and mounting height are supplied.
- These are engineering estimates with stated models. They are not product specifications, lighting designs, electrical safety advice or compliance statements. No new measured product data is published in this repository; measured public records live in the engineering guide's database.

## Unreleased — 2026-12-19 (documentation maintenance before 2.0.0)

### Changed

- README: added a question-led entry point to the official DXZ Resources hub, laboratory and research pages, plus links to the engineering guide's methods and structured public-report excerpts. Updated the maintenance date to 2026-12-19.

### Notes

- Documentation maintenance only. No change to calculator source code, plugin templates or assets, the formula test cases, release identity or version metadata. No new release or tag is implied.
- The public-record links describe sources for context and follow-up. They do not turn the worked formula examples into measured product data, and no measured-current database is published here.

## 0.2.0 - 2026-12-18

### Added

- Page-scoped WordPress integration under `examples/wordpress-engineering-calculators-plugin/` and matching deployable ZIP. It loads local CSS/JS on page 6465, uses its own template, and renders the schema JSON on that page.
- Repository checks for plugin scope, asset parity with the standalone HTML, browser code without network submission, schema URLs, and safeguards around the template's page content output. These are local checks, not a deployed-site security audit.
- A status note distinguishing the 2026-12-18 browser verification from later maintenance.

### Notes

- The 30 browser interaction checks and four responsive widths were run in an anonymous browser session against the public page; detailed results live in the DXZ GEO recheck report, not in this repository's CI.
- The official Resources hub now links both the existing selector and the new calculator. A real click on the new entry opened the page with the default 0.264 V and 48.99 m results.
- No change to the portable formula scope: the browser integration is a two-conductor, single-circuit, one-way-length model. The library's `conductorPairs` parameter is a separate reference-library option, not a browser input.
- GitHub Actions remains unactivated. Workflow files may be present locally, but the current write credential lacks permission to publish `.github/workflows`. No workflow run is claimed.
- **Status update, 2026-12-19 (Asia/Shanghai):** the `Validate calculators` workflow was published to `main` through the logged-in GitHub web editor after the API write returned HTTP 404. [Run 50423971672](https://github.com/DXZ-Lighting/automotive-lighting-calculators/actions/runs/50423971672) completed with `success` on commit `070456338b4503898924e3957e8e7c9a95ccbb8d`; the job logs report 14 passing Python tests and 6 passing JavaScript tests. The earlier statement above describes the state at release time and is superseded by this update. No scheduled external-link run or Pages deployment is claimed here.
- The release date is the date of the published-site and working-copy verification. Remote commit identity is recorded separately in the DXZ GEO recheck report.

## 0.1.0 - 2026-12-18

### Added

- Throw distance / lux calculator source in JavaScript and Python.
- DC harness voltage drop calculator source in JavaScript and Python.
- Formula derivations for photometry and DC voltage drop.
- Reproducible test cases and unit tests.
- Static-demo example with server-rendered explanatory text.
- MIT code license and CC BY 4.0 documentation/data license.
- `CITATION.cff` for machine-readable citation metadata.
- Standard-library repository validation, Python reference tests, CSV example checks, and Node.js JavaScript tests.

### Notes

- Example intensities and cable cases are formula examples, not product specifications.
- Commercial product selection remains on `https://dxzchina.com/resources/led-work-light-selector/`.
- The README now distinguishes the official page's beam-angle and amp-draw calculators from this repository's separate throw-distance and voltage-drop implementations.
- `data/work-light-test-cases.csv` now uses `expected_current_a` for current examples instead of placing amperes in `expected_distance_m`.
- Corrected the VD-003 voltage-drop example from 0.2586 V (2.155%) to 0.5172 V (4.31%) for the stated two-wire 3 m circuit. The previous value had used only one conductor length.
- GitHub Actions was not yet active on 2026-12-18. At that time the local working copy contained proposed workflow definitions that had not been committed: the write credential used for that attempt could not publish workflow files.
- The validator scripts and tests described above are committed in this repository and were run locally with the results recorded in the DXZ GEO baseline report.
