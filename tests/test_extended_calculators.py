"""Tests for the extended DXZ calculator library (src/calculators.py).

Covers the six calculator families added alongside the original photometric
helpers and voltage-drop function:

* photometry: lux_at_distance, distance_for_lux, lux_to_intensity,
  average_candela_from_lumens (validation hardened; valid results unchanged)
* beam geometry: beam_angle_from_width, width_from_beam_angle, beam_spread
  (alias beam_geometry)
* electrical: resistivity_at_temperature, voltage_drop (hardened, six original
  keys kept), minimum_area_for_drop, amp_draw, current_from_resistance
  (alias resistance_current), watts_from_amps
* light bar: light_bar_power
* excavator work lighting: excavator_lighting

A final cross-language test compares the Python results with the JavaScript
engine in src/engine.js through Node.js (skipped only if Node is unavailable).
"""

from __future__ import annotations

import copy
import json
import math
import os
import shutil
import subprocess
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
if SRC not in sys.path:
    sys.path.insert(0, SRC)

import calculators as calc  # noqa: E402

BAD_NUMBERS = [None, True, "12", [], {}, object()]
BAD_POSITIVE = [0, -0.0, -1, -0.0001, float("nan"), float("inf"), float("-inf")] + BAD_NUMBERS

EX_DEFAULT = dict(
    target_lux=100,
    area_length_m=20,
    area_width_m=10,
    lamp_lumens=10000,
    lamp_draw_w=50,
    voltage_v=24,
    utilization_factor=0.7,
    beam_angle_deg=60,
    mounting_height_m=6,
)


class TestModuleSurface(unittest.TestCase):
    def test_version_and_constants(self):
        self.assertEqual(calc.VERSION, "1.1.0")
        self.assertEqual(calc.RESISTIVITY_20C, {"copper": 0.01724, "aluminium": 0.02826})
        self.assertEqual(calc.TEMP_COEFFICIENT, {"copper": 0.00393, "aluminium": 0.00403})
        self.assertEqual(len(calc.LIGHT_BAR_ASSUMPTIONS), 3)
        self.assertEqual(len(calc.LIGHT_BAR_WARNINGS), 3)
        self.assertEqual(len(calc.EXCAVATOR_ASSUMPTIONS), 6)
        self.assertEqual(len(calc.EXCAVATOR_WARNINGS), 6)

    def test_aliases_are_the_same_functions(self):
        self.assertIs(calc.beam_geometry, calc.beam_spread)
        self.assertIs(calc.resistance_current, calc.current_from_resistance)

    def test_public_callables_exist(self):
        for name in [
            "lux_at_distance", "distance_for_lux", "lux_to_intensity",
            "average_candela_from_lumens", "beam_angle_from_width",
            "width_from_beam_angle", "beam_spread", "beam_geometry",
            "resistivity_at_temperature", "voltage_drop", "minimum_area_for_drop",
            "amp_draw", "current_from_resistance", "resistance_current",
            "watts_from_amps", "light_bar_power", "excavator_lighting", "main",
        ]:
            self.assertTrue(callable(getattr(calc, name)), name)


class TestPhotometry(unittest.TestCase):
    def test_lux_at_distance(self):
        self.assertEqual(calc.lux_at_distance(632275.44, 10), 6322.7544)
        self.assertEqual(calc.lux_at_distance(1000, 10), 10.0)
        self.assertEqual(calc.lux_at_distance(1000, 10, 0), 10.0)
        self.assertAlmostEqual(calc.lux_at_distance(1000, 10, 60), 5.0, places=14)

    def test_distance_for_lux(self):
        self.assertEqual(calc.distance_for_lux(12000, 5), 48.98979485566356)
        self.assertEqual(calc.distance_for_lux(12000, 1), math.sqrt(12000))
        self.assertAlmostEqual(calc.distance_for_lux(10000, 25, 60), 14.142135623730951, places=12)

    def test_lux_to_intensity(self):
        self.assertEqual(calc.lux_to_intensity(50, 4), 800.0)
        self.assertEqual(calc.lux_to_intensity(5, 10, 0), 500.0)
        self.assertAlmostEqual(calc.lux_to_intensity(5, 10, 60), 1000.0, places=11)
        self.assertEqual(calc.lux_to_intensity(6322.7544, 10), 632275.44)

    def test_photometry_inverses_round_trip(self):
        for intensity, distance, angle in [(12000, 3.5, 0), (800, 10, 25), (45000, 22.5, 72.5)]:
            lux = calc.lux_at_distance(intensity, distance, angle)
            self.assertAlmostEqual(calc.distance_for_lux(intensity, lux, angle), distance, places=11)
            self.assertAlmostEqual(calc.lux_to_intensity(lux, distance, angle), intensity, places=8)

    def test_average_candela_from_lumens(self):
        # Uniform flux inside a cone of full angle theta: lm / (2*pi*(1 - cos(theta/2))).
        self.assertAlmostEqual(calc.average_candela_from_lumens(10000, 60), 11879.48667789374, places=8)
        self.assertAlmostEqual(calc.average_candela_from_lumens(1000, 120), 1000 / (2 * math.pi * 0.5), places=12)
        self.assertAlmostEqual(calc.average_candela_from_lumens(100, 90), 54.338896522306726, places=12)
        # Same lumens in a narrower cone: higher average intensity; as the cone
        # approaches a hemisphere the average tends down to lumens / (2*pi) sr.
        self.assertGreater(calc.average_candela_from_lumens(1000, 15), calc.average_candela_from_lumens(1000, 60))
        self.assertAlmostEqual(calc.average_candela_from_lumens(1000, 90), 1000 / (math.pi * 2 * (1 - math.cos(math.radians(45)))), places=12)
        self.assertAlmostEqual(calc.average_candela_from_lumens(1000, 179.99), 1000 / (2 * math.pi), delta=0.02)

    def test_photometry_rejects_bad_values(self):
        for bad in BAD_POSITIVE:
            for fn in (
                lambda b=bad: calc.lux_at_distance(b, 10),
                lambda b=bad: calc.lux_at_distance(1000, b),
                lambda b=bad: calc.distance_for_lux(b, 5),
                lambda b=bad: calc.distance_for_lux(1000, b),
                lambda b=bad: calc.lux_to_intensity(b, 10),
                lambda b=bad: calc.lux_to_intensity(50, b),
                lambda b=bad: calc.average_candela_from_lumens(b, 60),
                lambda b=bad: calc.average_candela_from_lumens(1000, b),
            ):
                with self.assertRaises(ValueError):
                    fn()

    def test_incidence_must_be_in_zero_to_ninety_exclusive(self):
        for bad in [90, 90.0001, 120, -0.001, -45, float("nan"), float("inf"), None, "10", True]:
            for fn in (
                lambda b=bad: calc.lux_at_distance(1000, 10, b),
                lambda b=bad: calc.distance_for_lux(12000, 5, b),
                lambda b=bad: calc.lux_to_intensity(50, 4, b),
            ):
                with self.assertRaises(ValueError):
                    fn()
        # Just below 90 degrees remains valid and small.
        self.assertGreater(calc.lux_at_distance(1000, 10, 89.999), 0)
        self.assertLess(calc.lux_at_distance(1000, 10, 89.999), 0.002)

    def test_beam_angle_outside_open_interval_is_rejected(self):
        for bad in [0, -1, 180, 181, 360, float("nan"), float("inf"), None, "60"]:
            with self.assertRaises(ValueError):
                calc.average_candela_from_lumens(1000, bad)


class TestBeamGeometry(unittest.TestCase):
    def test_beam_angle_from_width(self):
        self.assertEqual(calc.beam_angle_from_width(10, 2), 11.421186274999286)
        self.assertEqual(calc.beam_angle_from_width(10, 10), 53.13010235415598)
        self.assertEqual(calc.beam_angle_from_width(1, 2), 90.0)
        # A width equal to the distance is 2*atan(0.5) = 53.13 degrees, not 45.
        self.assertNotAlmostEqual(calc.beam_angle_from_width(10, 10), 45.0, places=1)

    def test_width_from_beam_angle(self):
        self.assertEqual(calc.width_from_beam_angle(10, 60), 11.547005383792515)
        self.assertAlmostEqual(calc.width_from_beam_angle(10, 90), 20.0, places=12)
        self.assertGreater(calc.width_from_beam_angle(0.0001, 179.9999999999), 0)
        for distance, width in [(1, 0.1), (10, 2), (25, 4.5), (3, 30)]:
            self.assertAlmostEqual(calc.width_from_beam_angle(distance, calc.beam_angle_from_width(distance, width)), width, places=11)

    def test_width_from_beam_angle_rejects_invalid_angles(self):
        # Angle 0 would give a zero-width "beam": rejected, matching the JS engine.
        for bad in [0, -0.0, -1, 180, 181, float("nan"), float("inf"), float("-inf")] + BAD_NUMBERS:
            with self.assertRaises(ValueError):
                calc.width_from_beam_angle(10, bad)
        for bad in BAD_POSITIVE:
            with self.assertRaises(ValueError):
                calc.width_from_beam_angle(bad, 60)

    def test_beam_spread_values(self):
        spread = calc.beam_spread(10, 60)
        self.assertEqual(list(spread.keys()), ["distance_m", "beam_angle_deg", "width_m", "radius_m", "area_m2", "solid_angle_sr"])
        self.assertEqual(spread["distance_m"], 10.0)
        self.assertEqual(spread["beam_angle_deg"], 60.0)
        self.assertEqual(spread["width_m"], 11.547005383792515)
        self.assertEqual(spread["radius_m"], 5.773502691896257)
        self.assertEqual(spread["area_m2"], 104.71975511965977)
        self.assertEqual(spread["solid_angle_sr"], 0.8417872144769325)
        self.assertEqual(spread["radius_m"], spread["width_m"] / 2)

    def test_beam_spread_relations(self):
        spread = calc.beam_spread(7.5, 90)
        self.assertAlmostEqual(spread["width_m"], 15.0, places=12)
        self.assertAlmostEqual(spread["radius_m"], 7.5, places=12)
        self.assertAlmostEqual(spread["area_m2"], math.pi * 7.5 ** 2, places=10)
        self.assertAlmostEqual(spread["width_m"], calc.width_from_beam_angle(7.5, 90), places=12)
        self.assertAlmostEqual(spread["solid_angle_sr"], 2 * math.pi * (1 - math.cos(math.pi / 4)), places=14)
        # Wide cone approaches the hemisphere solid angle 2*pi sr.
        self.assertAlmostEqual(calc.beam_spread(5, 179.999)["solid_angle_sr"], 2 * math.pi, delta=1e-4 * 2 * math.pi)
        # Tiny cone approaches pi*(theta/2)^2.
        tiny = calc.beam_spread(100, 0.01)
        self.assertAlmostEqual(tiny["solid_angle_sr"], math.pi * math.radians(0.005) ** 2, delta=1e-12)

    def test_beam_geometry_alias(self):
        self.assertIs(calc.beam_geometry, calc.beam_spread)
        self.assertEqual(calc.beam_geometry(10, 60), calc.beam_spread(10, 60))

    def test_beam_rejects_invalid_inputs(self):
        for bad in [0, -1, -0.5, float("nan"), float("inf"), float("-inf")] + BAD_NUMBERS:
            with self.assertRaises(ValueError):
                calc.beam_angle_from_width(bad, 2)
            with self.assertRaises(ValueError):
                calc.beam_angle_from_width(10, bad)
            with self.assertRaises(ValueError):
                calc.beam_spread(bad, 60)
            with self.assertRaises(ValueError):
                calc.beam_spread(10, bad)
        for bad in [0, -5, 180, 181, float("nan"), float("inf"), float("-inf"), None]:
            with self.assertRaises(ValueError):
                calc.beam_spread(10, bad)


class TestResistivityAndVoltageDrop(unittest.TestCase):
    def test_resistivity_at_temperature(self):
        self.assertEqual(calc.resistivity_at_temperature(), 0.01724)
        self.assertEqual(calc.resistivity_at_temperature("copper"), 0.01724)
        self.assertEqual(calc.resistivity_at_temperature("copper", 20), 0.01724)
        self.assertEqual(calc.resistivity_at_temperature("aluminium"), 0.02826)
        self.assertEqual(calc.resistivity_at_temperature("copper", 60), 0.019950127999999998)
        self.assertEqual(calc.resistivity_at_temperature("aluminium", 60), 0.032815512)
        self.assertEqual(calc.resistivity_at_temperature("aluminium", -10), 0.024843366)
        # 0 C: 0.01724 * (1 + 0.00393 * (0 - 20)) = 0.01724 * 0.9214 = 0.015884936.
        self.assertEqual(calc.resistivity_at_temperature("copper", 0), 0.015884936)
        self.assertEqual(calc.resistivity_at_temperature("aluminium", 0), 0.02826 * (1 + 0.00403 * -20))
        # Case-insensitive material names (mirrors the JS engine's String(...).toLowerCase()).
        self.assertEqual(calc.resistivity_at_temperature("Copper", 60), calc.resistivity_at_temperature("copper", 60))
        self.assertEqual(calc.resistivity_at_temperature("ALUMINIUM", 20), 0.02826)

    def test_resistivity_rejects_bad_material_or_temperature(self):
        for bad in ["gold", "silver", "cu", "", None, 1]:
            with self.assertRaises(ValueError):
                calc.resistivity_at_temperature(bad)
        for bad in [float("nan"), float("inf"), float("-inf"), "20", None, True, [], {}]:
            with self.assertRaises(ValueError):
                calc.resistivity_at_temperature("copper", bad)

    def test_voltage_drop_default_example_returns_six_original_keys(self):
        result = calc.voltage_drop(12, 5, 2.5, power_w=46)
        self.assertEqual(
            list(result.keys()),
            ["current_a", "resistance_ohm", "voltage_drop_v", "voltage_drop_percent", "wire_power_loss_w", "receiving_voltage_v"],
        )
        self.assertEqual(result["current_a"], 3.8333333333333335)
        self.assertEqual(result["resistance_ohm"], 0.06896)
        self.assertEqual(result["voltage_drop_v"], 0.2643466666666667)
        self.assertEqual(result["voltage_drop_percent"], 2.202888888888889)
        self.assertEqual(result["wire_power_loss_w"], 1.013328888888889)
        self.assertEqual(result["receiving_voltage_v"], 11.735653333333333)
        # Keyword and positional forms agree.
        self.assertEqual(calc.voltage_drop(voltage=12, one_way_length_m=5, area_mm2=2.5, power_w=46), result)
        self.assertEqual(calc.voltage_drop(12, 5, 2.5, 46), result)

    def test_voltage_drop_24v(self):
        result = calc.voltage_drop(24, 5, 2.5, power_w=46)
        self.assertEqual(result["current_a"], 1.9166666666666667)
        self.assertEqual(result["voltage_drop_v"], 0.13217333333333334)
        self.assertEqual(result["voltage_drop_percent"], 0.5507222222222222)
        self.assertAlmostEqual(result["receiving_voltage_v"], 24 - 0.13217333333333334, places=13)
        self.assertAlmostEqual(result["wire_power_loss_w"], 1.013328888888889 / 4, places=14)
        # Doubling the voltage at the same power: half the current, half the drop, quarter the loss.
        base = calc.voltage_drop(12, 5, 2.5, power_w=46)
        self.assertAlmostEqual(result["current_a"], base["current_a"] / 2, places=14)
        self.assertAlmostEqual(result["voltage_drop_v"], base["voltage_drop_v"] / 2, places=14)
        self.assertAlmostEqual(result["wire_power_loss_w"], base["wire_power_loss_w"] / 4, places=14)

    def test_voltage_drop_current_precedence(self):
        result = calc.voltage_drop(12, 5, 2.5, power_w=999, current_a=2)
        self.assertEqual(result["current_a"], 2.0)
        self.assertEqual(result["voltage_drop_v"], 0.13792)
        self.assertEqual(result, calc.voltage_drop(12, 5, 2.5, current_a=2))

    def test_voltage_drop_material_temperature_and_pairs(self):
        result = calc.voltage_drop(24, 12.5, 6, current_a=10, material="aluminium", temperature_c=60, conductor_pairs=2)
        self.assertEqual(result["current_a"], 10.0)
        self.assertEqual(result["resistance_ohm"], 0.2734626)
        self.assertEqual(result["voltage_drop_v"], 2.734626)
        self.assertEqual(result["voltage_drop_percent"], 11.394275)
        self.assertEqual(result["wire_power_loss_w"], 27.34626)
        self.assertEqual(result["receiving_voltage_v"], 21.265374)
        # Legacy/reference model: L_total = 2 * one_way_length * conductor_pairs,
        # so the optional conductor_pairs factor multiplies the loop length (and
        # resistance) exactly as in src/voltage_drop.js and docs/02. It is NOT a
        # parallel-conductors divider in this model; see docs/05 model limits.
        single = calc.voltage_drop(24, 12.5, 6, current_a=10, material="aluminium", temperature_c=60)
        self.assertEqual(single["resistance_ohm"], 0.1367313)
        self.assertAlmostEqual(result["resistance_ohm"], 2 * single["resistance_ohm"], places=14)
        self.assertAlmostEqual(result["voltage_drop_v"], 2 * single["voltage_drop_v"], places=13)
        # Hotter conductor drops more; aluminium drops more than copper.
        cold = calc.voltage_drop(24, 12.5, 6, current_a=10)
        self.assertEqual(cold["resistance_ohm"], 0.01724 * 25 / 6)
        self.assertGreater(result["voltage_drop_v"], cold["voltage_drop_v"])

    def test_voltage_drop_hardened_validation(self):
        for bad in [float("nan"), float("inf"), float("-inf"), "12", None, True, [], {}]:
            with self.assertRaises(ValueError):
                calc.voltage_drop(bad, 5, 2.5, power_w=46)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, bad, 2.5, power_w=46)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, bad, power_w=46)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, 2.5, power_w=bad)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, 2.5, current_a=bad)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, 2.5, power_w=46, temperature_c=bad)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, 2.5, power_w=46, conductor_pairs=bad)
        for bad in [0, -1, -0.0001, float("nan"), float("inf")]:
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, 2.5, power_w=bad)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 5, 2.5, current_a=bad)
            with self.assertRaises(ValueError):
                calc.voltage_drop(12, 0, 2.5, power_w=46)
            with self.assertRaises(ValueError):
                calc.voltage_drop(0, 5, 2.5, power_w=46)
        with self.assertRaises(ValueError):
            calc.voltage_drop(12, 5, 2.5)
        with self.assertRaises(ValueError):
            calc.voltage_drop(12, 5, 2.5, material="gold")
        # Negative and zero conductor temperatures are finite and valid.
        self.assertGreater(calc.voltage_drop(12, 5, 2.5, power_w=46, temperature_c=-10)["voltage_drop_v"], 0)
        self.assertLess(
            calc.voltage_drop(12, 5, 2.5, power_w=46, temperature_c=0)["voltage_drop_v"],
            calc.voltage_drop(12, 5, 2.5, power_w=46, temperature_c=60)["voltage_drop_v"],
        )

    def test_minimum_area_for_drop(self):
        self.assertEqual(calc.minimum_area_for_drop(12, 5, 2.5, power_w=46), 2.202888888888889)
        self.assertEqual(calc.minimum_area_for_drop(voltage=12, one_way_length_m=5, max_drop_percent=2.5, power_w=46), 2.202888888888889)
        self.assertEqual(calc.minimum_area_for_drop(12, 5, 2.5, current_a=8, power_w=999), 4.597333333333332)
        self.assertEqual(calc.minimum_area_for_drop(12, 5, 2.5, current_a=8), 4.597333333333332)
        self.assertEqual(
            calc.minimum_area_for_drop(24, 12, 3, power_w=80, material="aluminium", temperature_c=70, conductor_pairs=2),
            7.545420000000001,
        )

    def test_minimum_area_inverts_voltage_drop(self):
        for kwargs in [
            dict(voltage=12, power_w=46, one_way_length_m=5, max_drop_percent=2.5),
            dict(voltage=24, power_w=80, one_way_length_m=12, max_drop_percent=3),
            dict(voltage=12, current_a=8, power_w=999, one_way_length_m=4, max_drop_percent=2),
            dict(voltage=24, current_a=6, one_way_length_m=10, max_drop_percent=5, material="aluminium", temperature_c=70, conductor_pairs=2),
            dict(voltage=48, power_w=120, one_way_length_m=20, max_drop_percent=1.5, material="copper", temperature_c=-5),
        ]:
            area = calc.minimum_area_for_drop(**kwargs)
            drop_kwargs = {k: v for k, v in kwargs.items() if k != "max_drop_percent"}
            drop = calc.voltage_drop(area_mm2=area, **drop_kwargs)
            self.assertAlmostEqual(drop["voltage_drop_percent"], kwargs["max_drop_percent"], places=11)

    def test_minimum_area_rejects_bad_inputs(self):
        for bad in [float("nan"), float("inf"), float("-inf"), "12", None, True, [], {}]:
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(bad, 5, 2.5, power_w=46)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, bad, 2.5, power_w=46)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, bad, power_w=46)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 2.5, power_w=bad)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 2.5, current_a=bad)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 2.5, power_w=46, temperature_c=bad)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 2.5, power_w=46, conductor_pairs=bad)
        for bad in [0, -1, -0.0001, float("nan"), float("inf")]:
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 2.5, power_w=bad)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 2.5, current_a=bad)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 5, 0, power_w=46)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(12, 0, 2.5, power_w=46)
            with self.assertRaises(ValueError):
                calc.minimum_area_for_drop(0, 5, 2.5, power_w=46)
        with self.assertRaises(ValueError):
            calc.minimum_area_for_drop(12, 5, 2.5)
        with self.assertRaises(ValueError):
            calc.minimum_area_for_drop(12, 5, 2.5, power_w=46, material="gold")


class TestAmpDrawHelpers(unittest.TestCase):
    def test_amp_draw_by_power(self):
        self.assertEqual(calc.amp_draw(46, 12), {"voltage_v": 12.0, "power_w": 46.0, "current_a": 3.8333333333333335})
        self.assertEqual(calc.amp_draw(46, 24)["current_a"], 1.9166666666666667)
        self.assertEqual(calc.amp_draw(46, 48)["current_a"], 0.9583333333333334)
        self.assertEqual(calc.amp_draw(46, 12), calc.amp_draw(power_w=46, voltage_v=12))
        self.assertEqual(calc.amp_draw(voltage_v=24, power_w=46)["current_a"], 1.9166666666666667)
        self.assertEqual(set(calc.amp_draw(46, 12)), {"voltage_v", "power_w", "current_a"})

    def test_amp_draw_by_resistance(self):
        self.assertEqual(calc.amp_draw(voltage_v=12, resistance_ohm=6), {"voltage_v": 12.0, "power_w": 24.0, "current_a": 2.0})
        self.assertEqual(calc.amp_draw(voltage_v=12, resistance_ohm=4)["current_a"], 3.0)
        self.assertEqual(calc.amp_draw(voltage_v=24, resistance_ohm=3)["power_w"], 192.0)
        self.assertEqual(calc.amp_draw(voltage_v=12, resistance_ohm=6)["current_a"], calc.current_from_resistance(12, 6))

    def test_amp_draw_rejects_ambiguous_or_bad_inputs(self):
        with self.assertRaises(ValueError):
            calc.amp_draw()
        with self.assertRaises(ValueError):
            calc.amp_draw(voltage_v=12)
        with self.assertRaises(ValueError):
            calc.amp_draw(46, 12, 6)
        with self.assertRaises(ValueError):
            calc.amp_draw(voltage_v=12, power_w=46, resistance_ohm=6)
        with self.assertRaises(ValueError):
            calc.amp_draw(resistance_ohm=6)
        with self.assertRaises(ValueError):
            calc.amp_draw(46)
        for bad in BAD_POSITIVE:
            with self.assertRaises(ValueError):
                calc.amp_draw(bad, 12)
            with self.assertRaises(ValueError):
                calc.amp_draw(46, bad)
            with self.assertRaises(ValueError):
                calc.amp_draw(voltage_v=bad, power_w=46)
            with self.assertRaises(ValueError):
                calc.amp_draw(voltage_v=bad, resistance_ohm=6)
            with self.assertRaises(ValueError):
                calc.amp_draw(voltage_v=12, resistance_ohm=bad)
        with self.assertRaises(ValueError):
            calc.amp_draw(voltage_v=12, power_w=0)
        with self.assertRaises(ValueError):
            calc.amp_draw(voltage_v=12, resistance_ohm=-4)

    def test_current_from_resistance_alias_and_watts_from_amps(self):
        self.assertEqual(calc.current_from_resistance(12, 6), 2.0)
        self.assertEqual(calc.current_from_resistance(12, 4), 3.0)
        self.assertEqual(calc.resistance_current(12, 4), 3.0)
        self.assertIs(calc.resistance_current, calc.current_from_resistance)
        self.assertEqual(calc.watts_from_amps(10, 24), 240.0)
        self.assertEqual(calc.watts_from_amps(2, 12), 24.0)
        self.assertAlmostEqual(calc.watts_from_amps(46 / 12, 12), 46.0, places=12)
        for bad in BAD_POSITIVE:
            with self.assertRaises(ValueError):
                calc.current_from_resistance(bad, 6)
            with self.assertRaises(ValueError):
                calc.current_from_resistance(12, bad)
            with self.assertRaises(ValueError):
                calc.watts_from_amps(bad, 24)
            with self.assertRaises(ValueError):
                calc.watts_from_amps(10, bad)


class TestLightBarPower(unittest.TestCase):
    def test_per_metre_input_single_bar(self):
        result = calc.light_bar_power(5, 12, power_per_meter_w=20)
        self.assertEqual(
            {k: result[k] for k in ("length_m", "quantity", "voltage_v", "power_per_bar_w", "power_per_metre_w", "total_power_w", "current_a")},
            {
                "length_m": 5.0, "quantity": 1, "voltage_v": 12.0, "power_per_bar_w": 100.0,
                "power_per_metre_w": 20.0, "total_power_w": 100.0, "current_a": 8.333333333333334,
            },
        )
        self.assertEqual(
            list(result.keys()),
            ["length_m", "quantity", "voltage_v", "power_per_bar_w", "power_per_metre_w", "total_power_w", "current_a", "assumptions", "warnings"],
        )
        self.assertEqual(len(result["assumptions"]), 3)
        self.assertEqual(len(result["warnings"]), 3)
        self.assertTrue(all(isinstance(x, str) and x.strip() for x in result["assumptions"] + result["warnings"]))

    def test_quantity_scales_aggregate_not_per_bar(self):
        two = calc.light_bar_power(5, 12, power_per_meter_w=20, quantity=2)
        self.assertEqual(two["power_per_bar_w"], 100.0)
        self.assertEqual(two["power_per_metre_w"], 20.0)
        self.assertEqual(two["total_power_w"], 200.0)
        self.assertEqual(two["current_a"], 16.666666666666668)
        self.assertEqual(two["quantity"], 2)
        forty = calc.light_bar_power(5, 12, power_per_meter_w=20, quantity=40)
        self.assertEqual(forty["total_power_w"], 4000.0)

    def test_total_power_is_per_one_bar(self):
        one = calc.light_bar_power(5, 24, total_power_w=100, quantity=1)
        self.assertEqual(one["total_power_w"], 100.0)
        self.assertEqual(one["current_a"], 4.166666666666667)
        self.assertEqual(one["power_per_bar_w"], 100.0)
        self.assertEqual(one["power_per_metre_w"], 20.0)
        three = calc.light_bar_power(5, 24, total_power_w=100, quantity=3)
        self.assertEqual(three["power_per_bar_w"], 100.0)
        self.assertEqual(three["power_per_metre_w"], 20.0)
        self.assertEqual(three["total_power_w"], 300.0)
        self.assertEqual(three["current_a"], 12.5)

    def test_equivalent_modes_agree(self):
        by_metre = calc.light_bar_power(5, 24, power_per_meter_w=20, quantity=3)
        by_total = calc.light_bar_power(5, 24, total_power_w=100, quantity=3)
        self.assertEqual(by_metre, by_total)
        self.assertEqual(calc.light_bar_power(5, 12, power_per_meter_w=20, quantity=2), calc.light_bar_power(5, 12, total_power_w=100, quantity=2))
        # A longer bar with the same W/m draws proportionally more per bar.
        longer = calc.light_bar_power(10, 24, power_per_meter_w=20, quantity=3)
        self.assertEqual(longer["power_per_bar_w"], 200.0)
        self.assertEqual(longer["power_per_metre_w"], 20.0)
        self.assertEqual(longer["total_power_w"], 600.0)
        self.assertEqual(longer["current_a"], 25.0)

    def test_power_and_current_relationships(self):
        for length, voltage, per_metre, quantity in [(2.5, 12, 9.6, 4), (10, 48, 15, 2), (1, 24, 20, 7)]:
            r = calc.light_bar_power(length, voltage, power_per_meter_w=per_metre, quantity=quantity)
            self.assertAlmostEqual(r["power_per_bar_w"], per_metre * length, places=12)
            self.assertAlmostEqual(r["total_power_w"], r["power_per_bar_w"] * quantity, places=11)
            self.assertAlmostEqual(r["current_a"], r["total_power_w"] / voltage, places=12)
            self.assertAlmostEqual(r["power_per_metre_w"], per_metre, places=12)
        # Total power input equals per-metre input for the same bar.
        a = calc.light_bar_power(4, 24, power_per_meter_w=12, quantity=5)
        b = calc.light_bar_power(4, 24, total_power_w=48, quantity=5)
        self.assertEqual(a, b)

    def test_lists_are_independent_copies(self):
        first = calc.light_bar_power(5, 12, power_per_meter_w=20)
        first["assumptions"].append("tampered")
        first["warnings"].clear()
        second = calc.light_bar_power(5, 12, power_per_meter_w=20)
        self.assertEqual(len(second["assumptions"]), 3)
        self.assertEqual(len(second["warnings"]), 3)
        self.assertNotIn("tampered", second["assumptions"])
        self.assertIsInstance(calc.LIGHT_BAR_ASSUMPTIONS, tuple)
        self.assertIsInstance(calc.LIGHT_BAR_WARNINGS, tuple)

    def test_validation(self):
        base = dict(length_m=5, voltage_v=12, power_per_meter_w=20)
        with self.assertRaises(ValueError):
            calc.light_bar_power(5, 12)
        with self.assertRaises(ValueError):
            calc.light_bar_power(5, 12, power_per_meter_w=20, total_power_w=100)
        with self.assertRaises(ValueError):
            calc.light_bar_power(5, 12, power_per_meter_w=None, total_power_w=None)
        for bad in [0, -1, float("nan"), float("inf"), "20", None, True, [], {}]:
            with self.assertRaises(ValueError):
                calc.light_bar_power(bad, 12, power_per_meter_w=20)
            with self.assertRaises(ValueError):
                calc.light_bar_power(5, bad, power_per_meter_w=20)
            with self.assertRaises(ValueError):
                calc.light_bar_power(5, 12, power_per_meter_w=bad)
            with self.assertRaises(ValueError):
                calc.light_bar_power(5, 12, total_power_w=bad)
        for bad in [0, -1, 1.5, 2.0000001, float("nan"), float("inf"), float("-inf"), -3, "2", None, True, [], {}]:
            with self.assertRaises(ValueError):
                calc.light_bar_power(**base, quantity=bad)


class TestExcavatorLighting(unittest.TestCase):
    def test_default_worked_example(self):
        result = calc.excavator_lighting(**EX_DEFAULT)
        self.assertEqual(result["target_lux"], 100.0)
        self.assertEqual(result["area_m2"], 200.0)
        self.assertEqual(result["utilization_factor"], 0.7)
        self.assertEqual(result["lamp_lumens"], 10000.0)
        self.assertEqual(result["required_lumens"], 28571.428571428572)
        self.assertEqual(result["lamps_required"], 3)
        self.assertEqual(result["installed_lumens"], 30000.0)
        self.assertEqual(result["lamp_draw_w"], 50.0)
        self.assertEqual(result["total_power_w"], 150.0)
        self.assertEqual(result["voltage_v"], 24.0)
        self.assertEqual(result["current_a"], 6.25)
        self.assertEqual(result["beam_angle_deg"], 60.0)
        self.assertEqual(result["mounting_height_m"], 6.0)
        self.assertEqual(result["coverage_diameter_m"], 6.928203230275509)
        self.assertEqual(result["coverage_radius_m"], 3.4641016151377544)
        self.assertEqual(result["coverage_area_m2"], 37.69911184307751)
        self.assertEqual(result["average_candela_cd"], 11879.48667789374)
        self.assertEqual(result["estimated_axis_lux_lx"], 329.9857410526039)
        self.assertEqual(len(result["assumptions"]), 6)
        self.assertEqual(len(result["warnings"]), 6)
        self.assertTrue(all(isinstance(x, str) and len(x) > 40 for x in result["assumptions"] + result["warnings"]))

    def test_result_key_order(self):
        result = calc.excavator_lighting(**EX_DEFAULT)
        self.assertEqual(
            list(result.keys()),
            [
                "target_lux", "area_m2", "utilization_factor", "lamp_lumens", "required_lumens",
                "lamps_required", "installed_lumens", "lamp_draw_w", "total_power_w", "voltage_v",
                "current_a", "beam_angle_deg", "mounting_height_m", "coverage_diameter_m",
                "coverage_radius_m", "coverage_area_m2", "average_candela_cd",
                "estimated_axis_lux_lx", "assumptions", "warnings",
            ],
        )

    def test_all_numeric_fields_finite(self):
        for result in [calc.excavator_lighting(**EX_DEFAULT), calc.excavator_lighting(100, 20, 10, 10000, 50, 24)]:
            for key, value in result.items():
                if key in ("assumptions", "warnings"):
                    self.assertIsInstance(value, list)
                elif key in ("beam_angle_deg", "mounting_height_m", "coverage_diameter_m", "coverage_radius_m", "coverage_area_m2", "average_candela_cd", "estimated_axis_lux_lx"):
                    self.assertTrue(value is None or (isinstance(value, (int, float)) and math.isfinite(value)), key)
                else:
                    self.assertIsInstance(value, (int, float), key)
                    self.assertTrue(math.isfinite(value), key)
            self.assertIsInstance(result["lamps_required"], int)

    def test_minimal_call_without_beam_has_seven_nulls(self):
        result = calc.excavator_lighting(100, 20, 10, 10000, 50, 24)
        self.assertEqual(result["utilization_factor"], 0.7)
        self.assertEqual(result["required_lumens"], 28571.428571428572)
        self.assertEqual(result["lamps_required"], 3)
        self.assertEqual(result["installed_lumens"], 30000.0)
        self.assertEqual(result["total_power_w"], 150.0)
        self.assertEqual(result["current_a"], 6.25)
        for key in ["beam_angle_deg", "mounting_height_m", "coverage_diameter_m", "coverage_radius_m", "coverage_area_m2", "average_candela_cd", "estimated_axis_lux_lx"]:
            self.assertIsNone(result[key], key)
        self.assertEqual(len(result["assumptions"]), 6)
        self.assertEqual(len(result["warnings"]), 6)
        self.assertEqual(result["lamps_required"], calc.excavator_lighting(**EX_DEFAULT)["lamps_required"])

    def test_utilization_factor_changes_the_count(self):
        one = calc.excavator_lighting(100, 20, 10, 10000, 50, 24, utilization_factor=1)
        self.assertEqual(one["required_lumens"], 20000.0)
        self.assertEqual(one["lamps_required"], 2)
        self.assertEqual(one["installed_lumens"], 20000.0)
        self.assertEqual(one["total_power_w"], 100.0)
        self.assertEqual(one["current_a"], 4.166666666666667)
        # The utilization factor is client-editable and directly drives lamp count.
        low = calc.excavator_lighting(100, 20, 10, 10000, 50, 24, utilization_factor=0.3)
        self.assertEqual(low["lamps_required"], 7)
        self.assertEqual(low["total_power_w"], 350.0)
        self.assertGreater(low["lamps_required"], one["lamps_required"])
        default = calc.excavator_lighting(**EX_DEFAULT)
        low_default = calc.excavator_lighting(**{**EX_DEFAULT, "utilization_factor": 0.3})
        self.assertGreater(low_default["lamps_required"], default["lamps_required"])

    def test_tiny_load_installs_at_least_one_lamp(self):
        tiny = calc.excavator_lighting(50, 1, 1, 10000, 50, 24)
        self.assertEqual(tiny["required_lumens"], 71.42857142857143)
        self.assertEqual(tiny["lamps_required"], 1)
        self.assertEqual(tiny["installed_lumens"], 10000.0)
        self.assertEqual(tiny["total_power_w"], 50.0)
        self.assertEqual(tiny["current_a"], 2.0833333333333335)

    def test_scaling_with_target_lux_and_area(self):
        base = calc.excavator_lighting(**EX_DEFAULT)
        bright = calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 200})
        self.assertAlmostEqual(bright["required_lumens"], base["required_lumens"] * 2, places=9)
        self.assertEqual(bright["lamps_required"], 6)
        self.assertEqual(bright["total_power_w"], 300.0)
        wider = calc.excavator_lighting(**{**EX_DEFAULT, "area_length_m": 40})
        self.assertAlmostEqual(wider["required_lumens"], base["required_lumens"] * 2, places=9)
        self.assertEqual(wider["lamps_required"], 6)
        self.assertEqual(wider["area_m2"], 400.0)
        dim = calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 20})
        self.assertEqual(dim["required_lumens"], 200 * 20 / 0.7)
        self.assertEqual(dim["lamps_required"], 1)

    def test_float_dust_boundaries_do_not_overcount(self):
        # 200 m2 * 210 lx / 0.7 = 60000.00000000001 lm in binary floating point;
        # divided by 10000 lm that is 6.000000000000001, which naive ceil would
        # round up to 7 lamps even though the exact answer is 6.
        exact = {**EX_DEFAULT, "target_lux": 210}
        self.assertGreater(calc.excavator_lighting(**exact)["required_lumens"], 60000.0)
        self.assertEqual(calc.excavator_lighting(**exact)["lamps_required"], 6)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 190})["lamps_required"], 6)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 200})["lamps_required"], 6)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 210})["installed_lumens"], 60000.0)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 210})["total_power_w"], 300.0)
        # A genuinely larger requirement still rounds up.
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 211})["lamps_required"], 7)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "target_lux": 350})["lamps_required"], 10)
        just_over = calc.excavator_lighting(target_lux=6000.00001, area_length_m=10, area_width_m=1, lamp_lumens=10000, lamp_draw_w=50, voltage_v=24, utilization_factor=1)
        self.assertAlmostEqual(just_over["required_lumens"], 60000.0001, places=4)
        self.assertEqual(just_over["lamps_required"], 7)
        just_under = calc.excavator_lighting(target_lux=5999.99999, area_length_m=10, area_width_m=1, lamp_lumens=10000, lamp_draw_w=50, voltage_v=24, utilization_factor=1)
        self.assertEqual(just_under["lamps_required"], 6)
        # Exact integer multiples at several sizes stay exact.
        self.assertEqual(calc.excavator_lighting(100, 12, 10, 10000, 50, 24, utilization_factor=1)["lamps_required"], 2)
        self.assertEqual(calc.excavator_lighting(150, 12, 8, 12000, 40, 24, utilization_factor=0.9)["lamps_required"], 2)
        self.assertEqual(calc.excavator_lighting(50, 10, 12, 10000, 50, 24, utilization_factor=0.7)["lamps_required"], 1)

    def test_beam_and_mount_only_feed_diagnostics(self):
        without = calc.excavator_lighting(100, 20, 10, 10000, 50, 24)
        with_beam = calc.excavator_lighting(**EX_DEFAULT)
        for key in without:
            if key in ("beam_angle_deg", "mounting_height_m", "coverage_diameter_m", "coverage_radius_m", "coverage_area_m2", "average_candela_cd", "estimated_axis_lux_lx"):
                self.assertIsNone(without[key])
            elif key in ("assumptions", "warnings"):
                continue
            else:
                self.assertEqual(with_beam[key], without[key], key)
        # A narrower beam at the same height does not change the lamp count.
        narrow = calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": 25, "mounting_height_m": 4})
        self.assertEqual(narrow["lamps_required"], with_beam["lamps_required"])
        self.assertEqual(narrow["total_power_w"], with_beam["total_power_w"])
        self.assertEqual(narrow["required_lumens"], with_beam["required_lumens"])
        self.assertLess(narrow["coverage_diameter_m"], with_beam["coverage_diameter_m"])
        self.assertLess(narrow["estimated_axis_lux_lx"], 0.5 * narrow["average_candela_cd"] / 4 * 3)

    def test_diagnostic_formulas(self):
        expected_radius = 6 * math.tan(math.radians(30))
        self.assertAlmostEqual(calc.excavator_lighting(**EX_DEFAULT)["coverage_radius_m"], expected_radius, places=14)
        self.assertAlmostEqual(calc.excavator_lighting(**EX_DEFAULT)["coverage_diameter_m"], 2 * expected_radius, places=14)
        self.assertAlmostEqual(calc.excavator_lighting(**EX_DEFAULT)["coverage_area_m2"], math.pi * expected_radius ** 2, places=13)
        cd = calc.average_candela_from_lumens(10000, 60)
        self.assertAlmostEqual(calc.excavator_lighting(**EX_DEFAULT)["average_candela_cd"], cd, places=9)
        self.assertAlmostEqual(calc.excavator_lighting(**EX_DEFAULT)["estimated_axis_lux_lx"], cd / 36, places=9)
        # Wider beam at same height: wider coverage but lower axis lux.
        wide = calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": 120})
        self.assertGreater(wide["coverage_diameter_m"], calc.excavator_lighting(**EX_DEFAULT)["coverage_diameter_m"])
        self.assertLess(wide["estimated_axis_lux_lx"], calc.excavator_lighting(**EX_DEFAULT)["estimated_axis_lux_lx"])

    def test_optional_beam_and_mount_must_be_given_together(self):
        with self.assertRaises(ValueError):
            calc.excavator_lighting(**{**EX_DEFAULT, "mounting_height_m": None})
        with self.assertRaises(ValueError):
            calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": None})
        # Both None is the same as omitting both.
        omitted = calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": None, "mounting_height_m": None})
        self.assertIsNone(omitted["beam_angle_deg"])
        self.assertEqual(omitted["lamps_required"], 3)

    def test_validation_of_numeric_fields(self):
        for bad in [0, -1, -0.001, float("nan"), float("inf"), float("-inf"), "100", True, False, [], {}, object()]:
            for field in ["target_lux", "area_length_m", "area_width_m", "lamp_lumens", "lamp_draw_w", "voltage_v"]:
                with self.assertRaises(ValueError, msg=f"{field}={bad!r}"):
                    calc.excavator_lighting(**{**EX_DEFAULT, field: bad})
            with self.assertRaises(ValueError, msg=f"utilization_factor={bad!r}"):
                calc.excavator_lighting(**{**EX_DEFAULT, "utilization_factor": bad})
            with self.assertRaises(ValueError, msg=f"beam={bad!r}"):
                calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": bad})
            with self.assertRaises(ValueError, msg=f"mount={bad!r}"):
                calc.excavator_lighting(**{**EX_DEFAULT, "mounting_height_m": bad})
        for bad in [1.0000001, 2, 10, float("inf")]:
            with self.assertRaises(ValueError):
                calc.excavator_lighting(**{**EX_DEFAULT, "utilization_factor": bad})
        for bad in [180, 181, 360]:
            with self.assertRaises(ValueError):
                calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": bad})
        # Boundary values that are valid.
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "utilization_factor": 1})["lamps_required"], 2)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": 179.5})["beam_angle_deg"], 179.5)
        self.assertEqual(calc.excavator_lighting(**{**EX_DEFAULT, "utilization_factor": 0.001})["utilization_factor"], 0.001)

    def test_lists_are_independent_copies(self):
        first = calc.excavator_lighting(**EX_DEFAULT)
        first["assumptions"].append("tampered")
        first["warnings"].clear()
        second = calc.excavator_lighting(**EX_DEFAULT)
        self.assertEqual(len(second["assumptions"]), 6)
        self.assertEqual(len(second["warnings"]), 6)
        self.assertNotIn("tampered", second["assumptions"])
        self.assertIsInstance(calc.EXCAVATOR_ASSUMPTIONS, tuple)
        self.assertIsInstance(calc.EXCAVATOR_WARNINGS, tuple)

    def test_inputs_are_not_mutated(self):
        options = copy.deepcopy(EX_DEFAULT)
        snapshot = copy.deepcopy(options)
        calc.excavator_lighting(**options)
        self.assertEqual(options, snapshot)


# --------------------------------------------------------------------------- #
# Cross-language parity with the JavaScript engine (src/engine.js)            #
# --------------------------------------------------------------------------- #

NODE = shutil.which("node")

PARITY_JS = r"""
const E = require('./src/engine.js');
const out = {};
const run = (name, fn) => { out[name] = fn(); };

run('photometry', () => ({
  luxAtDistance: [E.luxAtDistance(632275.44, 10), E.luxAtDistance(1000, 10, 60), E.luxAtDistance(800, 3.5, 25)],
  distanceForLux: [E.distanceForLux(12000, 5), E.distanceForLux(10000, 25, 60)],
  luxToIntensity: [E.luxToIntensity(50, 4), E.luxToIntensity(5, 10, 60)],
  averageCandelaFromLumens: [E.averageCandelaFromLumens(10000, 60), E.averageCandelaFromLumens(1000, 120)],
}));
run('beam', () => ({
  beamAngleFromWidth: [E.beamAngleFromWidth(10, 2), E.beamAngleFromWidth(10, 10), E.beamAngleFromWidth(1, 2)],
  widthFromBeamAngle: [E.widthFromBeamAngle(10, 60), E.widthFromBeamAngle(10, 90), E.widthFromBeamAngle(7.5, 89.5)],
  spread60: E.beamSpread(10, 60),
  spread90: E.beamGeometry(7.5, 90),
}));
run('electrical', () => ({
  resistivity: [
    E.resistivityAtTemperature(), E.resistivityAtTemperature('copper', 60),
    E.resistivityAtTemperature('aluminium', 60), E.resistivityAtTemperature('aluminium', -10),
    E.resistivityAtTemperature('Copper', 0),
  ],
  vdDefault: E.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 }),
  vd24: E.voltageDrop({ voltage: 24, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 }),
  vdPrecedence: E.voltageDrop({ voltage: 12, powerW: 999, currentA: 2, oneWayLengthM: 5, areaMm2: 2.5 }),
  vdAl: E.voltageDrop({ voltage: 24, currentA: 10, oneWayLengthM: 12.5, areaMm2: 6, material: 'aluminium', temperatureC: 60, conductorPairs: 2 }),
  minArea: [
    E.minimumAreaForDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, maxDropPercent: 2.5 }),
    E.minimumAreaForDrop({ voltage: 24, powerW: 80, oneWayLengthM: 12, maxDropPercent: 3, material: 'aluminium', temperatureC: 70, conductorPairs: 2 }),
    E.minimumAreaForDrop({ voltage: 12, currentA: 8, powerW: 999, oneWayLengthM: 5, maxDropPercent: 2.5 }),
  ],
  ampDrawPower: [E.ampDraw(46, 12), E.ampDraw(46, 24), E.ampDraw(46, 48), E.ampDraw({ voltage: 12, powerW: 46 })],
  ampDrawResistance: E.ampDraw({ voltage: 12, resistanceOhm: 6 }),
  currentFromResistance: [E.currentFromResistance(12, 6), E.resistanceCurrent(12, 4)],
  wattsFromAmps: [E.wattsFromAmps(10, 24), E.wattsFromAmps(46 / 12, 12)],
}));
run('lightBar', () => ({
  perMetre1: E.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20 }),
  perMetre2: E.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, quantity: 2 }),
  total1: E.lightBarPower({ lengthM: 5, voltage: 24, totalPowerW: 100 }),
  total3: E.lightBarPower({ lengthM: 5, voltage: 24, totalPowerW: 100, quantity: 3 }),
  mixed: E.lightBarPower({ lengthM: 2.5, voltage: 12, powerPerMeterW: 9.6, quantity: 4 }),
  mixedTotal: E.lightBarPower({ lengthM: 2.5, voltage: 12, totalPowerW: 24, quantity: 4 }),
}));
run('excavator', () => ({
  full: E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 0.7, beamAngleDeg: 60, mountingHeightM: 6 }),
  minimal: E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24 }),
  uf1: E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 1 }),
  ufLow: E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: 0.3 }),
  dust210: E.excavatorLighting({ targetLux: 210, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24 }),
  tiny: E.excavatorLighting({ targetLux: 50, areaLengthM: 1, areaWidthM: 1, lampLumens: 10000, lampDrawW: 50, voltage: 24 }),
  wide: E.excavatorLighting({ targetLux: 350, areaLengthM: 45, areaWidthM: 12, lampLumens: 12000, lampDrawW: 30, voltage: 12, utilizationFactor: 0.55, beamAngleDeg: 90, mountingHeightM: 7.5 }),
}));
process.stdout.write(JSON.stringify(out));
"""


def _js_to_snake(name: str) -> str:
    chars: list[str] = []
    for ch in name:
        if ch.isupper():
            chars.append("_" + ch.lower())
        else:
            chars.append(ch)
    return "".join(chars)


# JS object keys whose Python mirror uses a different spelling for the same quantity.
KEY_ALIASES = {"voltage": "voltage_v"}


def _js_keys_to_snake(mapping: dict) -> dict:
    return {KEY_ALIASES.get(_js_to_snake(k), _js_to_snake(k)): v for k, v in mapping.items()}


@unittest.skipUnless(NODE, "Node.js not available; cross-language parity test skipped")
class TestJavaScriptPythonParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        proc = subprocess.run(
            [NODE, "-e", PARITY_JS],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=60,
            check=False,
        )
        if proc.returncode != 0:
            raise AssertionError(f"Node parity fixture failed: {proc.stderr[:2000]}")
        cls.js = json.loads(proc.stdout)

    def assertSameNumbers(self, py_value, js_value, path="value"):
        """Recursively compare dict/list/scalar structures with numeric tolerance."""
        if isinstance(js_value, dict):
            self.assertIsInstance(py_value, dict, path)
            js_snake = _js_keys_to_snake(js_value)
            self.assertEqual(set(js_snake), set(py_value), f"{path}: key sets differ")
            for key, value in js_snake.items():
                self.assertSameNumbers(py_value[key], value, f"{path}.{key}")
        elif isinstance(js_value, list):
            self.assertIsInstance(py_value, (list, tuple), path)
            self.assertEqual(len(py_value), len(js_value), f"{path}: length")
            for i, (p, j) in enumerate(zip(py_value, js_value)):
                self.assertSameNumbers(p, j, f"{path}[{i}]")
        elif isinstance(js_value, bool) or isinstance(py_value, bool):
            self.assertEqual(py_value, js_value, path)
        elif isinstance(js_value, (int, float)) or isinstance(py_value, (int, float)):
            self.assertIsInstance(py_value, (int, float), f"{path}: {py_value!r} is not numeric")
            # Shared double precision; tolerate at most a few ulps from operation ordering.
            self.assertAlmostEqual(py_value, js_value, delta=1e-11 * max(1.0, abs(js_value)), msg=f"{path}: py={py_value!r} js={js_value!r}")
        elif isinstance(js_value, str):
            self.assertEqual(py_value, js_value, path)
        else:
            self.assertIs(py_value, js_value, path)

    def test_photometry_parity(self):
        js = self.js["photometry"]
        self.assertSameNumbers(
            [calc.lux_at_distance(632275.44, 10), calc.lux_at_distance(1000, 10, 60), calc.lux_at_distance(800, 3.5, 25)],
            js["luxAtDistance"], "photometry.luxAtDistance",
        )
        self.assertSameNumbers(
            [calc.distance_for_lux(12000, 5), calc.distance_for_lux(10000, 25, 60)], js["distanceForLux"], "photometry.distanceForLux",
        )
        self.assertSameNumbers(
            [calc.lux_to_intensity(50, 4), calc.lux_to_intensity(5, 10, 60)], js["luxToIntensity"], "photometry.luxToIntensity",
        )
        self.assertSameNumbers(
            [calc.average_candela_from_lumens(10000, 60), calc.average_candela_from_lumens(1000, 120)],
            js["averageCandelaFromLumens"], "photometry.averageCandelaFromLumens",
        )

    def test_beam_parity(self):
        js = self.js["beam"]
        self.assertSameNumbers(
            [calc.beam_angle_from_width(10, 2), calc.beam_angle_from_width(10, 10), calc.beam_angle_from_width(1, 2)],
            js["beamAngleFromWidth"], "beam.beamAngleFromWidth",
        )
        self.assertSameNumbers(
            [calc.width_from_beam_angle(10, 60), calc.width_from_beam_angle(10, 90), calc.width_from_beam_angle(7.5, 89.5)],
            js["widthFromBeamAngle"], "beam.widthFromBeamAngle",
        )
        self.assertSameNumbers(calc.beam_spread(10, 60), js["spread60"], "beam.spread60")
        self.assertSameNumbers(calc.beam_geometry(7.5, 90), js["spread90"], "beam.spread90")
        self.assertEqual(calc.beam_spread(10, 60), calc.beam_geometry(10, 60))

    def test_electrical_parity(self):
        js = self.js["electrical"]
        self.assertSameNumbers(
            [
                calc.resistivity_at_temperature(), calc.resistivity_at_temperature("copper", 60),
                calc.resistivity_at_temperature("aluminium", 60), calc.resistivity_at_temperature("aluminium", -10),
                calc.resistivity_at_temperature("Copper", 0),
            ],
            js["resistivity"], "electrical.resistivity",
        )
        # Python voltage_drop keeps its original six snake keys; JS adds resistivity and loop length.
        js_default = js["vdDefault"]
        self.assertNotIn("resistivity_ohm_mm2_per_m", calc.voltage_drop(12, 5, 2.5, power_w=46))
        self.assertEqual(js_default["resistivityOhmMm2PerM"], 0.01724)
        self.assertEqual(js_default["totalConductorLengthM"], 10)
        self.assertSameNumbers(calc.voltage_drop(12, 5, 2.5, power_w=46), {k: v for k, v in js_default.items() if k not in ("resistivityOhmMm2PerM", "totalConductorLengthM")}, "vdDefault")
        self.assertSameNumbers(calc.voltage_drop(24, 5, 2.5, power_w=46), {k: v for k, v in js["vd24"].items() if k not in ("resistivityOhmMm2PerM", "totalConductorLengthM")}, "vd24")
        self.assertSameNumbers(calc.voltage_drop(12, 5, 2.5, power_w=999, current_a=2), {k: v for k, v in js["vdPrecedence"].items() if k not in ("resistivityOhmMm2PerM", "totalConductorLengthM")}, "vdPrecedence")
        self.assertSameNumbers(
            calc.voltage_drop(24, 12.5, 6, current_a=10, material="aluminium", temperature_c=60, conductor_pairs=2),
            {k: v for k, v in js["vdAl"].items() if k not in ("resistivityOhmMm2PerM", "totalConductorLengthM")},
            "vdAl",
        )
        self.assertSameNumbers(
            [
                calc.minimum_area_for_drop(12, 5, 2.5, power_w=46),
                calc.minimum_area_for_drop(24, 12, 3, power_w=80, material="aluminium", temperature_c=70, conductor_pairs=2),
                calc.minimum_area_for_drop(12, 5, 2.5, current_a=8, power_w=999),
            ],
            js["minArea"], "electrical.minArea",
        )
        self.assertSameNumbers(
            [calc.amp_draw(46, 12), calc.amp_draw(46, 24), calc.amp_draw(46, 48), calc.amp_draw(voltage_v=12, power_w=46)],
            js["ampDrawPower"], "electrical.ampDrawPower",
        )
        self.assertSameNumbers(calc.amp_draw(voltage_v=12, resistance_ohm=6), js["ampDrawResistance"], "electrical.ampDrawResistance")
        self.assertSameNumbers([calc.current_from_resistance(12, 6), calc.resistance_current(12, 4)], js["currentFromResistance"], "electrical.currentFromResistance")
        self.assertSameNumbers([calc.watts_from_amps(10, 24), calc.watts_from_amps(46 / 12, 12)], js["wattsFromAmps"], "electrical.wattsFromAmps")

    def test_light_bar_parity(self):
        js = self.js["lightBar"]
        cases = {
            "perMetre1": calc.light_bar_power(5, 12, power_per_meter_w=20),
            "perMetre2": calc.light_bar_power(5, 12, power_per_meter_w=20, quantity=2),
            "total1": calc.light_bar_power(5, 24, total_power_w=100),
            "total3": calc.light_bar_power(5, 24, total_power_w=100, quantity=3),
            "mixed": calc.light_bar_power(2.5, 12, power_per_meter_w=9.6, quantity=4),
            "mixedTotal": calc.light_bar_power(2.5, 12, total_power_w=24, quantity=4),
        }
        for name, py in cases.items():
            with self.subTest(case=name):
                # Compare all numeric outputs and warning/assumption counts; wording may be localised differently.
                numeric = {k: v for k, v in py.items() if k not in ("assumptions", "warnings")}
                expected = {k: v for k, v in js[name].items() if k not in ("assumptions", "warnings")}
                self.assertSameNumbers(numeric, expected, f"lightBar.{name}")
                self.assertEqual(len(py["assumptions"]), len(js[name]["assumptions"]))
                self.assertEqual(len(py["warnings"]), len(js[name]["warnings"]))
        self.assertEqual(cases["mixed"], cases["mixedTotal"])

    def test_excavator_parity(self):
        js = self.js["excavator"]
        py_cases = {
            "full": calc.excavator_lighting(**EX_DEFAULT),
            "minimal": calc.excavator_lighting(100, 20, 10, 10000, 50, 24),
            "uf1": calc.excavator_lighting(100, 20, 10, 10000, 50, 24, utilization_factor=1),
            "ufLow": calc.excavator_lighting(100, 20, 10, 10000, 50, 24, utilization_factor=0.3),
            "dust210": calc.excavator_lighting(210, 20, 10, 10000, 50, 24),
            "tiny": calc.excavator_lighting(50, 1, 1, 10000, 50, 24),
            "wide": calc.excavator_lighting(350, 45, 12, 12000, 30, 12, utilization_factor=0.55, beam_angle_deg=90, mounting_height_m=7.5),
        }
        for name, py in py_cases.items():
            with self.subTest(case=name):
                # Numeric and null fields must match exactly; assumption/warning
                # wording is maintained separately per language (checked by count).
                numeric_py = {k: v for k, v in py.items() if k not in ("assumptions", "warnings")}
                numeric_js = {k: v for k, v in js[name].items() if k not in ("assumptions", "warnings")}
                self.assertSameNumbers(numeric_py, numeric_js, f"excavator.{name}")
                self.assertEqual(len(py["assumptions"]), len(js[name]["assumptions"]))
                self.assertEqual(len(py["warnings"]), len(js[name]["warnings"]))
        # All seven diagnostic fields are null in both languages when beam/mount are omitted.
        for key in ["beamAngleDeg", "mountingHeightM", "coverageDiameterM", "coverageRadiusM", "coverageAreaM2", "averageCandelaCd", "estimatedAxisLuxLx"]:
            self.assertIsNone(js["minimal"][key], key)
            self.assertIsNotNone(js["full"][key], key)

    def test_error_contract_parity(self):
        """Both engines reject the same invalid categories (Error name may differ: RangeError vs ValueError)."""
        js_errors = r"""
        const E = require('./src/engine.js');
        const out = {};
        const bad = { opt: [0, -1, NaN, Infinity, -Infinity, '12', null, true, [], {}] };
        const count = (fn) => { let n = 0; try { fn(); } catch (e) { n = (e instanceof RangeError || e instanceof TypeError || e instanceof Error) ? 1 : 0; } return n; };
        for (const v of bad.opt.concat([undefined])) {
            out['vd_voltage_' + String(v)] = count(() => E.voltageDrop({ voltage: v, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 }));
            out['vd_length_' + String(v)] = count(() => E.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: v, areaMm2: 2.5 }));
            out['vd_area_' + String(v)] = count(() => E.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: v }));
            out['vd_power_' + String(v)] = count(() => E.voltageDrop({ voltage: 12, powerW: v, oneWayLengthM: 5, areaMm2: 2.5 }));
            out['vd_current_' + String(v)] = count(() => E.voltageDrop({ voltage: 12, powerW: 46, currentA: v, oneWayLengthM: 5, areaMm2: 2.5 }));
            out['vd_pairs_' + String(v)] = count(() => E.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5, conductorPairs: v }));
            out['vd_quantity_none'] = 0;
            out['rho_T_' + String(v)] = count(() => E.resistivityAtTemperature('copper', v));
            out['bar_len_' + String(v)] = count(() => E.lightBarPower({ lengthM: v, voltage: 12, powerPerMeterW: 20 }));
            out['bar_volt_' + String(v)] = count(() => E.lightBarPower({ lengthM: 5, voltage: v, powerPerMeterW: 20 }));
            out['bar_pm_' + String(v)] = count(() => E.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: v }));
            out['bar_total_' + String(v)] = count(() => E.lightBarPower({ lengthM: 5, voltage: 12, totalPowerW: v }));
            out['bar_qty_' + String(v)] = count(() => E.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, quantity: v }));
            for (const field of ['targetLux', 'areaLengthM', 'areaWidthM', 'lampLumens', 'lampDrawW', 'voltage']) {
                out['ex_' + field + '_' + String(v)] = count(() => E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, [field]: v }));
            }
            out['ex_uf_' + String(v)] = count(() => E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, utilizationFactor: v }));
            out['ex_beam_' + String(v)] = count(() => E.excavatorLighting({ targetLux: 100, areaLengthM: 20, areaWidthM: 10, lampLumens: 10000, lampDrawW: 50, voltage: 24, beamAngleDeg: v, mountingHeightM: 6 }));
            out['ex_x_angle_' + String(v)] = count(() => E.widthFromBeamAngle(10, v));
            out['ex_x_width_' + String(v)] = count(() => E.beamAngleFromWidth(10, v));
            out['ex_x_spread_' + String(v)] = count(() => E.beamSpread(10, v));
            out['ex_x_cd_' + String(v)] = count(() => E.averageCandelaFromLumens(1000, v));
            out['ex_x_dist_' + String(v)] = count(() => E.luxAtDistance(1000, v));
        }
        process.stdout.write(JSON.stringify(out));
        """
        proc = subprocess.run([NODE, "-e", js_errors], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", timeout=60, check=False)
        self.assertEqual(proc.returncode, 0, proc.stderr[:2000])
        js = json.loads(proc.stdout)

        values = [0, -1, float("nan"), float("inf"), float("-inf"), "12", None, True, [], {}, object()]
        errors_js = True

        def py_raises(fn):
            try:
                fn()
            except (ValueError, TypeError):
                return 1
            return 0

        def key(label, value):
            # Reproduce JavaScript's String(value) so keys match the fixture generated by Node.
            if value is None:
                return label + "_null"
            if isinstance(value, bool):
                return label + ("_true" if value else "_false")
            if isinstance(value, float):
                if math.isnan(value):
                    return label + "_NaN"
                if math.isinf(value):
                    return label + ("_Infinity" if value > 0 else "_-Infinity")
                if value == 0:
                    return label + "_0"
                return label + "_" + str(int(value) if value == int(value) else value)
            if isinstance(value, list):
                return label + "_"  # [].toString() === ''
            if isinstance(value, dict) or type(value) is object:
                return label + "_[object Object]"
            return label + "_" + str(value)

        py = {}
        for v in values:
            base_vd = dict(voltage=12, power_w=46, one_way_length_m=5, area_mm2=2.5)
            py[key("vd_voltage", v)] = py_raises(lambda v=v: calc.voltage_drop(**{**base_vd, "voltage": v}))
            py[key("vd_length", v)] = py_raises(lambda v=v: calc.voltage_drop(**{**base_vd, "one_way_length_m": v}))
            py[key("vd_area", v)] = py_raises(lambda v=v: calc.voltage_drop(**{**base_vd, "area_mm2": v}))
            py[key("vd_power", v)] = py_raises(lambda v=v: calc.voltage_drop(**{**base_vd, "power_w": v}))
            py[key("vd_current", v)] = py_raises(lambda v=v: calc.voltage_drop(**{**base_vd, "current_a": v}))
            py[key("vd_pairs", v)] = py_raises(lambda v=v: calc.voltage_drop(**{**base_vd, "conductor_pairs": v}))
            py[key("rho_T", v)] = py_raises(lambda v=v: calc.resistivity_at_temperature("copper", v))
            py[key("bar_len", v)] = py_raises(lambda v=v: calc.light_bar_power(v, 12, power_per_meter_w=20))
            py[key("bar_volt", v)] = py_raises(lambda v=v: calc.light_bar_power(5, v, power_per_meter_w=20))
            py[key("bar_pm", v)] = py_raises(lambda v=v: calc.light_bar_power(5, 12, power_per_meter_w=v))
            py[key("bar_total", v)] = py_raises(lambda v=v: calc.light_bar_power(5, 12, total_power_w=v))
            py[key("bar_qty", v)] = py_raises(lambda v=v: calc.light_bar_power(5, 12, power_per_meter_w=20, quantity=v))
            for field in ["target_lux", "area_length_m", "area_width_m", "lamp_lumens", "lamp_draw_w", "voltage_v"]:
                py[key("ex_" + {"target_lux": "targetLux", "area_length_m": "areaLengthM", "area_width_m": "areaWidthM", "lamp_lumens": "lampLumens", "lamp_draw_w": "lampDrawW", "voltage_v": "voltage"}[field], v)] = py_raises(
                    lambda v=v, field=field: calc.excavator_lighting(**{**EX_DEFAULT, field: v})
                )
            py[key("ex_uf", v)] = py_raises(lambda v=v: calc.excavator_lighting(**{**EX_DEFAULT, "utilization_factor": v}))
            py[key("ex_beam", v)] = py_raises(lambda v=v: calc.excavator_lighting(**{**EX_DEFAULT, "beam_angle_deg": v}))
            py[key("ex_x_angle", v)] = py_raises(lambda v=v: calc.width_from_beam_angle(10, v))
            py[key("ex_x_width", v)] = py_raises(lambda v=v: calc.beam_angle_from_width(10, v))
            py[key("ex_x_spread", v)] = py_raises(lambda v=v: calc.beam_spread(10, v))
            py[key("ex_x_cd", v)] = py_raises(lambda v=v: calc.average_candela_from_lumens(1000, v))
            py[key("ex_x_dist", v)] = py_raises(lambda v=v: calc.lux_at_distance(1000, v))

        mismatches = []
        for name, expected_raise in py.items():
            actual = js.get(name)
            if actual is None:
                mismatches.append(f"{name}: missing JS counterpart")
            elif actual != expected_raise:
                mismatches.append(f"{name}: js_raises={actual} py_raises={expected_raise}")
        # Documented idiom difference: Python has no `undefined`, so its optional
        # keyword arguments use None for "not supplied". voltage_drop(...,
        # power_w=46, current_a=None) is therefore the valid power-mode call in
        # Python, while JavaScript's voltageDrop({powerW: 46, currentA: null})
        # treats null as a supplied non-number (currentA takes precedence) and
        # throws RangeError. Passing an omitted keyword in Python is equivalent
        # to JavaScript's undefined / absent property, which both accept.
        self.assertEqual(mismatches, ["vd_current_null: js_raises=1 py_raises=0"])
        self.assertEqual(js["vd_current_undefined"], 0)
        # Python: None current_a falls back to power_w; a numeric power_w is valid.
        fallback = calc.voltage_drop(12, 5, 2.5, power_w=46, current_a=None)
        self.assertEqual(fallback["current_a"], 46 / 12)
        self.assertEqual(fallback, calc.voltage_drop(12, 5, 2.5, power_w=46))
        # A None power_w with current_a supplied is likewise "not supplied".
        self.assertEqual(calc.voltage_drop(12, 5, 2.5, power_w=None, current_a=2)["current_a"], 2.0)
        # A null currentA alongside NO alternative is rejected by both engines (different error types only).
        self.assertEqual(js["vd_current_null"], 1)
        with self.assertRaises(ValueError):
            calc.voltage_drop(12, 5, 2.5, current_a=None)
        self.assertEqual(len([v for v in js.values() if v == 1]) >= 1, True)


if __name__ == "__main__":
    unittest.main()
