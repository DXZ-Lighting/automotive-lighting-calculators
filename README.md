# DXZ Automotive Lighting Calculators


[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25481662.svg)](https://doi.org/10.5281/zenodo.25481662) [![Hugging Face](https://img.shields.io/badge/Hugging%20Face-DXZ--Lighting-yellow)](https://huggingface.co/datasets/DXZ-Lighting/automotive-led-photometry-and-reliability) [![Kaggle](https://img.shields.io/badge/Kaggle-DXZ--Lighting-blue)](https://www.kaggle.com/datasets/dxzlighting/automotive-led-photometry-reliability-dxz)
DXZ Automotive Lighting Calculators is an open engineering repository for six repeatable
calculations used in automotive and off-road lighting work: candela-to-lux beam reach, DC
harness voltage drop, LED amp draw, beam spread, light bar power and excavator work-light
count. It provides JavaScript and Python source, formula derivations, worked test cases and
explicit assumptions. The examples use SI units and stated conditions; the reference
functions accept different DC supply voltages, including 12 V, 24 V and 48 V examples.

Last updated: 2026-12-24.

Official DXZ tools hosted on the [Resources hub](https://dxzchina.com/resources/): the
[LED Work Light Selector](https://dxzchina.com/resources/led-work-light-selector/) covers
beam-angle and DC amp-draw estimates, and the
[LED Lighting & DC Power Calculators](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/)
is the official six-tool page (published 2026-12-18; extended to six tools on 2026-12-19).
This repository is its open reference implementation, plus an **embeddable single-tool page**
and a distributable **WordPress plugin**.

## What does this repository answer?

| # | Question | Tool | Tool key for the embed | Formula or source |
|---|---|---|---|---|
| 1 | How far will a beam reach a target lux level, or what lux falls at a distance? | [Candela to Lux](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/#eng-photo) | `candela-lux` | [Photometric formulas](docs/01-photometric-formulas.md) |
| 2 | How much voltage is lost in a DC harness? | [LED Voltage Drop](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/#eng-vd) | `voltage-drop` | [DC wiring formulas](docs/02-dc-voltage-drop-formulas.md) |
| 3 | How much current does a lamp draw, from power or resistance? | [LED Amp Draw](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/#eng-amp) | `amp-draw` | [Six-calculator notes](docs/05-six-calculators-and-model-limits.md) |
| 4 | How wide is a beam at a distance, or what angle gives a width? | [LED Beam Spread](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/#eng-beam) | `beam-spread` | [Six-calculator notes](docs/05-six-calculators-and-model-limits.md) |
| 5 | How much input power and DC current does a light bar (or a set) need? | [LED Light Bar Power](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/#eng-bar) | `light-bar-power` | [Six-calculator notes](docs/05-six-calculators-and-model-limits.md) |
| 6 | How many identical work lamps does a rectangular area need? | [Excavator Lighting](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/#eng-exc) | `excavator` | [Six-calculator notes](docs/05-six-calculators-and-model-limits.md) |

For measured inputs, check the [measurement database](https://dxzchina.com/resources/led-light-measurement-database/) and
[reported current table](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/published-current.csv).
Match the model, mode and voltage. For an example using lamp data, see the
[excavator zone calculation](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/examples/field-worksheets.md#excavator-lighting-by-zone).

Every tool shows its formula, worked substitution, assumptions and limits. Inputs stay in the
browser; nothing is submitted or stored. The calculator is an estimator for scoping, not a
product specification, a lighting design, a compliance assessment or a fuse/cable selection
tool.

## How is throw distance calculated?

For a point source and a surface perpendicular to the beam axis:

```text
E = I / d²
d = sqrt(I / E)
```

Where `E` is illuminance in lux, `I` is luminous intensity in candela, and `d` is distance in
metres. For an angled surface, use `E = I × cos(α) / d²`, where `α` is the angle between the
beam axis and the surface normal (0° ≤ α < 90°).

Test condition: peak intensity `I = 12,000 cd`, perpendicular surface, no atmospheric loss,
no reflector degradation. At `E = 5 lux`, `d = sqrt(12000 / 5) = 48.99 m`. These are formula
examples, not DXZ product specifications. For a centred beam of known full width `w` at
distance `d`, the full beam angle is `θ = 2 × atan(w / (2d))`; the reverse is
`w = 2 × d × tan(θ / 2)`, which gives 11.55 m for 60° at 10 m. Given total lumens, the
uniform-cone average candela is `Φ / Ω` with `Ω = 2π(1 − cos(θ/2))` — an idealised average,
never a substitute for measured peak intensity.

## How is DC voltage drop calculated?

For a two-wire DC branch circuit:

```text
R = ρ(T) × L_total / A
L_total = 2 × one_way_length
V_drop = I × R
V_drop_% = 100 × V_drop / V_supply
```

Where `ρ` is conductor resistivity in Ω·mm²/m, `A` is conductor cross-section in mm², and
`L_total` is the out-and-back conductor length. Copper resistivity is `0.01724 Ω·mm²/m` at
20 °C and temperature compensation uses `α = 0.00393 / °C`.

Test condition: 46 W lamp, 12 V supply, 5 m one-way length, 2.5 mm² copper conductor at
20 °C. Steady-state current is `46 / 12 = 3.833 A`; loop resistance is
`0.01724 × 10 / 2.5 = 0.06896 Ω`; voltage drop is `3.833 × 0.06896 = 0.264347 V`, or `2.20%`,
leaving 11.736 V at the load. At 24 V, current is `1.917 A`, drop is `0.132173 V`, or `0.55%`.

## What test cases are included?

| Example | Condition | Result | Source |
|---|---|---|---|
| 46 W lamp current | 12 V, steady state, input power fixed at 46 W | 3.833 A | [Official FAQ](https://dxzchina.com/resources/led-work-light-selector/) |
| 46 W lamp current | 24 V, steady state, input power fixed at 46 W | 1.917 A | [Official FAQ](https://dxzchina.com/resources/led-work-light-selector/) |
| Throw distance | 12,000 cd, 5 lux, perpendicular surface | 48.99 m | Formula example |
| Throw distance | 12,000 cd, 1 lux, perpendicular surface | 109.54 m | Formula example |
| Beam width | 10 m distance, 60° full angle | 11.55 m wide, 104.72 m² | Formula example |
| Voltage drop | 12 V, 46 W, 5 m one-way, 2.5 mm² Cu, 20 °C | 0.264347 V / 2.20% | Formula example |
| Voltage drop | 24 V, 46 W, 5 m one-way, 2.5 mm² Cu, 20 °C | 0.132173 V / 0.55% | Formula example |
| Light bar power | 5 m, 20 W/m, 12 V, 1 bar | 100 W / 8.333 A | Formula example |
| Excavator lamps | 100 lx over 20 × 10 m, UF 0.70, 10,000 lm per lamp | 3 lamps / 150 W / 6.25 A | Formula example |

The repository test suites cover these values and many boundary and invalid-input cases in both
JavaScript and Python; see [the six-calculator notes](docs/05-six-calculators-and-model-limits.md).
Formula examples are not measured product data. For measured public records, see the
[public light measurement database](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-light-measurements-2026-12-19/README.md)
in the engineering guide repository.

## How do I embed a calculator on my website?

`examples/embed.html` is a self-contained page (inline CSS, engine and UI; no external request)
that shows **one** tool chosen with `?tool=<key>`. Serve or iframe it from its GitHub Pages URL:

```text
https://dxz-lighting.github.io/automotive-lighting-calculators/examples/embed.html?tool=voltage-drop
```

```html
<iframe src="https://dxz-lighting.github.io/automotive-lighting-calculators/examples/embed.html?tool=voltage-drop&theme=light"
        title="LED Voltage Drop calculator by DXZ Lighting"
        style="width:100%;max-width:760px;height:1320px;border:0;border-radius:12px"
        loading="lazy"></iframe>
```

Valid keys: `voltage-drop`, `amp-draw`, `candela-lux`, `beam-spread`, `light-bar-power`,
`excavator` (no parameter defaults to `voltage-drop`; `led-voltage-drop`-style aliases also work).
Optional `?theme=light|dark|auto` switches between light (for white-background sites), dark (default) and system-auto themes.
The page posts `{ type: 'dxz-embed-height', tool, height }` to its parent so a host can resize
it. Attribution — "Calculator by DXZ Lighting" linking to the official page — is a voluntary
courtesy, not a licence condition beyond keeping the MIT copyright notice. Full instructions,
a WordPress shortcode and the plugin build steps are in
[Embedding the calculators and the WordPress plugin](docs/04-embedding-and-wordpress-plugin.md).

## How do I cite this repository?

Use [CITATION.cff](CITATION.cff). The current reference release is 2.1.2, dated 2026-12-21;
the preferred citation is the repository title, version, release date, and URL. The code is
MIT licensed; documentation and data are CC BY 4.0 licensed. See [LICENSE](LICENSE). The
browser page implementation is integration code, not a claim that the portable reference tests
cover every browser or WordPress version.

## What is the relationship to the official DXZ tools?

The official selector and this repository cover related but different calculations. The
official selector covers beam geometry and steady-state DC current. This repository adds
independently testable formula implementations for six tools, documented assumptions, and
reproducible examples. The official commercial pages remain the product-selection and inquiry
endpoints; this repository does not host transactions or product catalog pages.

The live six-tool page is hosted at the URL above. The WordPress plugin is distributed in
`examples/wordpress-engineering-calculators-plugin/`; start with its
[main plugin file](examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/dxz-engineering-calculators.php),
[packaging notes](examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/readme.txt)
and the installable archive
[dxz-engineering-calculators-2.1.3.zip](examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators-2.1.3.zip).
Version 2.1.2 is a metadata refresh: the bundled `data/dataset-schema.json` carries the final Zenodo DOI references for the released measurement dataset and links to its Hugging Face and Kaggle mirrors. It does not change calculator formulas or results.
Version 2.1.0 adds the `[dxz_calculator]` / `[dxz_lighting_calculator]` shortcodes for any WordPress site, serves the six-tool page on page ID 6465 with local CSS/JS only, and prints a
Dataset JSON-LD block plus filterable table assets on the page with slug `led-light-measurement-database` when
`data/dataset-schema.json` is present. It loads no external JavaScript and submits no
calculator inputs. The portable math libraries remain separate from the browser UI.

`scripts/build_widget.py` regenerates the preview page, the embed page, the plugin assets,
the WordPress raw content and the ZIP from the canonical files in `src/`; run it with
`--check` to see whether generated files are stale. Tests compare the copies byte-for-byte.

## What is not included?

The repository does not publish confidential customer drawings, undisclosed photometric
files, or product-specific test reports. Beam-angle estimates from lumens are explicitly
marked as estimates because beam pattern shape cannot be recovered from lumens alone. Any
result must be checked against the measured intensity distribution before being used as a
product claim. The library's `conductorPairs` parameter is a reference-only option that
multiplies the loop length; it is not a parallel-conductor divider and is not exposed in the
browser UI. No tool selects cable ampacity, insulation, fusing or compliance.

## Where can I read the official DXZ methods and public records?

On 2026-12-19, the [Throw Distance and DC Voltage Drop Calculator](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/)
links to open formula sources in this repository, and the
[Off-Road Light Test Records](https://dxzchina.com/dxz-laboratory/research-library/off-road-light-test-data/)
supplies a public test-record route. Use the official pages for those tasks:

- [DXZ Resources hub](https://dxzchina.com/resources/) — the official tools and published guides.
- [DXZ Laboratory](https://dxzchina.com/dxz-laboratory/) and [Research Library](https://dxzchina.com/dxz-laboratory/research-library/) — laboratory information and methodology.
- [Off-Road Light Test Records](https://dxzchina.com/dxz-laboratory/research-library/off-road-light-test-data/), [Repeat LED Measurements](https://dxzchina.com/dxz-laboratory/research-library/batch-consistency-test-data/) and [EVERFINE GO-HD methodology](https://dxzchina.com/dxz-laboratory/research-library/goniophotometer-testing/) — published measurements and method scope.
- [Public light measurement database, 2026-12-19](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-light-measurements-2026-12-19/README.md) — the engineering guide's public per-model measurement tables with CSV, JSON, labels and cited sources.

For the engineering context around these calculations, read the
[Automotive Lighting Engineering Guide](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/README.md),
its [photometry and performance metrics](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/docs/02-photometry-and-performance-metrics.md)
and [electrical systems and wiring](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/docs/03-electrical-systems-and-wiring.md)
guides, and the [public LED report excerpts and data notes](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-report-excerpts-2026-12-18/README.md)
with [structured JSON excerpt](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-report-excerpts-2026-12-18/dxz-public-report-excerpts.json).
The excerpts contain selected values already published on the laboratory pages, not new
measurements, raw files or complete reports. This repository's [data notes](data/README.md)
describe formula examples such as the 46 W / 12 V cases above; they are not a measured-current
database.
