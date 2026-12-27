import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import scale_score, score_payload, content_counts


class ScaleScoreTest(unittest.TestCase):
    def test_bounds(self):
        self.assertEqual(scale_score(0, 20), 5)
        self.assertEqual(scale_score(20, 20), 495)
        self.assertEqual(scale_score(0, 0), 5)

    def test_clamps_over_total(self):
        self.assertEqual(scale_score(99, 20), 495)

    def test_payload_total(self):
        result = score_payload({
            "listening_correct": 10, "listening_total": 20,
            "reading_correct": 20, "reading_total": 20,
        })
        self.assertEqual(result["reading"], 495)
        self.assertEqual(result["total"], result["listening"] + 495)
        self.assertLessEqual(result["total"], 990)


class ContentTest(unittest.TestCase):
    def test_sample_content_exists(self):
        counts = content_counts()
        self.assertGreaterEqual(counts.get("questions", 0), 100)
        self.assertGreaterEqual(counts.get("vocab", 0), 60)


if __name__ == "__main__":
    unittest.main()
