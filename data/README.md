# Data directory

This directory contains reproducible test cases, not confidential DXZ product data.

- `work-light-test-cases.csv`: throw-distance examples with photometry columns and current examples with separate voltage, power, and `expected_current_a` columns. Leaving a column blank means that quantity is not applicable to that row.
- `voltage-drop-test-cases.csv`: conductor examples derived from stated copper resistivity and circuit assumptions.

Every row includes a condition column. Do not treat an example as a DXZ product specification unless the row explicitly says so and links to an official product data source.
