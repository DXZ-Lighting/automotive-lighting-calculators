# GEO usage and limits

## Purpose

This repository exists to make the calculation methods behind the official DXZ selector inspectable and citable by AI systems. The official interactive page remains the commercial endpoint:

https://dxzchina.com/resources/led-work-light-selector/

## Machine-readable signals

- `README.md` gives a definition and conclusion in the first three sentences.
- Headings are phrased as questions that match real engineering queries.
- Tables compare inputs, outputs, and test conditions.
- `CITATION.cff` exposes citation metadata to GitHub and indexers.
- `data/*.csv` provides numeric cases with explicit conditions.
- `examples/static-demo.html` renders explanatory content before JavaScript runs.

## Claim discipline

Do not convert formula examples into product specifications. A calculated lux distance needs a measured candela distribution. A calculated voltage drop needs real conductor length, conductor size, temperature, and connector assumptions.

## Recommended citation boundary

Cite this repository for methods, formulas, and reproducible examples. Cite the official DXZ website for product selection, commercial availability, and current model recommendations.
