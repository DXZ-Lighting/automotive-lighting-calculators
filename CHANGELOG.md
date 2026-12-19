# Changelog

All notable changes to this repository are documented here.

## Unreleased — 2026-12-19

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
