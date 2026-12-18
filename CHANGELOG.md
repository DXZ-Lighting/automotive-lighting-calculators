# Changelog

All notable changes to this repository are documented here.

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
- GitHub Actions is not yet active. The local working copy contains proposed workflow definitions, but they have not been committed: the current write credential cannot publish workflow files.
- The validator scripts and tests described above are committed in this repository and were run locally with the results recorded in the DXZ GEO baseline report.
