# Six calculators: formulas, defaults, limits and how to read the numbers

This note documents the JavaScript engine (`src/engine.js`, `window.DXZCalc`, UMD, dependency-free) and its Python mirror (`src/calculators.py`) that back the six forms of the embedded calculator. It states what each model computes, its defaults, and what it deliberately does **not** decide. Every number is a deterministic first-order estimate under the assumptions listed with the result; it is not a lighting design, a compliance assessment, or a guarantee of installed performance.

Units are SI throughout (m, lx, cd, lm, V, A, W, Ω, °C, mm², sr), except angles in degrees. The library validates inputs and throws `RangeError`/`TypeError` (JavaScript) or `ValueError` (Python) instead of returning `NaN` or a silently wrong value. In Python, `None` for an optional keyword means "not supplied"; in JavaScript the equivalent is `undefined`.

## 1. Throw distance and illuminance (`photometry`)

```text
E = I × cos(incidence) / d²                     luxAtDistance(intensityCd, distanceM, incidenceDeg = 0)
d = √(I × cos(incidence) / targetLux)            distanceForLux(intensityCd, targetLux, incidenceDeg = 0)
I = E × d² / cos(incidence)                      luxToIntensity(lux, distanceM, incidenceDeg = 0)
```

- `incidenceDeg` is the angle between the beam axis and the receiving-plane normal; it must be in `[0, 90)`. `0` is a perpendicular plane; `90` and above are rejected because the cosine is zero and the equations become singular.
- Point source, free-space inverse-square law, flat receiving plane, no atmospheric or optical loss, no glare or veiling reflections.
- `I` is the intensity **at the target**, not a lamp's rated peak or average intensity. A real beam's on-axis intensity and its angular profile are not modelled.
- Worked values: `distanceForLux(12000, 5) = 48.9898 m`; `luxAtDistance(1000, 10, 60°) = 5 lx`; `luxToIntensity(50, 4) = 800 cd`.

## 2. DC harness voltage drop (`electrical.voltageDrop`, `minimumAreaForDrop`, `resistivityAtTemperature`)

```text
ρ(T)      = ρ(20 °C) × [1 + α × (T − 20)]
ρ(20 °C)  : copper 0.01724 Ω·mm²/m, α = 0.00393 /°C
            aluminium 0.02826 Ω·mm²/m, α = 0.00403 /°C
L_total   = 2 × oneWayLengthM × conductorPairs
R         = ρ(T) × L_total / areaMm2
I         = powerW / voltage            (or the supplied currentA; currentA wins when both are given)
V_drop    = I × R
V_drop_%  = 100 × V_drop / voltage
P_wire    = I² × R
V_recv    = voltage − V_drop
```

- Defaults: `material = "copper"` (case-insensitive), `temperatureC = 20`, `conductorPairs = 1`. The form limits the entered conductor temperature to −40 °C to 125 °C; the function itself accepts any finite temperature and only rejects non-finite values, so a temperature far outside a physically meaningful range (where `1 + α(T − 20)` approaches or passes zero) can return a non-physical resistivity. Stay within a real conductor's operating range.
- Supply exactly one of `powerW` (load input power) or `currentA`; if `currentA` is supplied it takes precedence over `powerW`. `currentA` is the steady DC current, not a measured inrush or PWM-average.
- `conductorPairs` follows the existing repository model: it multiplies the total loop length (`L_total = 2 × length × pairs`), so 2 pairs double the modelled loop resistance and drop. It is **not** a parallel-conductor divider; do not describe it as "two parallel pairs halve the drop".
- `minimumAreaForDrop` inverts the same model: required area `A = I × ρ(T) × (2 × oneWayLengthM × conductorPairs) / ((maxDropPercent/100) × voltage)`, using the same power/current precedence (`currentA` takes precedence over `powerW`); the returned area reproduces the requested maximum percentage in the same formula. It returns a computed cross-section only; it does not round up to a standard conductor size, check ampacity or select a cable.
- 12 V vs 24 V with the same 46 W load, 5 m one-way, 2.5 mm² copper, 20 °C, one pair: 12 V gives 3.8333 A, 0.26435 V, 2.2029 %, 11.7357 V at the load; 24 V halves the current to 1.9167 A and the drop to 0.13217 V (0.5507 %), leaving 23.8678 V. Doubling the supply voltage halves the current and the absolute drop; the percentage drop falls by roughly a factor of four (same load power, same conductor). That is the reason 24 V harnesses are common on larger vehicles. The 0.264 V / 2.20 % rounded figures are the ones shown on the published page; the exact double-precision values are 0.2643466666666667 V and 2.202888888888889 %.
- Not modelled: connector, crimp, fuse and contact resistance; PWM/controller behaviour; battery internal resistance; AC skin effect; insulation temperature rating or ampacity; any regulatory maximum drop. Compare the result with the vehicle or component maker's requirements before selecting a conductor. The model only describes the resistive drop of the copper/aluminium conductor itself.

## 3. Steady-state DC amp draw (`electrical.ampDraw`, `currentFromResistance`, `resistanceCurrent`, `wattsFromAmps`)

```text
I = P / V                 ampDraw({ voltage, powerW })
I = V / R                 ampDraw({ voltage, resistanceOhm })
I = V / R, P = V × I
```

- Supply exactly one of `powerW` or `resistanceOhm` with `voltage`; giving both or neither is rejected. Result object is `{ voltage, powerW, currentA }`.
- `wattsFromAmps(currentA, voltage)` returns `I × V`; `currentFromResistance(voltage, resistanceOhm)` returns `V / R`.
- These are Ohm's-law / steady-state values for a DC resistive load. LED drivers, motor inrush, cold-filament surges and constant-current behaviour are not included; choose fuses and wire for the actual product's rated and surge currents. Examples: 46 W at 12 V → 3.8333 A, at 24 V → 1.9167 A, at 48 V → 0.9583 A.

## 4. LED beam spread (`beam`)

```text
W = 2 × d × tan(θ / 2)             widthFromBeamAngle(distanceM, beamAngleDeg)
θ = 2 × atan(W / (2 × d))          beamAngleFromWidth(distanceM, widthM)     [degrees]
radiusM            = d × tan(θ / 2)
areaM2             = π × radiusM²
solidAngleSr       = 2π × (1 − cos(θ / 2))
averageCandelaCd   = Φ_v / solidAngleSr     averageCandelaFromLumens(lumens, beamAngleDeg)
```

- `θ` is the **full** included beam angle. It must be strictly between 0° and 180° (`widthFromBeamAngle` and `beamSpread` reject 0 and ≥180; `beamAngleFromWidth` accepts any positive width at a positive distance and yields an angle below 180°).
- `beamSpread(distanceM, beamAngleDeg)` (alias `beamGeometry`) returns `{ distanceM, beamAngleDeg, widthM, radiusM, areaM2, solidAngleSr }`. `beamAngleFromWidth(10, 2) = 11.4212°`; `widthFromBeamAngle(10, 60°) = 11.5470 m`; at 60°, `radiusM = 5.7735 m`, `areaM2 = 104.7198 m²`, `solidAngleSr = 0.841787 sr`.
- The cone is a uniform circular cone with a flat circular footprint at one distance. Real optics have hot spots, soft edges, cutoff, spill and asymmetric profiles; the geometric cone is not an intensity distribution and says nothing about uniformity.
- `averageCandelaFromLumens` is the uniform-cone average intensity `Φ_v / Ω`. It is not the measured peak/axis cd and should not be substituted for one. As the cone widens toward a hemisphere (θ → 180°) the average tends to `Φ_v / (2π)`.

## 5. LED light bar power (`lightBar.lightBarPower`)

```text
per-bar mode:  powerPerBarW   = powerPerMeterW × lengthM        (powerPerMetreW accepted as input alias)
rated mode:    powerPerBarW   = totalPowerW                     (rated input power of ONE bar)
both modes:    powerPerMetreW = powerPerBarW / lengthM
               totalPowerW    = powerPerBarW × quantity         (aggregate of all bars)
               currentA       = totalPowerW / voltage
```

- Required: `lengthM` (one bar), `voltage`, and exactly one of `powerPerMeterW` / `powerPerMetreW` (W/m of one bar) or `totalPowerW` (W for one bar). Supplying both modes, or neither, is rejected. `quantity` defaults to 1 and must be a positive integer; the aggregate `totalPowerW` is for all `quantity` bars.
- Output keys: `lengthM, quantity, voltage, powerPerBarW, powerPerMetreW, totalPowerW, currentA, assumptions, warnings`. Note the output key is `powerPerMetreW`; the American input name is `powerPerMeterW`.
- Values are nominal rated input power. Light output efficacy, driver efficiency, inrush, constant-current behaviour, dimming/PWM, voltage drop along the bar, fusing and temperature derating are **not** modelled; confirm the draw on the actual bar, driver and supply. Example: 5 m, 12 V, 20 W/m, 2 bars → 100 W per bar, 200 W total, 16.6667 A.

## 6. Excavator / working-area lamp count (`excavator.excavatorLighting`)

Scoping estimate from the utilisation-factor lumen method:

```text
areaM2          = areaLengthM × areaWidthM
requiredLumens  = areaM2 × targetLux / utilizationFactor
lampsRequired   = max(1, ceil(requiredLumens / lampLumens))
installedLumens = lampsRequired × lampLumens
totalPowerW     = lampsRequired × lampDrawW
currentA        = totalPowerW / voltage
```

- Required: `targetLux`, `areaLengthM`, `areaWidthM`, `lampLumens`, `lampDrawW`, `voltage` (all > 0). `utilizationFactor` defaults to `0.7` and must lie in `(0, 1]`.
- `lampsRequired` is chosen **only** by the lumen method above. `max(1, …)` means a very small area still returns one lamp. Before taking the ceiling, `ceilCount` / `_ceil_count` snaps a quotient that lies within a relative `1e-9` of an integer to that integer, so an exact-arithmetic boundary whose double-precision value lands at e.g. `6.000000000000001` (200 m² × 210 lx ÷ 0.7 = 60,000 lm ÷ 10,000 lm per lamp) returns 6 lamps instead of an off-by-one 7. A quotient genuinely above the boundary (e.g. required flux 60,000.001 lm → 6.0000001 lm per lamp) still returns the next integer, 7. This snapping is an implementation tolerance for binary floating-point, not a design allowance.
- Optional **diagnostics** (supply both `beamAngleDeg` and `mountingHeightM`, or neither; supplying only one is rejected). When supplied:

```text
coverageRadiusM    = mountingHeightM × tan(beamAngleDeg / 2)
coverageDiameterM  = 2 × coverageRadiusM
coverageAreaM2     = π × coverageRadiusM²
averageCandelaCd   = lampLumens / (2π × (1 − cos(beamAngleDeg / 2)))
estimatedAxisLuxLx = averageCandelaCd / mountingHeightM²
```

  `beamAngleDeg` must be in `(0, 180)`, `mountingHeightM` > 0. When omitted, the seven diagnostic fields (`beamAngleDeg, mountingHeightM, coverageDiameterM, coverageRadiusM, coverageAreaM2, averageCandelaCd, estimatedAxisLuxLx`) are `null` and the lumen-method result is unchanged.
- The optional diagnostics are **not** used to choose lamps, layout or spacing, and the coverage area is **not** compared with the working area. They describe a symmetric point-source cone directly below a lamp; they do not represent real beam profiles, overlap, uniformity, glare, shadows or obstruction. A layout that "fits" the coverage circle is not thereby adequate, and one that does not fit is not thereby rejected; the diagnostics never change `lampsRequired`.
- Default example: `{targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 0.7, beamAngleDeg: 60, mountingHeightM: 6}` → area 200 m², required 28571.43 lm, **3 lamps**, 30000 lm installed, 150 W total, 6.25 A at 24 V, coverage diameter 6.928 m, radius 3.464 m, area 37.70 m², average candela 11879.49 cd, estimated axis illuminance 329.99 lx.

### UF disclaimer (read before quoting a lamp count)

The utilisation factor is a single user-entered allowance for the fraction of lamp flux that reaches the working plane as useful illuminance. It lumps together luminaire efficiency, beam shape, mounting height, surface reflectances, geometry, dirt depreciation and maintenance. It is **not** derived from a photometric file, a room index or a standard; the value 0.7 is a commonly used default allowance, not a design recommendation for any particular machine, canopy or task. The lumen method assumes a regular layout, closed room-like surfaces and maintenance conditions unlike most open excavator or work-area lighting. Therefore:

- Treat `lampsRequired` as an early scoping quantity only. It is not a lighting design, a layout, a uniformity calculation, an energy audit or a compliance assessment.
- It does not verify the illuminance at any specific point, the uniformity ratio, glare, colour rendering, shadows, stroboscopic effects or obtrusive light.
- Only a layout with the actual luminaires' photometric data (or measurement) can show whether the target is met; at minimum confirm the result with the lamp supplier and site measurement.
- Power and current follow only from `lampsRequired × lampDrawW / voltage`; harness voltage drop, driver losses, inrush and fusing must be checked separately (see sections 2 and 3).

## Cross-cutting limits and implementation notes

- **Scope.** These are deterministic first-order calculators for education and early scoping. They contain no databases, measured performance data, optimisation or regulatory rules. A result is valid only within the assumptions printed with its function and returned `assumptions`/`warnings`.
- **Rounding.** Displayed figures are rounded by the browser UI; the functions return full IEEE-754 doubles and Python `float`s. Compare with tolerances, not exact text. Differences between JavaScript and Python results are at the 1e-12 relative level or below, within normal double rounding.
- **Input validation.** Non-finite, non-positive or out-of-domain values throw. In JavaScript `TypeError` is used for structural errors (missing options object, both/neither of two mutually exclusive modes) and `RangeError` for invalid numeric values, including a supplied `null`; Python raises `ValueError` and treats `None` as "not supplied". Only this idiom differs; the valid-domain results are parity-tested against each other through Node.
- **No guarantee of compliance.** Nothing here certifies a vehicle, machine, harness or lighting installation against any standard or regulation. Verify final wiring, fusing, lamp count and optical performance against the applicable manufacturer requirements, standards and a qualified person's design.
- **API layout.** `window.DXZCalc` (also `globalThis.DXZCalc` and CommonJS/AMD) exposes the namespaces `photometry`, `beam`, `electrical`, `lightBar`, `excavator` and the same functions as flat aliases, e.g. `DXZCalc.luxAtDistance` and `DXZCalc.photometry.luxAtDistance`, `DXZCalc.voltageDrop` and `DXZCalc.electrical.voltageDrop`, `DXZCalc.excavatorLighting` and `DXZCalc.excavator.excavatorLighting`. The object is frozen. Version 1.1.0. The Python mirror in `src/calculators.py` provides the same calculations with snake_case names.
