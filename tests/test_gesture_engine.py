import unittest
from dataclasses import replace

from backend.config.config import DEFAULT_CONFIG
from backend.gestures.engine import GestureEngine
from backend.gestures.classify import Gesture
from test_gesture_classification import Point, hand_fixture


class Hand:
    def __init__(
        self,
        landmarks: tuple[Point, ...],
        handedness: str = "Right",
        confidence: float = 0.98,
    ) -> None:
        self.landmarks = landmarks
        self.handedness = handedness
        self.confidence = confidence


def translated_hand(pose: str, offset_x: float, handedness: str) -> Hand:
    points = tuple(
        Point(point.x + offset_x, point.y, point.z)
        for point in hand_fixture(pose)
    )
    return Hand(points, handedness)


class GestureEngineTests(unittest.TestCase):
    def setUp(self) -> None:
        config = replace(
            DEFAULT_CONFIG,
            landmark_smoothing_alpha=1.0,
            gesture_start_frames=3,
            gesture_end_frames=2,
            swipe_speed_threshold=0.5,
            swipe_distance_threshold=0.05,
            two_hand_speed_threshold=0.02,
        )
        self.engine = GestureEngine(config)

    def process(
        self,
        hands: tuple[Hand, ...],
        frame: int,
        opencv_finger_counts: tuple[int, ...] | None = None,
        optical_flow_velocities: tuple[tuple[float, float], ...] | None = None,
    ):
        return self.engine.process(
            hands,
            timestamp_ms=frame * 33,
            frame_width=640,
            frame_height=480,
            opencv_finger_counts=opencv_finger_counts,
            optical_flow_velocities=optical_flow_velocities,
        )

    def test_open_palm_requires_debounce_frames(self) -> None:
        hand = Hand(hand_fixture("open"))
        self.assertEqual(self.process((hand,), 1).hands[0].gesture.value, "NEUTRAL")
        self.assertEqual(self.process((hand,), 2).hands[0].gesture.value, "NEUTRAL")
        self.assertEqual(self.process((hand,), 3).hands[0].gesture.value, "OPEN_PALM")

    def test_change_to_new_gesture_is_debounced(self) -> None:
        open_hand = Hand(hand_fixture("open"))
        fist = Hand(hand_fixture("fist"))
        for frame in range(1, 4):
            self.process((open_hand,), frame)
        self.assertEqual(self.process((fist,), 4).hands[0].gesture.value, "OPEN_PALM")
        self.assertEqual(self.process((fist,), 5).hands[0].gesture.value, "OPEN_PALM")
        self.assertEqual(self.process((fist,), 6).hands[0].gesture.value, "CLOSED_FIST")

    def test_neutral_state_releases_after_end_frames(self) -> None:
        open_hand = Hand(hand_fixture("open"))
        neutral_hand = Hand(hand_fixture("neutral"))
        for frame in range(1, 4):
            self.process((open_hand,), frame)
        self.assertEqual(
            self.process((neutral_hand,), 4).hands[0].gesture.value,
            "OPEN_PALM",
        )
        self.assertEqual(
            self.process((neutral_hand,), 5).hands[0].gesture.value,
            "NEUTRAL",
        )

    def test_swipe_is_emitted_from_position_trajectory(self) -> None:
        detected = []
        for frame in range(1, 8):
            hand = translated_hand("open", frame * 0.04, "Right")
            detected.extend(self.process((hand,), frame).swipe_events)
        self.assertIn("RIGHT", detected)

    def test_optical_flow_confirms_swipe_direction(self) -> None:
        detected = []
        for frame in range(1, 8):
            hand = translated_hand("open", frame * 0.04, "Right")
            detected.extend(
                self.process(
                    (hand,),
                    frame,
                    optical_flow_velocities=((1.5, 0.0),),
                ).swipe_events
            )
        self.assertIn("RIGHT", detected)

        opposing_engine = GestureEngine(
            replace(
                DEFAULT_CONFIG,
                landmark_smoothing_alpha=1.0,
                gesture_start_frames=3,
                gesture_end_frames=2,
                swipe_speed_threshold=0.5,
                swipe_distance_threshold=0.05,
            )
        )
        opposing_events = []
        for frame in range(1, 8):
            hand = translated_hand("open", frame * 0.04, "Right")
            opposing_events.extend(
                opposing_engine.process(
                    (hand,),
                    timestamp_ms=frame * 33,
                    frame_width=640,
                    frame_height=480,
                    optical_flow_velocities=((-1.5, 0.0),),
                ).swipe_events
            )
        self.assertNotIn("RIGHT", opposing_events)

    def test_pinch_hysteresis_keeps_state_between_on_and_off_thresholds(self) -> None:
        pinch_points = list(hand_fixture("pinch"))
        for frame in range(1, 4):
            state = self.process((Hand(tuple(pinch_points)),), frame).hands[0]
        self.assertTrue(state.pinching)
        self.assertEqual(state.gesture, Gesture.PINCH)

        pinch_points[8] = Point(0.55, 0.665)
        state = self.process((Hand(tuple(pinch_points)),), 4).hands[0]
        self.assertGreater(state.pinch_ratio or 0, DEFAULT_CONFIG.pinch_on_ratio)
        self.assertLess(state.pinch_ratio or 1, DEFAULT_CONFIG.pinch_off_ratio)
        self.assertTrue(state.pinching)

        pinch_points[8] = Point(0.65, 0.665)
        state = self.process((Hand(tuple(pinch_points)),), 5).hands[0]
        self.assertFalse(state.pinching)

    def test_two_hand_separation_reports_expansion(self) -> None:
        expanding = None
        for frame in range(1, 4):
            hands = (
                translated_hand("open", -0.18 - frame * 0.015, "Left"),
                translated_hand("open", 0.18 + frame * 0.015, "Right"),
            )
            expanding = self.process(hands, frame)
        self.assertIsNotNone(expanding)
        self.assertEqual(expanding.two_hand_gesture, "EXPAND")
        self.assertGreater(expanding.two_hand_distance or 0, 0)

    def test_two_hand_approach_reports_contraction(self) -> None:
        contracting = None
        for frame in range(1, 4):
            hands = (
                translated_hand("open", -0.18 + frame * 0.015, "Left"),
                translated_hand("open", 0.18 - frame * 0.015, "Right"),
            )
            contracting = self.process(hands, frame)
        self.assertIsNotNone(contracting)
        self.assertEqual(contracting.two_hand_gesture, "CONTRACT")
        self.assertLess(contracting.two_hand_velocity, 0)

    def test_tracking_loss_clears_interaction(self) -> None:
        hand = Hand(hand_fixture("open"))
        for frame in range(1, 4):
            self.process((hand,), frame)
        lost = self.process((), 4)
        self.assertFalse(lost.interaction_active)
        self.assertEqual(lost.two_hand_gesture, "NONE")
        self.assertEqual(lost.hands, ())

    def test_opencv_finger_count_cross_check_adjusts_confidence(self) -> None:
        hand = Hand(hand_fixture("open"))
        confirmed = self.process((hand,), 1, (5,)).hands[0]
        contradicted = self.process((hand,), 2, (1,)).hands[0]

        self.assertTrue(confirmed.finger_count_agrees)
        self.assertEqual(confirmed.confidence, 1.0)
        self.assertFalse(contradicted.finger_count_agrees)
        self.assertLess(contradicted.confidence, hand.confidence)


if __name__ == "__main__":
    unittest.main()
