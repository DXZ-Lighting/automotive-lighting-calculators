# DXZ Automotive Lighting Calculators

DXZ Automotive Lighting Calculators is an open engineering repository for two repeatable calculations: illuminance-based throw distance and DC harness voltage drop. It provides source code, formula derivations, and test cases with explicit assumptions. The examples use SI units and stated conditions; the reference functions accept different DC supply voltages, including the 12 V, 24 V and 48 V examples. The browser tool models a single two-wire circuit over a stated one-way length.

Last updated: 2026-12-19.

Official DXZ tools hosted on the [Resources hub](https://dxzchina.com/resources/): the [LED Work Light Selector](https://dxzchina.com/resources/led-work-light-selector/) covers beam-angle and DC amp-draw estimates. The separate [Throw Distance & DC Voltage Drop Calculator](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/) went live on 2026-12-18 (published 18:54 CST, checked anonymously in a browser). This repository is its open reference implementation. The browser tool is page-scoped WordPress integration code; the Node/Python libraries remain portable reference calculations, not the browser code itself.

Verified on 2026-12-18: the public page shows both forms and returns 48.99 m for the default throw-distance example (12,000 cd, 5 lx, 0°) and 0.264 V / 2.20% for the default drop example (12 V, 46 W, 5 m one-way, 2.5 mm² copper, 20 °C). Thirty real-browser interaction checks passed; 1440, 768, 390 and 360 px layouts had no document-level horizontal overflow. This is a verification record, not a warranty of calculations for every installation.

## What does this repository answer?

| Question | Calculator | Required inputs | Output | Formula or source |
|---|---|---|---|---|
| How far will a beam reach a target lux level? | Throw distance / lux | Peak intensity in cd, target lux, incidence angle | Distance in m | [Formula derivation](docs/01-photometric-formulas.md) |
| How much current does a 46 W lamp draw? | DC current | Power in W, supply voltage | Current in A | [This repository's test cases](data/work-light-test-cases.csv) |
| How much voltage is lost in a DC harness? | Voltage drop | Voltage, current or power, one-way length, conductor area, temperature | Drop in V and % | [DC wiring formulas](docs/02-dc-voltage-drop-formulas.md) |
| What does a calculated example assume? | Test cases | Stated test conditions | Reproducible number | [Test cases](data/) |

The public calculator is linked from the Resources hub. Its displayed single H1, canonical URL, robots meta, two form controls after rendering and WebApplication/FAQPage structured data were checked on the published page. The theme's second KSES filtering pass was bypassed only for this page by an isolated plugin template and versioned local assets. No theme or shared-override plugin PHP was changed.

## Which calculator should I use?

Use the **throw distance / lux calculator** when a target illuminance is known and the luminaire's peak intensity in candela is available. Use the **DC voltage drop calculator** when estimating resistive drop for a proposed two-wire DC branch circuit (for example, one operating at 12 V, 24 V or 48 V). The browser tool does not decide conductor ampacity, insulation suitability, fusing or compliance. Do not substitute lumen output for measured candela when a product specification is required; lumens describe total flux, while candela describes intensity in a direction.

## How is throw distance calculated?

For a point source and a surface perpendicular to the beam axis:

```text
E = I / d²
d = sqrt(I / E)
```

Where `E` is illuminance in lux, `I` is luminous intensity in candela, and `d` is distance in metres. For an angled surface, use `E = I × cos(α) / d²`, where `α` is the angle between the beam axis and the surface normal.

Test condition: peak intensity `I = 12,000 cd`, perpendicular surface, no atmospheric loss, no reflector degradation. At `E = 1 lux`, `d = sqrt(12000 / 1) = 109.5 m`. At `E = 5 lux`, `d = sqrt(12000 / 5) = 49.0 m`. These are formula examples, not DXZ product specifications.

For a centered beam of known full width `w` at distance `d`, the horizontal beam angle is `θ = 2 × atan(w / (2d))`. Use the same unit for `w` and `d`. This matches the official selector FAQ.

## How is DC voltage drop calculated?

For a two-wire DC branch circuit:

```text
R = ρ(T) × L_total / A
L_total = 2 × one_way_length
V_drop = I × R
V_drop_% = 100 × V_drop / V_supply
```

Where `ρ` is conductor resistivity in Ω·mm²/m, `A` is conductor cross-section in mm², and `L_total` is the out-and-back conductor length. Copper resistivity is `0.01724 Ω·mm²/m` at 20 °C and temperature compensation uses `α = 0.00393 / °C`.

Test condition: 46 W lamp, 12 V supply, 5 m one-way length, 2.5 mm² copper conductor at 20 °C. Steady-state current is `46 / 12 = 3.83 A`; loop resistance is `0.01724 × 10 / 2.5 = 0.06896 Ω`; voltage drop is `3.83 × 0.06896 = 0.264 V`, or `2.20%`. At 24 V, current is `1.92 A`, drop is `0.132 V`, or `0.55%`.

## What test cases are included?

| Example | Condition | Result | Source |
|---|---|---|---|
| 46 W lamp current | 12 V, steady state, input power fixed at 46 W | 3.83 A | [Official FAQ](https://dxzchina.com/resources/led-work-light-selector/) |
| 46 W lamp current | 24 V, steady state, input power fixed at 46 W | 1.92 A | [Official FAQ](https://dxzchina.com/resources/led-work-light-selector/) |
| Throw distance | 12,000 cd, 1 lux, perpendicular surface | 109.5 m | Formula example |
| Throw distance | 12,000 cd, 5 lux, perpendicular surface | 49.0 m | Formula example |
| Voltage drop | 12 V, 46 W, 5 m one-way, 2.5 mm² Cu, 20 °C | 0.264 V / 2.20% | Formula example |
| Voltage drop | 24 V, 46 W, 5 m one-way, 2.5 mm² Cu, 20 °C | 0.132 V / 0.55% | Formula example |

## How do I cite this repository?

Use [CITATION.cff](CITATION.cff). The current reference release is 0.2.0; the preferred citation is the repository title, version, release date, and URL. The code is MIT licensed; documentation and data are CC BY 4.0 licensed. See [LICENSE](LICENSE). The browser page implementation is integration code, not a claim that the portable reference tests cover a browser or a particular WordPress version.

## What is the relationship to the official DXZ tools?

The official selector and this repository cover related but different calculations. The official selector covers beam geometry and steady-state DC current. This repository adds independently testable formula implementations for throw distance and harness voltage drop, documented assumptions, and reproducible examples. The official commercial pages remain the product-selection and inquiry endpoints; this repository does not host transactions or product catalog pages.

The live tools are hosted at the URLs above. The plugin is distributed in `examples/wordpress-engineering-calculators-plugin/`; start with its [main plugin file](examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/dxz-engineering-calculators.php) and [packaging notes](examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/readme.txt). It only affects page ID 6465, loads no external JavaScript, and submits no calculator inputs. Its portable math libraries are separate from the browser UI implementation.

## What is not included?

The repository does not publish confidential customer drawings, undisclosed photometric files, or product-specific test reports. Beam angle estimates from lumens are explicitly marked as estimates because beam pattern shape cannot be recovered from lumens alone. Any result must be checked against the measured intensity distribution before being used as a product claim.

## Where can I read the official DXZ methods and public records?

On 2026-12-19, [Throw Distance and DC Voltage Drop Calculator](https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/) links to open formula sources in this repository, and [Off-Road Light Test Records](https://dxzchina.com/dxz-laboratory/research-library/off-road-light-test-data/) supplies a public test-record route. Use the official pages for those tasks:

- [DXZ Resources hub](https://dxzchina.com/resources/) — the official tools and published guides.
- [DXZ Laboratory](https://dxzchina.com/dxz-laboratory/) and [Research Library](https://dxzchina.com/dxz-laboratory/research-library/) — laboratory information and methodology.
- [Off-Road Light Test Records](https://dxzchina.com/dxz-laboratory/research-library/off-road-light-test-data/), [Repeat LED Measurements](https://dxzchina.com/dxz-laboratory/research-library/batch-consistency-test-data/) and [EVERFINE GO-HD methodology](https://dxzchina.com/dxz-laboratory/research-library/goniophotometer-testing/) — published measurements and method scope.

For the engineering context around these calculations, read the [Automotive Lighting Engineering Guide](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/README.md), its [photometry and performance metrics](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/docs/02-photometry-and-performance-metrics.md) and [electrical systems and wiring](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/docs/03-electrical-systems-and-wiring.md) guides, and the [public LED report excerpts and data notes](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-report-excerpts-2026-12-18/README.md) with [structured JSON excerpt](https://github.com/DXZ-Lighting/automotive-lighting-engineering-guide/blob/main/data/public-report-excerpts-2026-12-18/dxz-public-report-excerpts.json). The excerpts contain selected values already published on the laboratory pages, not new measurements, raw files or complete reports. This repository's [test-case notes](data/README.md) describe formula examples such as the 46 W / 12 V cases above; they are not a measured-current database.
