#!/usr/bin/env python3
"""Focused unit and integration tests for scripts/convert_public_trial.py."""

import hashlib
import json
import os
import shutil
import tempfile
import unittest

import convert_public_trial as conv


REAL_INPUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "data", "raw", "scherpereel", "AB01", "squats_1_0lbs")
)


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class TestConvertPublicTrial(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="kneeup_03a_test_")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def _write_csv(self, directory: str, filename: str, text: str) -> str:
        path = os.path.join(directory, filename)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        return path

    def test_valid_real_motion_trial_and_signal_separation(self):
        out_dir = os.path.join(self.tmp, "out")
        prov = conv.convert_trial(
            input_dir=REAL_INPUT_DIR,
            subject_id="AB01",
            trial_id="squats_1_0lbs",
            session_id="scherpereel-v1",
            activity="standup",
            angle_unit="deg",
            angle_convention="opensim_neg_flexion",
            out_dir=out_dir,
        )
        self.assertEqual(prov["output_row_count"], 2501)
        self.assertEqual(prov["duration_ms"], 12500.0)
        self.assertEqual(prov["timestamp_audit_source"]["non_monotonic_count"], 0)
        self.assertEqual(prov["timestamp_audit_source"]["duplicate_count"], 0)
        self.assertEqual(prov["channel_classification"]["simulated"], [])

        with open(os.path.join(out_dir, "AB01_squats_1_0lbs_kneeup.json"), "r", encoding="utf-8") as f:
            doc = json.load(f)
        self.assertEqual(doc["version"], 2)
        self.assertEqual(doc["config"], {"virtual": False})
        r0 = doc["rows"][0]
        self.assertEqual(r0["data_origin"], "public_real")
        self.assertIsNone(r0["pose_confidence"])
        self.assertIsNone(r0["pressure_left"])
        self.assertIsNone(r0["pressure_right"])
        self.assertIsNone(r0["pressure_single"])
        self.assertEqual(r0["pressure_source"], "none")
        self.assertIsNone(r0["derived_left_angular_velocity"])
        self.assertNotIn("emg", r0)
        # Verify exact angle transform: 180 + opensim negative flexion
        self.assertAlmostEqual(r0["left_knee_angle"], 180.0 + r0["source_knee_angle_l_deg"], places=5)
        self.assertAlmostEqual(r0["right_knee_angle"], 180.0 + r0["source_knee_angle_r_deg"], places=5)
        # Verify derived angular velocity at frame 1 matches backward finite difference
        r1 = doc["rows"][1]
        expected_v = (r1["left_knee_angle"] - r0["left_knee_angle"]) / 0.005
        self.assertAlmostEqual(r1["derived_left_angular_velocity"], expected_v, places=2)

    def test_deterministic_conversion(self):
        out1 = os.path.join(self.tmp, "out1")
        out2 = os.path.join(self.tmp, "out2")
        for out in (out1, out2):
            conv.convert_trial(
                input_dir=REAL_INPUT_DIR,
                subject_id="AB01",
                trial_id="squats_1_0lbs",
                session_id="scherpereel-v1",
                activity="standup",
                angle_unit="deg",
                angle_convention="opensim_neg_flexion",
                out_dir=out,
            )
        for fn in ("AB01_squats_1_0lbs_kneeup.json", "AB01_squats_1_0lbs_kneeup.csv", "AB01_squats_1_0lbs_provenance.json"):
            self.assertEqual(sha256_file(os.path.join(out1, fn)), sha256_file(os.path.join(out2, fn)))

    def test_missing_optional_modalities_and_blank_angle_preserved(self):
        in_dir = os.path.join(self.tmp, "in_opt")
        os.makedirs(in_dir)
        self._write_csv(
            in_dir,
            "S1_t1_angle.csv",
            "time,knee_angle_l,knee_angle_r\n0.0,-10.0,-12.0\n0.01,, -14.0\n0.02,-20.0,-22.0\n",
        )
        out_dir = os.path.join(self.tmp, "out_opt")
        prov = conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", out_dir)
        self.assertEqual(prov["missing_counts"]["left_knee_angle"], 1)
        with open(os.path.join(out_dir, "S1_t1_kneeup.json"), "r", encoding="utf-8") as f:
            rows = json.load(f)["rows"]
        # No silent interpolation!
        self.assertIsNone(rows[1]["left_knee_angle"])
        self.assertIsNone(rows[1]["derived_left_angular_velocity"])
        self.assertIsNone(rows[2]["derived_left_angular_velocity"])
        self.assertIsNone(rows[0]["source_activity_flag_l"])
        self.assertIsNone(rows[0]["source_knee_velocity_l_deg_s"])

    def test_missing_required_file_or_column(self):
        in_dir = os.path.join(self.tmp, "in_req")
        os.makedirs(in_dir)
        with self.assertRaises(conv.ConversionError):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", os.path.join(self.tmp, "o1"))
        self._write_csv(in_dir, "S1_t1_angle.csv", "time,knee_angle_r\n0.0,-10.0\n")
        with self.assertRaises(conv.ConversionError):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", os.path.join(self.tmp, "o2"))

    def test_non_monotonic_timestamps_rejected(self):
        in_dir = os.path.join(self.tmp, "in_nm")
        os.makedirs(in_dir)
        self._write_csv(in_dir, "S1_t1_angle.csv", "time,knee_angle_l,knee_angle_r\n0.0,-10,-10\n0.02,-12,-12\n0.01,-14,-14\n")
        with self.assertRaisesRegex(conv.ConversionError, "non-monotonic"):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", os.path.join(self.tmp, "o3"))

    def test_duplicate_timestamps_rejected(self):
        in_dir = os.path.join(self.tmp, "in_dup")
        os.makedirs(in_dir)
        self._write_csv(in_dir, "S1_t1_angle.csv", "time,knee_angle_l,knee_angle_r\n0.0,-10,-10\n0.01,-12,-12\n0.01,-14,-14\n")
        with self.assertRaisesRegex(conv.ConversionError, "duplicate"):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", os.path.join(self.tmp, "o4"))

    def test_invalid_unit_activity_and_convention_rejected(self):
        in_dir = os.path.join(self.tmp, "in_unit")
        os.makedirs(in_dir)
        self._write_csv(in_dir, "S1_t1_angle.csv", "time,knee_angle_l,knee_angle_r\n0.0,65.0,64.0\n")
        with self.assertRaisesRegex(conv.ConversionError, "Unsupported angle unit"):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "rad", "opensim_neg_flexion", os.path.join(self.tmp, "o5"))
        with self.assertRaisesRegex(conv.ConversionError, "Unsupported activity"):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "jumping", "deg", "opensim_neg_flexion", os.path.join(self.tmp, "o6"))
        with self.assertRaisesRegex(conv.ConversionError, "Unsupported angle convention"):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "bogus", os.path.join(self.tmp, "o7"))
        with self.assertRaisesRegex(conv.ConversionError, "expects <= ~20 deg"):
            conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", os.path.join(self.tmp, "o8"))

    def test_invalid_numeric_values_rejected(self):
        for bad in ("NaN", "inf", "abc"):
            in_dir = os.path.join(self.tmp, f"in_bad_{bad}")
            os.makedirs(in_dir)
            self._write_csv(in_dir, "S1_t1_angle.csv", f"time,knee_angle_l,knee_angle_r\n0.0,{bad},-10\n")
            with self.assertRaises(conv.ConversionError):
                conv.convert_trial(in_dir, "S1", "t1", "sess1", "standup", "deg", "opensim_neg_flexion", os.path.join(self.tmp, f"ob_{bad}"))


if __name__ == "__main__":
    unittest.main()
