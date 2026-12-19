# GEO usage and limits

## Purpose

This repository exists to make engineering calculations inspectable and citable, with explicit limits on what each model can show. The official DXZ selector remains the commercial endpoint:

https://dxzchina.com/resources/led-work-light-selector/

As verified on 2026-12-18, the official selector includes beam-angle and steady-state DC amp-draw calculators. The separately published [Throw Distance & DC Voltage Drop Calculator](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/) is linked from the [Resources hub](https://dxzchina.com/resources/) and was usable anonymously. Its browser implementation is the page-scoped plugin in this repository, not the Node/Python library. Verify the current official page before describing either tool as available; an organization or footer link alone does not establish availability.

## Published page acceptance

- Page 6465 was published on 2026-12-18 at 18:54 CST. Anonymous HTML had one H1, a self-canonical URL, robots `index, follow`, both forms and two JSON-LD blocks. The second block contains WebApplication, BreadcrumbList and FAQPage entries matching the source `schema.json`.
- The thirty interaction checks covered default outputs, changed inputs, invalid values, independent reset, mode switching, keyboard submit and alert visibility. Four viewport widths (1440, 768, 390, 360 px) showed no document-level horizontal overflow. These checks are not a complete WCAG audit or a browser compatibility matrix.
- The served plugin CSS and JS matched the packaged local files, and the published WordPress raw content matched the generated block markup. The plugin uses only same-site assets and its JS has no fetch, XHR or beacon submission.

## Maintenance and verification boundary

The plugin is deliberately scoped: page 6465 gets a dedicated template, enqueued local assets and schema, and the page with slug `led-light-measurement-database` gets only a Dataset JSON-LD block from `data/dataset-schema.json`. Other pages are unchanged by this integration. A future editor should change the canonical sources in `src/` and run `scripts/build_widget.py` rather than editing only one generated copy; the repository tests check that the preview, embed page, plugin assets, raw content and ZIP remain aligned. Do not enable PHP execution in page content to work around filtering. Any future template change should preserve `the_title()` as the sole page H1 and continue escaping page data.

Version 2.0.0 of the page was published on 2026-12-19; the repository ships the code, while the deployed-state check is recorded in the GEO recheck report rather than asserted here from source alone.

These repository tests are local safeguards. Deployed-site verification is necessary after a future WordPress or plugin change. Do not infer current availability, analytics or indexing from this source repository alone.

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
