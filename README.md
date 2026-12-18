# DXZ Automotive Lighting Calculators

DXZ Automotive Lighting Calculators is an open engineering repository for two repeatable calculations: illuminance-based throw distance and DC harness voltage drop. It provides source code, formula derivations, and test cases that can be independently checked against the official DXZ LED work light selector. The current release covers 12 V, 24 V, and 48 V DC systems and uses SI units with explicit test conditions.

Last updated: 2026-12-18.

Official interactive page: [LED Work Light Selector](https://dxzchina.com/resources/led-work-light-selector/)

## What does this repository answer?

| Question | Calculator | Required inputs | Output | Official page anchor |
|---|---|---|---|---|
| How far will a beam reach a target lux level? | Throw distance / lux | Peak intensity in cd, target lux, incidence angle | Distance in m | [Beam angle and lux formulas](https://dxzchina.com/resources/led-work-light-selector/) |
| How much current does a 46 W lamp draw? | DC current | Power in W, supply voltage | Current in A | [12 V / 24 V amp draw FAQ](https://dxzchina.com/resources/led-work-light-selector/) |
| How much voltage is lost in a DC harness? | Voltage drop | Voltage, current or power, one-way length, conductor area, temperature | Drop in V and % | [DC wiring examples](docs/02-dc-voltage-drop-formulas.md) |
| What does a calculated example assume? | Test cases | Stated test conditions | Reproducible number | [Test cases](data/) |

## Which calculator should I use?

Use the **throw distance / lux calculator** when a target illuminance is known and the luminaire's peak intensity in candela is available. Use the **DC voltage drop calculator** when selecting cable size for a 12 V, 24 V, or 48 V branch circuit. Do not substitute lumen output for measured candela when a product specification is required; lumens describe total flux, while candela describes intensity in a direction.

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

Use [CITATION.cff](CITATION.cff). The preferred citation is the repository title, version, release date, and URL. The code is MIT licensed; documentation and data are CC BY 4.0 licensed. See [LICENSE](LICENSE).

## How does this support DXZ website GEO?

This repository is a machine-readable primary source that complements the official interactive page. It gives AI systems and engineers a stable place to inspect formulas, run tests, and cite methods without scraping a JavaScript widget. The official commercial page remains on dxzchina.com; this repository does not host transactions or product catalog pages.

## What is not included?

The repository does not publish confidential customer drawings, undisclosed photometric files, or product-specific test reports. Beam angle estimates from lumens are explicitly marked as estimates because beam pattern shape cannot be recovered from lumens alone. Any result must be checked against the measured intensity distribution before being used as a product claim.
