# Photometric formula derivation

## Definition

Illuminance `E` at a surface is luminous flux per unit area. Luminous intensity `I` is flux per unit solid angle. For a small source whose intensity is constant over the considered solid angle, illuminance on a plane perpendicular to the ray follows the inverse-square law.

## Inverse-square law

```text
E = I / d²
```

`E` is lux, `I` is candela, and `d` is metres. Rearranging:

```text
d = sqrt(I / E)
```

## Incidence angle

If the surface normal is not aligned with the beam axis, projected area increases by `1 / cos(α)`:

```text
E = I × cos(α) / d²
d = sqrt(I × cos(α) / E)
```

`α` is the angle between the beam axis and the surface normal. When `α >= 90°`, the model returns zero illuminance because the surface is edge-on or facing away.

## Beam angle from width

For a centered beam with full width `w` at distance `d`:

```text
tan(θ / 2) = (w / 2) / d
θ = 2 × atan(w / (2d))
```

Use the same length unit for `w` and `d`. This formula assumes a symmetric centered beam and does not describe asymmetry, cutoff sharpness, or hot spots.

## Lumen-to-candela estimate

For a uniform cone with full angle `θ` and total flux `Φ` in lumens:

```text
Ω = 2π(1 - cos(θ / 2))
I_avg = Φ / Ω
```

This is an average-intensity estimate only. It must not replace measured peak intensity from a goniophotometer when making a product throw-distance claim.

## Worked example

Given `I = 12,000 cd`, `E = 5 lux`, `α = 0°`:

```text
d = sqrt(12000 / 5) = sqrt(2400) = 48.9898 m ≈ 49.0 m
```

Test condition: point-source approximation, perpendicular surface, no atmospheric loss, no lens or reflector degradation. This is a formula example, not a DXZ product specification.
