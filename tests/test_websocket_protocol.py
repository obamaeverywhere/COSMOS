import json
import unittest

import numpy as np

from backend.config.config import DEFAULT_CONFIG
from backend.gestures.engine import GestureEngine
from backend.server.websocket_server import build_message
from backend.vision.hand_tracker import HandObservation, Landmark, TrackedFrame
from backend.vision.motion import OpenCVMotionAnalyzer
from test_gesture_classification import hand_fixture


class WebSocketProtocolTests(unittest.TestCase):
    def test_message_includes_opencv_analysis_and_serializes_as_json(self) -> None:
        image = np.zeros((480, 640, 3), dtype=np.uint8)
        observation = HandObservation(
            landmarks=tuple(
                Landmark(point.x, point.y, point.z)
                for point in hand_fixture("open")
            ),
            handedness="Right",
            confidence=0.98,
        )
        motion = OpenCVMotionAnalyzer().analyze(
            image,
            (observation,),
            timestamp_ms=33,
        )
        interaction = GestureEngine(DEFAULT_CONFIG).process(
            (observation,),
            timestamp_ms=33,
            frame_width=640,
            frame_height=480,
            opencv_finger_counts=tuple(
                hand.finger_count for hand in motion.hands
            ),
            optical_flow_velocities=tuple(
                hand.flow_velocity for hand in motion.hands
            ),
        )
        frame = TrackedFrame(
            frame_id=1,
            timestamp_ms=33,
            image_bgr=image,
            hands=(observation,),
            gestures=interaction.hands,
            motion=motion,
            interaction=interaction,
            tracking_fps=30.0,
            inference_ms=12.0,
        )

        payload = build_message(frame)
        encoded = json.dumps(payload, allow_nan=False)
        decoded = json.loads(encoded)

        self.assertFalse(decoded["motion"]["active"])
        self.assertEqual(decoded["hands"][0]["opencv_finger_count"], 5)
        self.assertTrue(decoded["hands"][0]["finger_count_agrees"])
        self.assertIn("flow_velocity", decoded["hands"][0])


if __name__ == "__main__":
    unittest.main()
