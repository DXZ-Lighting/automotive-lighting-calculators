import csv
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import calculators  # noqa: E402

DATA = Path(__file__).resolve().parents[1] / "data"


def rows(name):
    with (DATA / name).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


class ExampleTablesTest(unittest.TestCase):
    def test_throw_distance_rows_match_reference(self):
        checked = 0
        for row in rows("work-light-test-cases.csv"):
            if not row["expected_distance_m"]:
                continue
            result = calculators.distance_for_lux(
                float(row["input_intensity_cd"]),
                float(row["input_target_lux"]),
                float(row["incidence_deg"]),
            )
            # The CSV records published values to a documented rounded precision.
            self.assertAlmostEqual(result, float(row["expected_distance_m"]), delta=0.05, msg=row["case_id"])
            checked += 1
        self.assertEqual(checked, 3)

    def test_current_rows_match_reference(self):
        checked = 0
        for row in rows("work-light-test-cases.csv"):
            if not row["expected_current_a"]:
                continue
            result = float(row["input_power_w"]) / float(row["input_voltage_v"])
            self.assertAlmostEqual(result, float(row["expected_current_a"]), places=5, msg=row["case_id"])
            checked += 1
        self.assertEqual(checked, 2)

    def test_voltage_drop_rows_match_reference(self):
        checked = 0
        for row in rows("voltage-drop-test-cases.csv"):
            result = calculators.voltage_drop(
                voltage=float(row["voltage_v"]),
                power_w=float(row["power_w"]) if row["power_w"] else None,
                current_a=float(row["current_a"]) if row["current_a"] else None,
                one_way_length_m=float(row["one_way_length_m"]),
                area_mm2=float(row["area_mm2"]),
                material=row["material"],
                temperature_c=float(row["temperature_c"]),
            )
            self.assertAlmostEqual(result["voltage_drop_v"], float(row["expected_drop_v"]), delta=1e-5, msg=row["case_id"])
            self.assertAlmostEqual(result["voltage_drop_percent"], float(row["expected_drop_percent"]), delta=1e-4, msg=row["case_id"])
            checked += 1
        self.assertEqual(checked, 3)


if __name__ == "__main__":
    unittest.main()
