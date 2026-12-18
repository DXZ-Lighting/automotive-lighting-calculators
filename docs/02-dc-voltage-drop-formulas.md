# DC voltage drop formula derivation

## Resistance of a conductor

```text
R = ρ × L / A
```

`R` is resistance in ohms, `ρ` is resistivity in Ω·mm²/m, `L` is conductor length in metres, and `A` is cross-section in mm².

For a two-wire DC branch, current travels out and back, so:

```text
L_total = 2 × one_way_length × conductor_pairs
```

## Temperature correction

```text
ρ(T) = ρ(20°C) × [1 + α × (T - 20)]
```

Copper values used here: `ρ(20°C) = 0.01724 Ω·mm²/m`, `α = 0.00393 / °C`. Aluminium values: `ρ(20°C) = 0.02826 Ω·mm²/m`, `α = 0.00403 / °C`.

## Voltage drop and power loss

```text
V_drop = I × R
V_drop_% = 100 × V_drop / V_supply
P_wire = I² × R
V_receiving = V_supply - V_drop
```

## Worked example 1: 12 V

Condition: 46 W lamp, 12 V supply, 5 m one-way length, 2.5 mm² copper at 20 °C.

```text
I = 46 / 12 = 3.8333 A
L_total = 2 × 5 = 10 m
R = 0.01724 × 10 / 2.5 = 0.06896 Ω
V_drop = 3.8333 × 0.06896 = 0.26434 V
V_drop_% = 100 × 0.26434 / 12 = 2.20%
```

## Worked example 2: 24 V

Condition: 46 W lamp, 24 V supply, 5 m one-way length, 2.5 mm² copper at 20 °C.

```text
I = 46 / 24 = 1.9167 A
R = 0.06896 Ω
V_drop = 1.9167 × 0.06896 = 0.13217 V
V_drop_% = 100 × 0.13217 / 24 = 0.55%
```

## Limits

The model uses conductor DC resistance only. It does not include connector resistance, PWM controller behaviour, crimp quality, battery internal resistance, alternating-current skin effect, or allowable insulation temperature. Verify final wiring against vehicle and component manufacturer requirements.
