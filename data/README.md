# Data directory

This directory contains reproducible formula test cases, not confidential DXZ product data and
not measured product records.

- `work-light-test-cases.csv`: throw-distance examples with photometry columns and current
  examples with separate voltage, power, and `expected_current_a` columns. Leaving a column
  blank means that quantity is not applicable to that row. The throw-distance and current
  formulas are unchanged in version 2.0.0; they are tools 1 and 3 of the six-tool page.
- `voltage-drop-test-cases.csv`: conductor examples derived from stated copper resistivity and
  circuit assumptions (tool 2).

The worked defaults for the other tools (beam spread, light bar power, excavator lamp count)
are in `tests/engine.test.mjs`, `tests/test_extended_calculators.py` and the formulas in
`docs/05-six-calculators-and-model-limits.md`. Every row in these CSV files is a formula
example with stated conditions. Do not treat an example as a DXZ product specification unless
the row explicitly says so and links to an official product data source.

For per-model measured records, with source URLs, dates and evidence labels, see the public
light measurement database in the engineering guide repository:
<https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-light-measurements-2026-12-19/README.md>.
That database is separate from the formula examples here, and its evidence labels (reported
measurement, source-derived value, catalog/theoretical value) apply only there.
