#!/usr/bin/env python3
"""Reference implementation for DXZ automotive lighting calculators."""

from __future__ import annotations

import argparse
import math


def lux_at_distance(intensity_cd: float, distance_m: float, incidence_deg: float = 0.0) -> float:
    if intensity_cd <= 0 or distance_m <= 0:
        raise ValueError("intensity_cd and distance_m must be positive")
    if incidence_deg < 0 or incidence_deg >= 90:
        raise ValueError("incidence_deg must be in [0, 90)")
    return intensity_cd * math.cos(math.radians(incidence_deg)) / (distance_m**2)


def distance_for_lux(intensity_cd: float, target_lux: float, incidence_deg: float = 0.0) -> float:
    if intensity_cd <= 0 or target_lux <= 0:
        raise ValueError("intensity_cd and target_lux must be positive")
    if incidence_deg < 0 or incidence_deg >= 90:
        raise ValueError("incidence_deg must be in [0, 90)")
    return math.sqrt(intensity_cd * math.cos(math.radians(incidence_deg)) / target_lux)


def beam_angle_from_width(distance_m: float, width_m: float) -> float:
    if distance_m <= 0 or width_m <= 0:
        raise ValueError("distance_m and width_m must be positive")
    return 2 * math.degrees(math.atan(width_m / (2 * distance_m)))


RESISTIVITY_20C = {"copper": 0.01724, "aluminium": 0.02826}
TEMP_COEFFICIENT = {"copper": 0.00393, "aluminium": 0.00403}


def resistivity_at_temperature(material: str = "copper", temperature_c: float = 20.0) -> float:
    key = material.lower()
    if key not in RESISTIVITY_20C:
        raise ValueError(f"unsupported material: {material}")
    return RESISTIVITY_20C[key] * (1 + TEMP_COEFFICIENT[key] * (temperature_c - 20))


def voltage_drop(
    voltage: float,
    one_way_length_m: float,
    area_mm2: float,
    power_w: float | None = None,
    current_a: float | None = None,
    material: str = "copper",
    temperature_c: float = 20.0,
    conductor_pairs: int = 1,
) -> dict[str, float]:
    if voltage <= 0 or one_way_length_m <= 0 or area_mm2 <= 0 or conductor_pairs <= 0:
        raise ValueError("voltage, length, area and conductor_pairs must be positive")
    if power_w is None and current_a is None:
        raise ValueError("provide power_w or current_a")
    current = current_a if current_a is not None else power_w / voltage
    if current <= 0:
        raise ValueError("current must be positive")
    rho = resistivity_at_temperature(material, temperature_c)
    total_length = 2 * one_way_length_m * conductor_pairs
    resistance = rho * total_length / area_mm2
    drop = current * resistance
    return {
        "current_a": current,
        "resistance_ohm": resistance,
        "voltage_drop_v": drop,
        "voltage_drop_percent": 100 * drop / voltage,
        "wire_power_loss_w": current * current * resistance,
        "receiving_voltage_v": voltage - drop,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)

    p1 = sub.add_parser("throw-distance")
    p1.add_argument("--cd", type=float, required=True)
    p1.add_argument("--lux", type=float, required=True)
    p1.add_argument("--incidence", type=float, default=0.0)

    p2 = sub.add_parser("voltage-drop")
    p2.add_argument("--voltage", type=float, required=True)
    p2.add_argument("--power-w", type=float)
    p2.add_argument("--current-a", type=float)
    p2.add_argument("--length", type=float, required=True)
    p2.add_argument("--area", type=float, required=True)
    p2.add_argument("--material", default="copper")
    p2.add_argument("--temperature", type=float, default=20.0)

    args = parser.parse_args()
    if args.command == "throw-distance":
        result = distance_for_lux(args.cd, args.lux, args.incidence)
    else:
        result = voltage_drop(
            voltage=args.voltage,
            one_way_length_m=args.length,
            area_mm2=args.area,
            power_w=args.power_w,
            current_a=args.current_a,
            material=args.material,
            temperature_c=args.temperature,
        )
    print(result)


if __name__ == "__main__":
    main()
