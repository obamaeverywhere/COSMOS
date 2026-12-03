import unittest

import cv2
import numpy as np

from backend.vision.hand_tracker import HandObservation, Landmark
from backend.vision.motion import OpenCVMotionAnalyzer
from test_gesture_classification import hand_fixture


def observation(pose: str = "open") -> HandObservation:
    return HandObservation(
        landmarks=tuple(
            Landmark(point.x, point.y, point.z) for point in hand_fixture(pose)
        ),
        handedness="Right",
        confidence=0.98,
    )


class OpenCVMotionTests(unittest.TestCase):
    def test_frame_difference_detects_movement(self) -> None:
        analyzer = OpenCVMotionAnalyzer()
        still = np.zeros((480, 640, 3), dtype=np.uint8)
        moved = still.copy()
        cv2.rectangle(moved, (100, 100), (180, 180), (255, 255, 255), -1)

        self.assertFalse(
            analyzer.analyze(still, (), timestamp_ms=33).motion_active
        )
        result = analyzer.analyze(moved, (), timestamp_ms=66)

        self.assertTrue(result.motion_active)
        self.assertGreater(result.motion_ratio, 0)
        self.assertGreater(cv2.countNonZero(result.motion_mask), 0)

    def test_landmark_mask_produces_contour_finger_estimate(self) -> None:
        image = np.zeros((480, 640, 3), dtype=np.uint8)
        analyzer = OpenCVMotionAnalyzer()

        open_hand = analyzer.analyze(
            image,
            (observation("open"),),
            timestamp_ms=33,
        ).hands[0]
        fist = OpenCVMotionAnalyzer().analyze(
            image,
            (observation("fist"),),
            timestamp_ms=33,
        ).hands[0]

        self.assertEqual(open_hand.finger_count, 5)
        self.assertGreaterEqual(len(open_hand.hull), 3)
        self.assertGreater(len(open_hand.defects), 0)
        self.assertLessEqual(fist.finger_count, 3)

    def test_hand_region_optical_flow_reports_horizontal_motion(self) -> None:
        rng = np.random.default_rng(42)
        first = rng.integers(0, 256, (480, 640, 3), dtype=np.uint8)
        transform = np.float32([[1, 0, 6], [0, 1, 0]])
        second = cv2.warpAffine(first, transform, (640, 480))
        analyzer = OpenCVMotionAnalyzer()
        hand = observation()

        analyzer.analyze(first, (hand,), timestamp_ms=33)
        result = analyzer.analyze(second, (hand,), timestamp_ms=66)

        self.assertGreater(result.hands[0].flow_velocity[0], 0)
        self.assertGreater(len(result.hands[0].flow_vectors), 0)


if __name__ == "__main__":
    unittest.main()
