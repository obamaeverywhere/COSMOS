import unittest
from dataclasses import dataclass

from backend.gestures.classify import Gesture, classify_hand


@dataclass(frozen=True)
class Point:
    x: float
    y: float
    z: float = 0.0


def hand_fixture(pose: str, scale: float = 1.0) -> tuple[Point, ...]:
    points = [Point(0.5, 0.8) for _ in range(21)]
    wrist = (0.5, 0.8)
    fingers = (
        (0.34, 0.62, 1, 2, 3, 4),
        (0.42, 0.58, 5, 6, 7, 8),
        (0.50, 0.56, 9, 10, 11, 12),
        (0.58, 0.59, 13, 14, 15, 16),
        (0.66, 0.63, 17, 18, 19, 20),
    )
    for finger_number, (base_x, base_y, mcp, pip, dip, tip) in enumerate(fingers):
        points[mcp] = Point(base_x, base_y)
        if pose == "open" or (pose == "neutral" and finger_number in (1, 2)):
            points[pip] = Point(base_x, base_y - 0.18)
            points[dip] = Point(base_x, base_y - 0.3)
            points[tip] = Point(base_x, base_y - 0.43)
        elif pose == "pinch" and finger_number == 1:
            points[pip] = Point(base_x, base_y + 0.03)
            points[dip] = Point(base_x + 0.03, base_y + 0.08)
            points[tip] = Point(0.48, 0.66)
        elif pose == "pinch" and finger_number == 0:
            points[pip] = Point(base_x + 0.1, base_y + 0.04)
            points[dip] = Point(0.5, 0.67)
            points[tip] = Point(0.49, 0.665)
        else:
            points[pip] = Point(base_x, base_y + 0.05)
            points[dip] = Point(base_x + 0.025, base_y + 0.08)
            points[tip] = Point(base_x + 0.035, base_y + 0.1)

    points[0] = Point(*wrist)
    points[9] = Point(0.5, 0.56)
    if pose == "open":
        points[1] = Point(0.3, 0.68)
        points[2] = Point(0.24, 0.58)
        points[3] = Point(0.2, 0.48)
        points[4] = Point(0.16, 0.38)
    elif pose == "pinch":
        points[1] = Point(0.36, 0.69)
        points[2] = Point(0.42, 0.68)
        points[3] = Point(0.46, 0.67)
        points[4] = Point(0.49, 0.665)
    else:
        points[1] = Point(0.53, 0.68)
        points[2] = Point(0.52, 0.67)
        points[3] = Point(0.37, 0.68)
        points[4] = Point(0.35, 0.67)

    return tuple(
        Point(
            wrist[0] + (point.x - wrist[0]) * scale,
            wrist[1] + (point.y - wrist[1]) * scale,
            point.z * scale,
        )
        for point in points
    )


def classify(pose: str, scale: float = 1.0, confidence: float = 0.98):
    return classify_hand(
        hand_fixture(pose, scale),
        confidence,
        frame_width=640,
        frame_height=480,
    )


class GestureClassificationTests(unittest.TestCase):
    def test_open_palm_requires_all_fingers_extended(self) -> None:
        result = classify("open")
        self.assertEqual(result.gesture, Gesture.OPEN_PALM)
        self.assertEqual(result.extended_fingers, 5)

    def test_closed_fist_has_flexed_fingers_and_no_pinch(self) -> None:
        result = classify("fist")
        self.assertEqual(result.gesture, Gesture.CLOSED_FIST)
        self.assertLessEqual(result.extended_fingers, 1)

    def test_pinch_uses_thumb_index_distance_relative_to_hand_size(self) -> None:
        result = classify("pinch")
        self.assertEqual(result.gesture, Gesture.PINCH)
        self.assertLessEqual(result.pinch_ratio or 1.0, 0.3)

    def test_classification_is_invariant_to_hand_scale(self) -> None:
        for pose in ("open", "fist", "pinch"):
            with self.subTest(pose=pose):
                self.assertEqual(
                    classify(pose, scale=0.65).gesture,
                    classify(pose, scale=1.25).gesture,
                )

    def test_low_confidence_does_not_activate_a_gesture(self) -> None:
        self.assertEqual(
            classify("open", confidence=0.4).gesture,
            Gesture.LOW_CONFIDENCE,
        )

    def test_invalid_landmark_count_is_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "Expected 21"):
            classify_hand(
                hand_fixture("open")[:-1],
                0.98,
                frame_width=640,
                frame_height=480,
            )


if __name__ == "__main__":
    unittest.main()
