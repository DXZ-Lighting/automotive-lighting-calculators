# GEO usage and limits

## Purpose

This repository exists to make engineering calculations inspectable and citable, with explicit limits on what each model can show. The official DXZ selector remains the commercial endpoint:

https://dxzchina.com/resources/led-work-light-selector/

At baseline on 2026-12-18, the official selector includes beam-angle and steady-state DC amp-draw calculators. The throw-distance and DC harness voltage-drop calculators in this repository were not live official widgets on that page. Footer or organization links do not establish that a tool is deployed. Verify the current official page before describing these tools as available there.

## Machine-readable signals

- `README.md` defines each calculation, its outputs, and its assumptions.
- Headings are phrased as questions that match real engineering queries.
- Tables compare inputs, outputs, and test conditions.
- `CITATION.cff` exposes citation metadata to GitHub and indexers.
- `data/*.csv` provides numeric cases with explicit conditions.
- `examples/static-demo.html` renders explanatory content before JavaScript runs.

## Claim discipline

Do not convert formula examples into product specifications. A calculated lux distance needs a measured candela distribution. A calculated voltage drop needs real conductor length, conductor size, temperature, and connector assumptions.

## Recommended citation boundary

Cite this repository for its own methods, formulas, and reproducible examples. Cite the official DXZ website for product selection, commercial availability, current model recommendations, and features actually published there.
