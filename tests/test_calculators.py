import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import calculators  # noqa: E402


class PhotometryTests(unittest.TestCase):
    def test_distance_for_one_lux(self):
        self.assertAlmostEqual(calculators.distance_for_lux(12000, 1), math.sqrt(12000), places=6)

    def test_distance_for_five_lux(self):
        self.assertAlmostEqual(calculators.distance_for_lux(12000, 5), math.sqrt(2400), places=6)

    def test_beam_angle_from_width(self):
        self.assertAlmostEqual(calculators.beam_angle_from_width(10, 10), 53.130102, places=5)

    def test_lux_at_angled_surface(self):
        self.assertAlmostEqual(calculators.lux_at_distance(1000, 10, 60), 5, places=6)


class VoltageDropTests(unittest.TestCase):
    def test_12v_46w_example(self):
        result = calculators.voltage_drop(voltage=12, power_w=46, one_way_length_m=5, area_mm2=2.5)
        self.assertAlmostEqual(result["current_a"], 3.833333, places=5)
        self.assertAlmostEqual(result["resistance_ohm"], 0.06896, places=5)
        self.assertAlmostEqual(result["voltage_drop_v"], 0.264342, places=5)
        self.assertAlmostEqual(result["voltage_drop_percent"], 2.20285, places=4)

    def test_24v_46w_example(self):
        result = calculators.voltage_drop(voltage=24, power_w=46, one_way_length_m=5, area_mm2=2.5)
        self.assertAlmostEqual(result["current_a"], 1.916667, places=5)
        self.assertAlmostEqual(result["voltage_drop_v"], 0.132171, places=5)
        self.assertAlmostEqual(result["voltage_drop_percent"], 0.55071, places=4)

    def test_temperature_increases_resistance(self):
        cold = calculators.resistivity_at_temperature("copper", 20)
        hot = calculators.resistivity_at_temperature("copper", 60)
        self.assertGreater(hot, cold)


if __name__ == "__main__":
    unittest.main()
